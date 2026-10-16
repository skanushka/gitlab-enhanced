import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { GitLabClient } from '../gitlab/client.js';
import {
  CreateDraftNoteInput,
  CreateMergeRequestInput,
  GitLabMergeRequestDetails,
  MergeMergeRequestInput,
  UpdateMergeRequestInput,
} from '../gitlab/types.js';
import { logger } from '../logger.js';
import { registerTool } from './registerHelper.js';

interface ReviewContext {
  metadata: Record<string, unknown>;
  overview: unknown;
  diffs: unknown;
  versions: unknown;
  notes: unknown;
}

async function collectMergeRequestContext(
  client: GitLabClient,
  details: GitLabMergeRequestDetails
): Promise<ReviewContext> {
  const [overview, changes, versions, notes] = await Promise.all([
    client.getMergeRequest(details),
    client.getMergeRequestDiffs(details),
    client.getDiffVersions(details),
    client.getNotes(details),
  ]);

  const metadata = {
    title: overview.title,
    webUrl: overview.web_url,
    author: overview.author?.username,
    sourceBranch: overview.source_branch,
    targetBranch: overview.target_branch,
    createdAt: overview.created_at,
    updatedAt: overview.updated_at,
    state: overview.state,
    draft: overview.draft,
    mergeStatus: overview.merge_status,
  };

  return {
    metadata,
    overview,
    diffs: changes,
    versions,
    notes,
  };
}

export function registerMergeRequestTools(server: McpServer, gitlab: GitLabClient) {
  // 1. gitlab-get-merge-request
  registerTool(
    server,
    'gitlab-get-merge-request',
    'Retrieve details of a GitLab merge request including title, description, author, assignees, branch info, and review status.',
    {
      projectPath: z.string().describe('The project path with namespace (e.g., "owner/repo" or numeric project ID)'),
      mergeRequestIid: z.number().int().describe('The internal IID of the merge request'),
    },
    async ({ projectPath, mergeRequestIid }: { projectPath: string; mergeRequestIid: number }) => {
      logger.info('tool.getMergeRequest.start', { projectPath, mergeRequestIid });
      try {
        const mr = await gitlab.getMergeRequest({ projectPath, iid: mergeRequestIid });
        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify(mr, null, 2),
            },
          ],
        };
      } catch (error) {
        logger.error('tool.getMergeRequest.error', { projectPath, mergeRequestIid, error });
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

  // 2. gitlab-create-merge-request
  registerTool(
    server,
    'gitlab-create-merge-request',
    'Create a new merge request in a GitLab project.',
    {
      projectPath: z.string().describe('The project path with namespace (e.g., "owner/repo")'),
      sourceBranch: z.string().describe('The source branch containing changes'),
      targetBranch: z.string().describe('The target branch to merge into (e.g., "main" or "master")'),
      title: z.string().describe('Title of the merge request'),
      description: z.string().optional().describe('Markdown description of the merge request'),
      draft: z.boolean().optional().describe('Whether to mark this MR as a draft / WIP'),
      assigneeIds: z.array(z.number().int()).optional().describe('Array of GitLab user IDs to assign'),
      reviewerIds: z.array(z.number().int()).optional().describe('Array of GitLab user IDs to request review from'),
      labels: z.array(z.string()).optional().describe('Labels to apply to the merge request'),
      removeSourceBranch: z.boolean().optional().describe('Flag to remove source branch after merge'),
      squash: z.boolean().optional().describe('Flag to squash commits upon merge'),
      milestoneId: z.number().int().optional().describe('Milestone ID to associate with the MR'),
    },
    async (args: any) => {
      logger.info('tool.createMergeRequest.start', { projectPath: args.projectPath, title: args.title });
      try {
        const input: CreateMergeRequestInput = {
          projectPath: args.projectPath,
          sourceBranch: args.sourceBranch,
          targetBranch: args.targetBranch,
          title: args.title,
          description: args.description,
          draft: args.draft,
          assigneeIds: args.assigneeIds,
          reviewerIds: args.reviewerIds,
          labels: args.labels,
          removeSourceBranch: args.removeSourceBranch,
          squash: args.squash,
          milestoneId: args.milestoneId,
        };
        const mr = await gitlab.createMergeRequest(input);
        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify(
                {
                  status: 'created',
                  iid: mr.iid,
                  title: mr.title,
                  webUrl: mr.web_url,
                  sourceBranch: mr.source_branch,
                  targetBranch: mr.target_branch,
                },
                null,
                2
              ),
            },
          ],
        };
      } catch (error) {
        logger.error('tool.createMergeRequest.error', { error });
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

  // 3. gitlab-update-merge-request
  registerTool(
    server,
    'gitlab-update-merge-request',
    'Update an existing GitLab merge request (title, description, status, branches, labels, assignees).',
    {
      projectPath: z.string().describe('The project path with namespace'),
      mergeRequestIid: z.number().int().describe('The IID of the merge request to update'),
      title: z.string().optional().describe('New title for the merge request'),
      description: z.string().optional().describe('New markdown description for the merge request'),
      targetBranch: z.string().optional().describe('Change the target branch'),
      stateEvent: z.enum(['close', 'reopen']).optional().describe('State change: "close" or "reopen"'),
      labels: z.array(z.string()).optional().describe('Replace all labels with this array'),
      addLabels: z.array(z.string()).optional().describe('Labels to add without removing existing ones'),
      removeLabels: z.array(z.string()).optional().describe('Labels to remove'),
      assigneeIds: z.array(z.number().int()).optional().describe('Array of user IDs to assign'),
      reviewerIds: z.array(z.number().int()).optional().describe('Array of user IDs to request review from'),
      removeSourceBranch: z.boolean().optional().describe('Flag to remove source branch after merge'),
      squash: z.boolean().optional().describe('Flag to squash commits upon merge'),
    },
    async (args: any) => {
      logger.info('tool.updateMergeRequest.start', { projectPath: args.projectPath, mergeRequestIid: args.mergeRequestIid });
      try {
        const input: UpdateMergeRequestInput = {
          projectPath: args.projectPath,
          mergeRequestIid: args.mergeRequestIid,
          title: args.title,
          description: args.description,
          targetBranch: args.targetBranch,
          stateEvent: args.stateEvent,
          labels: args.labels,
          addLabels: args.addLabels,
          removeLabels: args.removeLabels,
          assigneeIds: args.assigneeIds,
          reviewerIds: args.reviewerIds,
          removeSourceBranch: args.removeSourceBranch,
          squash: args.squash,
        };
        const mr = await gitlab.updateMergeRequest(input);
        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify(
                {
                  status: 'updated',
                  iid: mr.iid,
                  title: mr.title,
                  state: mr.state,
                  webUrl: mr.web_url,
                  labels: mr.labels,
                },
                null,
                2
              ),
            },
          ],
        };
      } catch (error) {
        logger.error('tool.updateMergeRequest.error', { error });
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

  // 4. gitlab-merge-merge-request
  registerTool(
    server,
    'gitlab-merge-merge-request',
    'Merge an approved GitLab merge request.',
    {
      projectPath: z.string().describe('The project path with namespace'),
      mergeRequestIid: z.number().int().describe('The IID of the merge request to merge'),
      mergeCommitMessage: z.string().optional().describe('Custom merge commit message'),
      squashCommitMessage: z.string().optional().describe('Custom squash commit message'),
      squash: z.boolean().optional().describe('Whether to squash commits on merge'),
      shouldRemoveSourceBranch: z.boolean().optional().describe('Whether to remove the source branch'),
      mergeWhenPipelineSucceeds: z.boolean().optional().describe('Merge only after pipeline succeeds'),
      sha: z.string().optional().describe('If present, must match HEAD of source branch to prevent race conditions'),
    },
    async (args: any) => {
      logger.info('tool.mergeMergeRequest.start', { projectPath: args.projectPath, mergeRequestIid: args.mergeRequestIid });
      try {
        const input: MergeMergeRequestInput = {
          projectPath: args.projectPath,
          mergeRequestIid: args.mergeRequestIid,
          mergeCommitMessage: args.mergeCommitMessage,
          squashCommitMessage: args.squashCommitMessage,
          squash: args.squash,
          shouldRemoveSourceBranch: args.shouldRemoveSourceBranch,
          mergeWhenPipelineSucceeds: args.mergeWhenPipelineSucceeds,
          sha: args.sha,
        };
        const mr = await gitlab.mergeMergeRequest(input);
        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify(
                {
                  status: 'merged',
                  iid: mr.iid,
                  state: mr.state,
                  webUrl: mr.web_url,
                  mergedAt: mr.merged_at,
                },
                null,
                2
              ),
            },
          ],
        };
      } catch (error) {
        logger.error('tool.mergeMergeRequest.error', { error });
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

  // 5. gitlab-review-merge-request (preserves compatibility with existing tool)
  registerTool(
    server,
    'gitlab-review-merge-request',
    'Fetch metadata, diffs, versions, and prior comments for a GitLab merge request to support comprehensive code review.',
    {
      projectPath: z.string().describe('The project path with namespace'),
      mergeRequestIid: z.number().int().describe('The IID of the merge request'),
    },
    async ({ projectPath, mergeRequestIid }: { projectPath: string; mergeRequestIid: number }) => {
      logger.info('tool.reviewMergeRequest.start', { projectPath, mergeRequestIid });
      try {
        const details: GitLabMergeRequestDetails = { projectPath, iid: mergeRequestIid };
        const context = await collectMergeRequestContext(gitlab, details);

        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify(
                {
                  kind: 'gitlab-merge-request-review-context',
                  ...context,
                },
                null,
                2
              ),
            },
          ],
        };
      } catch (error) {
        logger.error('tool.reviewMergeRequest.error', { error });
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

  // 6. gitlab-post-draft-review (preserves compatibility with existing tool)
  registerTool(
    server,
    'gitlab-post-draft-review',
    'Publish review summary and inline comments to GitLab merge request as draft notes.',
    {
      projectPath: z.string().describe('The project path with namespace'),
      mergeRequestIid: z.number().int().describe('The IID of the merge request'),
      summary: z.string().optional().describe('High-level review summary comment'),
      comments: z
        .array(
          z.object({
            note: z.string().describe('Comment content'),
            path: z.string().optional().describe('File path for inline comment'),
            line: z.number().int().optional().describe('New line number for inline comment'),
            oldPath: z.string().optional().describe('Old file path if modified/renamed'),
            oldLine: z.number().int().optional().describe('Old line number if modified/deleted'),
          })
        )
        .describe('Array of draft inline comments'),
    },
    async ({
      projectPath,
      mergeRequestIid,
      summary,
      comments,
    }: {
      projectPath: string;
      mergeRequestIid: number;
      summary?: string;
      comments: Array<{
        note: string;
        path?: string;
        line?: number;
        oldPath?: string;
        oldLine?: number;
      }>;
    }) => {
      logger.info('tool.postDraftReview.start', {
        projectPath,
        mergeRequestIid,
        commentCount: comments?.length ?? 0,
      });

      if (!Array.isArray(comments) || comments.length === 0) {
        return {
          isError: true,
          content: [
            {
              type: 'text' as const,
              text: 'comments array must contain at least one draft comment',
            },
          ],
        };
      }

      try {
        const details: GitLabMergeRequestDetails = { projectPath, iid: mergeRequestIid };
        const totalComments: Array<{
          note: string;
          path?: string;
          line?: number;
          oldPath?: string;
          oldLine?: number;
        }> = [...comments];

        if (summary && summary.trim().length > 0) {
          totalComments.unshift({ note: summary.trim() });
        }

        let postedCount = 0;
        for (const comment of totalComments) {
          if (!comment.note || comment.note.trim().length === 0) continue;

          const position =
            comment.path || comment.line || comment.oldPath || comment.oldLine
              ? {
                  new_path: comment.path,
                  new_line: comment.line,
                  old_path: comment.oldPath,
                  old_line: comment.oldLine,
                }
              : undefined;

          await gitlab.createDraftNote(details, {
            note: comment.note.trim(),
            position,
          });
          postedCount++;
        }

        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify({
                status: 'ok',
                message: `Posted ${postedCount} draft comments to merge request ${mergeRequestIid}`,
                published: false,
              }),
            },
          ],
        };
      } catch (error) {
        logger.error('tool.postDraftReview.error', { error });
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

  // 7. gitlab-create-mr-discussion
  registerTool(
    server,
    'gitlab-create-mr-discussion',
    'Add an immediate comment or start a discussion thread on a GitLab merge request.',
    {
      projectPath: z.string().describe('The project path with namespace'),
      mergeRequestIid: z.number().int().describe('The IID of the merge request'),
      body: z.string().describe('Discussion comment markdown text'),
      path: z.string().optional().describe('Optional file path for line-anchored discussion'),
      line: z.number().int().optional().describe('Optional line number in new file'),
      oldPath: z.string().optional().describe('Optional old file path'),
      oldLine: z.number().int().optional().describe('Optional line number in old file'),
    },
    async ({
      projectPath,
      mergeRequestIid,
      body,
      path,
      line,
      oldPath,
      oldLine,
    }: {
      projectPath: string;
      mergeRequestIid: number;
      body: string;
      path?: string;
      line?: number;
      oldPath?: string;
      oldLine?: number;
    }) => {
      logger.info('tool.createMrDiscussion.start', { projectPath, mergeRequestIid });
      try {
        const details: GitLabMergeRequestDetails = { projectPath, iid: mergeRequestIid };
        const position =
          path || line || oldPath || oldLine
            ? {
                new_path: path,
                new_line: line,
                old_path: oldPath,
                old_line: oldLine,
              }
            : undefined;

        const result = await gitlab.createDiscussion(details, body, position);
        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify(
                {
                  status: 'created',
                  id: result.id,
                  message: 'Discussion created successfully',
                },
                null,
                2
              ),
            },
          ],
        };
      } catch (error) {
        logger.error('tool.createMrDiscussion.error', { error });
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
