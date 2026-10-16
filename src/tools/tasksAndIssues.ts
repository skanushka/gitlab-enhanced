import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { GitLabClient } from '../gitlab/client.js';
import { CreateTaskInput, UpdateTaskInput } from '../gitlab/types.js';
import { logger } from '../logger.js';
import { registerTool } from './registerHelper.js';

export function registerTaskAndIssueTools(server: McpServer, gitlab: GitLabClient) {
  // 1. gitlab-get-task
  registerTool(
    server,
    'gitlab-get-task',
    'Get full details of a GitLab task or issue (status, assignees, labels, due date, weight, time stats).',
    {
      projectPath: z.string().describe('The project path with namespace (e.g., "owner/repo")'),
      taskIid: z.number().int().describe('The IID of the task or issue'),
    },
    async ({ projectPath, taskIid }: { projectPath: string; taskIid: number }) => {
      logger.info('tool.getTask.start', { projectPath, taskIid });
      try {
        const issue = await gitlab.getIssue(projectPath, taskIid);
        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify(issue, null, 2),
            },
          ],
        };
      } catch (error) {
        logger.error('tool.getTask.error', { projectPath, taskIid, error });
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

  // 2. gitlab-create-task
  registerTool(
    server,
    'gitlab-create-task',
    'Create a new work item task or issue in a GitLab project.',
    {
      projectPath: z.string().describe('The project path with namespace (e.g., "owner/repo")'),
      title: z.string().describe('Title of the task or issue'),
      description: z.string().optional().describe('Markdown description of the task'),
      issueType: z.enum(['task', 'issue', 'incident']).optional().default('task').describe('Type of item: "task" (default), "issue", or "incident"'),
      confidential: z.boolean().optional().describe('Whether the task should be confidential'),
      labels: z.array(z.string()).optional().describe('Labels to associate with the task'),
      assigneeIds: z.array(z.number().int()).optional().describe('User IDs to assign to this task'),
      dueDate: z.string().optional().describe('Due date in format YYYY-MM-DD'),
      weight: z.number().int().optional().describe('Weight or story points for the task'),
      milestoneId: z.number().int().optional().describe('Milestone ID to associate with the task'),
    },
    async (args: any) => {
      logger.info('tool.createTask.start', { projectPath: args.projectPath, title: args.title });
      try {
        const input: CreateTaskInput = {
          projectPath: args.projectPath,
          title: args.title,
          description: args.description,
          issueType: args.issueType,
          confidential: args.confidential,
          labels: args.labels,
          assigneeIds: args.assigneeIds,
          dueDate: args.dueDate,
          weight: args.weight,
          milestoneId: args.milestoneId,
        };

        const issue = await gitlab.createIssue(input);
        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify(
                {
                  status: 'created',
                  iid: issue.iid,
                  title: issue.title,
                  issueType: issue.issue_type || issue.type,
                  webUrl: issue.web_url,
                  labels: issue.labels,
                  dueDate: issue.due_date,
                },
                null,
                2
              ),
            },
          ],
        };
      } catch (error) {
        logger.error('tool.createTask.error', { error });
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

  // 3. gitlab-update-task
  registerTool(
    server,
    'gitlab-update-task',
    'Update an existing GitLab task or issue (title, description, close/reopen, assignees, labels, due date, weight).',
    {
      projectPath: z.string().describe('The project path with namespace'),
      taskIid: z.number().int().describe('The IID of the task or issue to update'),
      title: z.string().optional().describe('Updated title'),
      description: z.string().optional().describe('Updated markdown description'),
      stateEvent: z.enum(['close', 'reopen']).optional().describe('Change state: "close" or "reopen"'),
      labels: z.array(z.string()).optional().describe('Replace all labels with this array'),
      addLabels: z.array(z.string()).optional().describe('Labels to add without removing existing ones'),
      removeLabels: z.array(z.string()).optional().describe('Labels to remove'),
      assigneeIds: z.array(z.number().int()).optional().describe('Array of user IDs to assign'),
      dueDate: z.string().optional().describe('Due date in format YYYY-MM-DD'),
      weight: z.number().int().optional().describe('Weight or story points'),
      confidential: z.boolean().optional().describe('Confidentiality status'),
    },
    async (args: any) => {
      logger.info('tool.updateTask.start', { projectPath: args.projectPath, taskIid: args.taskIid });
      try {
        const input: UpdateTaskInput = {
          projectPath: args.projectPath,
          issueIid: args.taskIid,
          title: args.title,
          description: args.description,
          stateEvent: args.stateEvent,
          labels: args.labels,
          addLabels: args.addLabels,
          removeLabels: args.removeLabels,
          assigneeIds: args.assigneeIds,
          dueDate: args.dueDate,
          weight: args.weight,
          confidential: args.confidential,
        };

        const issue = await gitlab.updateIssue(input);
        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify(
                {
                  status: 'updated',
                  iid: issue.iid,
                  title: issue.title,
                  state: issue.state,
                  webUrl: issue.web_url,
                  labels: issue.labels,
                  dueDate: issue.due_date,
                  weight: issue.weight,
                },
                null,
                2
              ),
            },
          ],
        };
      } catch (error) {
        logger.error('tool.updateTask.error', { error });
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

  // 4. gitlab-list-tasks
  registerTool(
    server,
    'gitlab-list-tasks',
    'List tasks or issues in a GitLab project with filtering by state, labels, issue type, or search term.',
    {
      projectPath: z.string().describe('The project path with namespace'),
      state: z.enum(['opened', 'closed', 'all']).optional().default('opened').describe('Filter by state: "opened" (default), "closed", or "all"'),
      issueType: z.enum(['task', 'issue', 'incident']).optional().describe('Filter by item type ("task", "issue", or "incident")'),
      labels: z.string().optional().describe('Comma-separated list of label names, e.g. "bug,backend"'),
      search: z.string().optional().describe('Search query in title and description'),
      perPage: z.number().int().optional().default(30).describe('Number of results per page (max 100)'),
      page: z.number().int().optional().default(1).describe('Page number for pagination'),
    },
    async (args: any) => {
      logger.info('tool.listTasks.start', { projectPath: args.projectPath, state: args.state });
      try {
        const issues = await gitlab.listIssues(args.projectPath, {
          state: args.state,
          issueType: args.issueType,
          labels: args.labels,
          search: args.search,
          perPage: args.perPage,
          page: args.page,
        });

        const summary = issues.map((i) => ({
          iid: i.iid,
          title: i.title,
          state: i.state,
          type: i.issue_type || i.type,
          labels: i.labels,
          assignees: i.assignees?.map((a) => a.username),
          dueDate: i.due_date,
          webUrl: i.web_url,
        }));

        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify(summary, null, 2),
            },
          ],
        };
      } catch (error) {
        logger.error('tool.listTasks.error', { error });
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
