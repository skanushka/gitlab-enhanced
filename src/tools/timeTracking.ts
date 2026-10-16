import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { GitLabClient } from '../gitlab/client.js';
import { logger } from '../logger.js';
import { registerTool } from './registerHelper.js';

export function registerTimeTrackingTools(server: McpServer, gitlab: GitLabClient) {
  // 1. gitlab-add-time-entry
  registerTool(
    server,
    'gitlab-add-time-entry',
    'Log spent time against a GitLab task, issue, or merge request.',
    {
      projectPath: z.string().describe('The project path with namespace (e.g., "owner/repo")'),
      targetType: z.enum(['issue', 'merge_request']).describe('Target entity: "issue" (also for tasks) or "merge_request"'),
      targetIid: z.number().int().describe('The IID of the issue/task or merge request'),
      duration: z.string().describe('Time spent string in GitLab format (e.g., "3h 30m", "1d 2h", "45m", or "-1h" to subtract)'),
      summary: z.string().optional().describe('Optional summary or description of the work done'),
    },
    async ({
      projectPath,
      targetType,
      targetIid,
      duration,
      summary,
    }: {
      projectPath: string;
      targetType: 'issue' | 'merge_request';
      targetIid: number;
      duration: string;
      summary?: string;
    }) => {
      logger.info('tool.addTimeEntry.start', { projectPath, targetType, targetIid, duration });
      try {
        const stats = await gitlab.addSpentTime(projectPath, targetType, targetIid, duration, summary);
        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify(
                {
                  status: 'logged',
                  targetType,
                  targetIid,
                  addedDuration: duration,
                  totalTimeSpent: stats.human_total_time_spent || `${stats.total_time_spent}s`,
                  timeEstimate: stats.human_time_estimate || `${stats.time_estimate}s`,
                },
                null,
                2
              ),
            },
          ],
        };
      } catch (error) {
        logger.error('tool.addTimeEntry.error', { error });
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

  // 2. gitlab-set-time-estimate
  registerTool(
    server,
    'gitlab-set-time-estimate',
    'Set or update the estimated time on a GitLab task, issue, or merge request.',
    {
      projectPath: z.string().describe('The project path with namespace'),
      targetType: z.enum(['issue', 'merge_request']).describe('Target entity: "issue" (or task) or "merge_request"'),
      targetIid: z.number().int().describe('The IID of the target entity'),
      duration: z.string().describe('Estimated duration in GitLab format (e.g., "2d 4h", "1w 2d", "30m", or "0m" to clear)'),
    },
    async ({
      projectPath,
      targetType,
      targetIid,
      duration,
    }: {
      projectPath: string;
      targetType: 'issue' | 'merge_request';
      targetIid: number;
      duration: string;
    }) => {
      logger.info('tool.setTimeEstimate.start', { projectPath, targetType, targetIid, duration });
      try {
        const stats = await gitlab.setTimeEstimate(projectPath, targetType, targetIid, duration);
        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify(
                {
                  status: 'updated',
                  targetType,
                  targetIid,
                  timeEstimate: stats.human_time_estimate || `${stats.time_estimate}s`,
                  totalTimeSpent: stats.human_total_time_spent || `${stats.total_time_spent}s`,
                },
                null,
                2
              ),
            },
          ],
        };
      } catch (error) {
        logger.error('tool.setTimeEstimate.error', { error });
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

  // 3. gitlab-get-time-stats
  registerTool(
    server,
    'gitlab-get-time-stats',
    'Get current time tracking statistics (estimate, spent, human-readable totals) for a task, issue, or merge request.',
    {
      projectPath: z.string().describe('The project path with namespace'),
      targetType: z.enum(['issue', 'merge_request']).describe('Target entity: "issue" (or task) or "merge_request"'),
      targetIid: z.number().int().describe('The IID of the target entity'),
    },
    async ({
      projectPath,
      targetType,
      targetIid,
    }: {
      projectPath: string;
      targetType: 'issue' | 'merge_request';
      targetIid: number;
    }) => {
      logger.info('tool.getTimeStats.start', { projectPath, targetType, targetIid });
      try {
        const stats = await gitlab.getTimeStats(projectPath, targetType, targetIid);
        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify(
                {
                  targetType,
                  targetIid,
                  timeEstimate: stats.human_time_estimate,
                  timeEstimateSeconds: stats.time_estimate,
                  totalTimeSpent: stats.human_total_time_spent,
                  totalTimeSpentSeconds: stats.total_time_spent,
                },
                null,
                2
              ),
            },
          ],
        };
      } catch (error) {
        logger.error('tool.getTimeStats.error', { error });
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
