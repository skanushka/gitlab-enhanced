import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { GitLabClient } from '../gitlab/client.js';
import { GitLabCommitAction } from '../gitlab/types.js';
import { logger } from '../logger.js';
import { registerTool } from './registerHelper.js';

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
}
