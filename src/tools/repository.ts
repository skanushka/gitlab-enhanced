import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { GitLabClient } from '../gitlab/client.js';
import {
  AddProjectMemberInput,
  CreateApprovalRuleInput,
  CreateProjectInput,
  GitLabCommitAction,
  GitLabProject,
  ProtectBranchInput,
  UpdateApprovalRuleInput,
  UpdateProjectInput,
} from '../gitlab/types.js';
import { logger } from '../logger.js';
import { registerTool, ToolResponse } from './registerHelper.js';

function jsonResponse(payload: unknown): ToolResponse {
  return {
    content: [
      {
        type: 'text' as const,
        text: JSON.stringify(payload, null, 2),
      },
    ],
  };
}

function errorResponse(error: unknown): ToolResponse {
  return {
    isError: true,
    content: [
      {
        type: 'text' as const,
        text: error instanceof Error ? error.message : String(error),
      },
    ],
  };
}

function formatProjectSummary(project: GitLabProject) {
  return {
    id: project.id,
    name: project.name,
    fullPath: project.path_with_namespace,
    defaultBranch: project.default_branch,
    visibility: project.visibility,
    webUrl: project.web_url,
    sshUrl: project.ssh_url_to_repo,
    httpUrl: project.http_url_to_repo,
    archived: project.archived,
    openIssuesCount: project.open_issues_count,
    starCount: project.star_count,
    description: project.description,
  };
}

export function registerRepositoryTools(server: McpServer, gitlab: GitLabClient) {
  // 1. gitlab-get-project
  registerTool(
    server,
    'gitlab-get-project',
    'Get project information, default branch, description, web URL, and repository stats.',
    {
      projectPath: z.string().describe('The project path with namespace (e.g., "owner/repo" or numeric project ID)'),
    },
    async ({ projectPath }: { projectPath: string }) => {
      logger.info('tool.getProject.start', { projectPath });
      try {
        const project = await gitlab.getProject(projectPath);
        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify(
                {
                  id: project.id,
                  name: project.name,
                  fullPath: project.path_with_namespace,
                  defaultBranch: project.default_branch,
                  visibility: project.visibility,
                  webUrl: project.web_url,
                  sshUrl: project.ssh_url_to_repo,
                  httpUrl: project.http_url_to_repo,
                  archived: project.archived,
                  openIssuesCount: project.open_issues_count,
                  starCount: project.star_count,
                  description: project.description,
                },
                null,
                2
              ),
            },
          ],
        };
      } catch (error) {
        logger.error('tool.getProject.error', { projectPath, error });
        return {
          isError: true,
          content: [
            {
              type: 'text' as const,
              text: error instanceof Error ? error.message : String(error),
            },
          ],
        };
      }
    }
  );

  // 2. gitlab-get-file
  registerTool(
    server,
    'gitlab-get-file',
    'Get file content and metadata directly from a GitLab repository at a given ref/branch.',
    {
      projectPath: z.string().describe('The project path with namespace'),
      filePath: z.string().describe('Path to the file in the repository (e.g., "src/index.ts")'),
      ref: z.string().optional().default('main').describe('Commit branch, tag, or SHA (default: "main")'),
    },
    async ({
      projectPath,
      filePath,
      ref,
    }: {
      projectPath: string;
      filePath: string;
      ref?: string;
    }) => {
      logger.info('tool.getFile.start', { projectPath, filePath, ref });
      try {
        const file = await gitlab.getFile(projectPath, filePath, ref);
        let decodedContent = file.content;
        if (file.encoding === 'base64') {
          try {
            decodedContent = Buffer.from(file.content, 'base64').toString('utf8');
          } catch {
            // Keep base64 if binary
          }
        }

        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify(
                {
                  filePath: file.file_path,
                  size: file.size,
                  ref: file.ref,
                  commitId: file.commit_id,
                  content: decodedContent,
                },
                null,
                2
              ),
            },
          ],
        };
      } catch (error) {
        logger.error('tool.getFile.error', { projectPath, filePath, error });
        return {
          isError: true,
          content: [
            {
              type: 'text' as const,
              text: error instanceof Error ? error.message : String(error),
            },
          ],
        };
      }
    }
  );

  // 3. gitlab-commit-files
  registerTool(
    server,
    'gitlab-commit-files',
    'Commit one or more file changes (create, update, delete) atomically to a branch via GitLab API.',
    {
      projectPath: z.string().describe('The project path with namespace'),
      branch: z.string().describe('Target branch name to commit to'),
      commitMessage: z.string().describe('Commit message'),
      startBranch: z.string().optional().describe('Start branch if creating a new branch'),
      actions: z
        .array(
          z.object({
            action: z.enum(['create', 'delete', 'move', 'update', 'chmod']).describe('File action'),
            filePath: z.string().describe('Path to the file'),
            previousPath: z.string().optional().describe('Prior path if moving file'),
            content: z.string().optional().describe('File text content for create or update'),
            encoding: z.enum(['text', 'base64']).optional().default('text').describe('Content encoding'),
          })
        )
        .describe('List of file actions in this commit'),
    },
    async ({
      projectPath,
      branch,
      commitMessage,
      startBranch,
      actions,
    }: {
      projectPath: string;
      branch: string;
      commitMessage: string;
      startBranch?: string;
      actions: Array<{
        action: 'create' | 'delete' | 'move' | 'update' | 'chmod';
        filePath: string;
        previousPath?: string;
        content?: string;
        encoding?: 'text' | 'base64';
      }>;
    }) => {
      logger.info('tool.commitFiles.start', { projectPath, branch, actionCount: actions.length });
      try {
        const commitActions: GitLabCommitAction[] = actions.map((a) => ({
          action: a.action,
          file_path: a.filePath,
          previous_path: a.previousPath,
          content: a.content,
          encoding: a.encoding,
        }));

        const result = await gitlab.createCommit({
          projectPath,
          branch,
          commitMessage,
          startBranch,
          actions: commitActions,
        });

        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify(
                {
                  status: 'committed',
                  id: result.id,
                  shortId: result.short_id,
                  title: result.title,
                  stats: result.stats,
                  webUrl: result.web_url,
                },
                null,
                2
              ),
            },
          ],
        };
      } catch (error) {
        logger.error('tool.commitFiles.error', { error });
        return {
          isError: true,
          content: [
            {
              type: 'text' as const,
              text: error instanceof Error ? error.message : String(error),
            },
          ],
        };
      }
    }
  );

  // 4. gitlab-create-branch
  registerTool(
    server,
    'gitlab-create-branch',
    'Create a new branch in a GitLab repository from a base branch, tag, or commit SHA.',
    {
      projectPath: z.string().describe('The project path with namespace (e.g., "owner/repo" or project ID)'),
      branch: z.string().describe('The name of the new branch to create (e.g., "feature/payment-gateway")'),
      ref: z.string().describe('The base branch name, tag, or commit SHA to branch from (e.g., "main")'),
    },
    async ({
      projectPath,
      branch,
      ref,
    }: {
      projectPath: string;
      branch: string;
      ref: string;
    }) => {
      logger.info('tool.createBranch.start', { projectPath, branch, ref });
      try {
        const result = await gitlab.createBranch({ projectPath, branch, ref });
        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify(
                {
                  status: 'created',
                  branch: result.name,
                  ref,
                  webUrl: result.web_url,
                  commitId: result.commit.id,
                  commitTitle: result.commit.title,
                },
                null,
                2
              ),
            },
          ],
        };
      } catch (error) {
        logger.error('tool.createBranch.error', { projectPath, branch, error });
        return {
          isError: true,
          content: [
            {
              type: 'text' as const,
              text: error instanceof Error ? error.message : String(error),
            },
          ],
        };
      }
    }
  );

  // 5. gitlab-get-branch
  registerTool(
    server,
    'gitlab-get-branch',
    'Get details of a specific branch in a GitLab repository.',
    {
      projectPath: z.string().describe('The project path with namespace'),
      branch: z.string().describe('The branch name to inspect'),
    },
    async ({
      projectPath,
      branch,
    }: {
      projectPath: string;
      branch: string;
    }) => {
      logger.info('tool.getBranch.start', { projectPath, branch });
      try {
        const result = await gitlab.getBranch(projectPath, branch);
        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify(result, null, 2),
            },
          ],
        };
      } catch (error) {
        logger.error('tool.getBranch.error', { projectPath, branch, error });
        return errorResponse(error);
      }
    }
  );

  // 6. gitlab-create-project
  registerTool(
    server,
    'gitlab-create-project',
    'Create a new GitLab repository/project with optional namespace, visibility, default branch, and merge settings.',
    {
      name: z.string().min(1).describe('Project display name'),
      path: z.string().optional().describe('Repository URL slug (defaults to slugified name)'),
      namespaceId: z.number().int().positive().optional().describe('Target group/namespace ID (defaults to personal namespace)'),
      description: z.string().optional().describe('Project description'),
      visibility: z.enum(['private', 'internal', 'public']).optional().describe('Project visibility level'),
      defaultBranch: z.string().optional().describe('Default branch name (e.g., "main")'),
      initializeWithReadme: z.boolean().optional().describe('Initialize repository with a README.md'),
      mergeMethod: z.enum(['merge', 'rebase_merge', 'ff']).optional().describe('Merge method for MRs'),
      squashOption: z.enum(['never', 'always', 'default_on', 'default_off']).optional().describe('Default squash commits policy'),
      removeSourceBranchAfterMerge: z.boolean().optional().describe('Delete source branch after merge by default'),
      onlyAllowMergeIfPipelineSucceeds: z.boolean().optional().describe('Require passing pipeline before merge'),
      onlyAllowMergeIfAllDiscussionsAreResolved: z.boolean().optional().describe('Require all MR discussions resolved before merge'),
      topics: z.array(z.string()).optional().describe('Project topics/tags'),
    },
    async (args: CreateProjectInput) => {
      logger.info('tool.createProject.start', { name: args.name, namespaceId: args.namespaceId });
      try {
        const project = await gitlab.createProject(args);
        return jsonResponse({ status: 'created', ...formatProjectSummary(project) });
      } catch (error) {
        logger.error('tool.createProject.error', { name: args.name, error });
        return errorResponse(error);
      }
    }
  );

  // 7. gitlab-update-project
  registerTool(
    server,
    'gitlab-update-project',
    'Update GitLab repository/project settings such as default branch, visibility, description, merge method, and squash policy.',
    {
      projectPath: z.string().describe('The project path with namespace or numeric ID'),
      name: z.string().min(1).optional().describe('New project display name'),
      description: z.string().optional().describe('Updated project description'),
      defaultBranch: z.string().optional().describe('Default branch name (e.g., "main")'),
      visibility: z.enum(['private', 'internal', 'public']).optional().describe('Project visibility level'),
      mergeMethod: z.enum(['merge', 'rebase_merge', 'ff']).optional().describe('Merge method for MRs'),
      squashOption: z.enum(['never', 'always', 'default_on', 'default_off']).optional().describe('Default squash commits policy'),
      removeSourceBranchAfterMerge: z.boolean().optional().describe('Delete source branch after merge by default'),
      onlyAllowMergeIfPipelineSucceeds: z.boolean().optional().describe('Require passing pipeline before merge'),
      onlyAllowMergeIfAllDiscussionsAreResolved: z.boolean().optional().describe('Require all MR discussions resolved before merge'),
      topics: z.array(z.string()).optional().describe('Project topics/tags'),
    },
    async (args: UpdateProjectInput) => {
      logger.info('tool.updateProject.start', { projectPath: args.projectPath });
      try {
        const project = await gitlab.updateProject(args);
        return jsonResponse({ status: 'updated', ...formatProjectSummary(project) });
      } catch (error) {
        logger.error('tool.updateProject.error', { projectPath: args.projectPath, error });
        return errorResponse(error);
      }
    }
  );

  // 8. gitlab-list-protected-branches
  registerTool(
    server,
    'gitlab-list-protected-branches',
    'List all protected branches and their push/merge access rules for a GitLab project.',
    {
      projectPath: z.string().describe('The project path with namespace or numeric ID'),
    },
    async ({ projectPath }: { projectPath: string }) => {
      logger.info('tool.listProtectedBranches.start', { projectPath });
      try {
        const branches = await gitlab.listProtectedBranches(projectPath);
        return jsonResponse(branches);
      } catch (error) {
        logger.error('tool.listProtectedBranches.error', { projectPath, error });
        return errorResponse(error);
      }
    }
  );

  // 9. gitlab-protect-branch
  registerTool(
    server,
    'gitlab-protect-branch',
    'Protect a branch (or wildcard pattern) in a GitLab repository with push, merge, force-push, and code-owner rules.',
    {
      projectPath: z.string().describe('The project path with namespace or numeric ID'),
      name: z.string().describe('Branch name or wildcard pattern (e.g., "main", "release/*")'),
      pushAccessLevel: z.number().int().optional().describe('Push access level (0=No one, 30=Developer, 40=Maintainer, 60=Admin)'),
      mergeAccessLevel: z.number().int().optional().describe('Merge access level (0=No one, 30=Developer, 40=Maintainer, 60=Admin)'),
      unprotectAccessLevel: z.number().int().optional().describe('Unprotect access level (40=Maintainer, 60=Admin)'),
      allowForcePush: z.boolean().optional().describe('Allow force push to this branch'),
      codeOwnerApprovalRequired: z.boolean().optional().describe('Require CODEOWNERS approval'),
    },
    async (args: ProtectBranchInput) => {
      logger.info('tool.protectBranch.start', { projectPath: args.projectPath, name: args.name });
      try {
        const result = await gitlab.protectBranch(args);
        return jsonResponse({ status: 'protected', ...result });
      } catch (error) {
        logger.error('tool.protectBranch.error', { projectPath: args.projectPath, name: args.name, error });
        return errorResponse(error);
      }
    }
  );

  // 10. gitlab-unprotect-branch
  registerTool(
    server,
    'gitlab-unprotect-branch',
    'Remove branch protection from a branch or wildcard pattern in a GitLab repository.',
    {
      projectPath: z.string().describe('The project path with namespace or numeric ID'),
      branch: z.string().describe('Protected branch name or wildcard pattern to unprotect'),
    },
    async ({ projectPath, branch }: { projectPath: string; branch: string }) => {
      logger.info('tool.unprotectBranch.start', { projectPath, branch });
      try {
        await gitlab.unprotectBranch(projectPath, branch);
        return jsonResponse({ status: 'unprotected', projectPath, branch });
      } catch (error) {
        logger.error('tool.unprotectBranch.error', { projectPath, branch, error });
        return errorResponse(error);
      }
    }
  );

  // 11. gitlab-list-approval-rules
  registerTool(
    server,
    'gitlab-list-approval-rules',
    'List project-level Merge Request approval rules (default reviewers and required approvals).',
    {
      projectPath: z.string().describe('The project path with namespace or numeric ID'),
    },
    async ({ projectPath }: { projectPath: string }) => {
      logger.info('tool.listApprovalRules.start', { projectPath });
      try {
        const rules = await gitlab.listApprovalRules(projectPath);
        return jsonResponse(rules);
      } catch (error) {
        logger.error('tool.listApprovalRules.error', { projectPath, error });
        return errorResponse(error);
      }
    }
  );

  // 12. gitlab-create-approval-rule
  registerTool(
    server,
    'gitlab-create-approval-rule',
    'Create a project-level Merge Request approval rule to assign default reviewers and required approval count.',
    {
      projectPath: z.string().describe('The project path with namespace or numeric ID'),
      name: z.string().min(1).describe('Approval rule name (e.g., "Default Reviewers")'),
      approvalsRequired: z.number().int().min(0).describe('Number of required approvals'),
      userIds: z.array(z.number().int().positive()).optional().describe('User IDs of default reviewers/approvers'),
      groupIds: z.array(z.number().int().positive()).optional().describe('Group IDs of approvers'),
      protectedBranchIds: z.array(z.number().int().positive()).optional().describe('Specific protected branch IDs this rule applies to'),
      appliesToAllProtectedBranches: z.boolean().optional().describe('Whether rule applies to all protected branches'),
    },
    async (args: CreateApprovalRuleInput) => {
      logger.info('tool.createApprovalRule.start', { projectPath: args.projectPath, name: args.name });
      try {
        const rule = await gitlab.createApprovalRule(args);
        return jsonResponse({ status: 'created', ...rule });
      } catch (error) {
        logger.error('tool.createApprovalRule.error', { projectPath: args.projectPath, name: args.name, error });
        return errorResponse(error);
      }
    }
  );

  // 13. gitlab-update-approval-rule
  registerTool(
    server,
    'gitlab-update-approval-rule',
    'Update a project-level Merge Request approval rule (default reviewers, required approvals, or target branches).',
    {
      projectPath: z.string().describe('The project path with namespace or numeric ID'),
      approvalRuleId: z.number().int().positive().describe('Approval rule ID to update'),
      name: z.string().min(1).describe('Approval rule name'),
      approvalsRequired: z.number().int().min(0).describe('Number of required approvals'),
      userIds: z.array(z.number().int().positive()).optional().describe('User IDs of default reviewers/approvers'),
      groupIds: z.array(z.number().int().positive()).optional().describe('Group IDs of approvers'),
      protectedBranchIds: z.array(z.number().int().positive()).optional().describe('Specific protected branch IDs this rule applies to'),
      appliesToAllProtectedBranches: z.boolean().optional().describe('Whether rule applies to all protected branches'),
    },
    async (args: UpdateApprovalRuleInput) => {
      logger.info('tool.updateApprovalRule.start', {
        projectPath: args.projectPath,
        approvalRuleId: args.approvalRuleId,
      });
      try {
        const rule = await gitlab.updateApprovalRule(args);
        return jsonResponse({ status: 'updated', ...rule });
      } catch (error) {
        logger.error('tool.updateApprovalRule.error', {
          projectPath: args.projectPath,
          approvalRuleId: args.approvalRuleId,
          error,
        });
        return errorResponse(error);
      }
    }
  );

  // 14. gitlab-delete-approval-rule
  registerTool(
    server,
    'gitlab-delete-approval-rule',
    'Delete a project-level Merge Request approval rule.',
    {
      projectPath: z.string().describe('The project path with namespace or numeric ID'),
      approvalRuleId: z.number().int().positive().describe('Approval rule ID to delete'),
    },
    async ({ projectPath, approvalRuleId }: { projectPath: string; approvalRuleId: number }) => {
      logger.info('tool.deleteApprovalRule.start', { projectPath, approvalRuleId });
      try {
        await gitlab.deleteApprovalRule(projectPath, approvalRuleId);
        return jsonResponse({ status: 'deleted', projectPath, approvalRuleId });
      } catch (error) {
        logger.error('tool.deleteApprovalRule.error', { projectPath, approvalRuleId, error });
        return errorResponse(error);
      }
    }
  );

  // 15. gitlab-list-project-members
  registerTool(
    server,
    'gitlab-list-project-members',
    'List members of a GitLab project (useful for finding user IDs to assign as default reviewers or maintainers).',
    {
      projectPath: z.string().describe('The project path with namespace or numeric ID'),
      query: z.string().optional().describe('Filter members by name or username'),
      includeInherited: z.boolean().optional().default(true).describe('Include inherited group members (default: true)'),
    },
    async ({
      projectPath,
      query,
      includeInherited,
    }: {
      projectPath: string;
      query?: string;
      includeInherited?: boolean;
    }) => {
      logger.info('tool.listProjectMembers.start', { projectPath, query, includeInherited });
      try {
        const members = await gitlab.listProjectMembers(projectPath, { query, includeInherited });
        return jsonResponse(
          members.map((m) => ({
            id: m.id,
            username: m.username,
            name: m.name,
            accessLevel: m.access_level,
            state: m.state,
            expiresAt: m.expires_at,
          }))
        );
      } catch (error) {
        logger.error('tool.listProjectMembers.error', { projectPath, error });
        return errorResponse(error);
      }
    }
  );

  // 16. gitlab-add-project-member
  registerTool(
    server,
    'gitlab-add-project-member',
    'Add a user as a member of a GitLab project with a specified access level.',
    {
      projectPath: z.string().describe('The project path with namespace or numeric ID'),
      userId: z.number().int().positive().describe('Numeric GitLab user ID'),
      accessLevel: z.number().int().describe('Access level (10=Guest, 20=Reporter, 30=Developer, 40=Maintainer, 50=Owner)'),
      expiresAt: z.string().optional().describe('Optional membership expiration date (YYYY-MM-DD)'),
    },
    async (args: AddProjectMemberInput) => {
      logger.info('tool.addProjectMember.start', {
        projectPath: args.projectPath,
        userId: args.userId,
        accessLevel: args.accessLevel,
      });
      try {
        const member = await gitlab.addProjectMember(args);
        return jsonResponse({
          status: 'added',
          id: member.id,
          username: member.username,
          name: member.name,
          accessLevel: member.access_level,
          expiresAt: member.expires_at,
        });
      } catch (error) {
        logger.error('tool.addProjectMember.error', {
          projectPath: args.projectPath,
          userId: args.userId,
          error,
        });
        return errorResponse(error);
      }
    }
  );
}
