import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { GitLabClient } from '../gitlab/client.js';
import { logger } from '../logger.js';
import { registerTool } from './registerHelper.js';

export function registerPipelineTools(server: McpServer, gitlab: GitLabClient) {
  // 1. gitlab-get-pipeline-status
  registerTool(
    server,
    'gitlab-get-pipeline-status',
    'Get detailed status of a GitLab CI/CD pipeline, including duration, stages, and execution health.',
    {
      projectPath: z.string().describe('The project path with namespace (e.g., "owner/repo")'),
      pipelineId: z.number().int().describe('The ID of the pipeline'),
    },
    async ({ projectPath, pipelineId }: { projectPath: string; pipelineId: number }) => {
      logger.info('tool.getPipelineStatus.start', { projectPath, pipelineId });
      try {
        const [pipeline, jobs] = await Promise.all([
          gitlab.getPipeline(projectPath, pipelineId),
          gitlab.getPipelineJobs(projectPath, pipelineId),
        ]);

        const jobsSummary = jobs.map((j) => ({
          id: j.id,
          name: j.name,
          stage: j.stage,
          status: j.status,
          duration: j.duration,
          failureReason: j.failure_reason,
          allowFailure: j.allow_failure,
        }));

        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify(
                {
                  id: pipeline.id,
                  status: pipeline.status,
                  ref: pipeline.ref,
                  sha: pipeline.sha,
                  webUrl: pipeline.web_url,
                  durationSeconds: pipeline.duration,
                  queuedDurationSeconds: pipeline.queued_duration,
                  coverage: pipeline.coverage,
                  createdAt: pipeline.created_at,
                  startedAt: pipeline.started_at,
                  finishedAt: pipeline.finished_at,
                  jobsCount: jobs.length,
                  jobs: jobsSummary,
                },
                null,
                2
              ),
            },
          ],
        };
      } catch (error) {
        logger.error('tool.getPipelineStatus.error', { error });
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

  // 2. gitlab-list-pipelines
  registerTool(
    server,
    'gitlab-list-pipelines',
    'List CI/CD pipelines in a GitLab project with status, ref, and commit filters.',
    {
      projectPath: z.string().describe('The project path with namespace'),
      status: z
        .enum([
          'running',
          'pending',
          'success',
          'failed',
          'canceled',
          'skipped',
          'manual',
        ])
        .optional()
        .describe('Filter by pipeline status'),
      ref: z.string().optional().describe('Filter by branch or tag name'),
      sha: z.string().optional().describe('Filter by commit SHA'),
      perPage: z.number().int().optional().default(20).describe('Number of pipelines to return'),
    },
    async ({
      projectPath,
      status,
      ref,
      sha,
      perPage,
    }: {
      projectPath: string;
      status?: any;
      ref?: string;
      sha?: string;
      perPage?: number;
    }) => {
      logger.info('tool.listPipelines.start', { projectPath, status, ref });
      try {
        const pipelines = await gitlab.listPipelines(projectPath, {
          status,
          ref,
          sha,
          perPage,
        });

        const summary = pipelines.map((p) => ({
          id: p.id,
          status: p.status,
          ref: p.ref,
          sha: p.sha.substring(0, 8),
          webUrl: p.web_url,
          source: p.source,
          createdAt: p.created_at,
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
        logger.error('tool.listPipelines.error', { error });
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

  // 3. gitlab-trigger-pipeline
  registerTool(
    server,
    'gitlab-trigger-pipeline',
    'Trigger a new CI/CD pipeline on a branch or tag, with optional pipeline variables.',
    {
      projectPath: z.string().describe('The project path with namespace'),
      ref: z.string().describe('Branch or tag to run pipeline on (e.g., "main" or "v1.0.0")'),
      variables: z
        .array(
          z.object({
            key: z.string().describe('Variable name'),
            value: z.string().describe('Variable value'),
            variable_type: z.enum(['env_var', 'file']).optional().describe('Variable type'),
          })
        )
        .optional()
        .describe('Custom CI/CD variables for this pipeline run'),
    },
    async ({
      projectPath,
      ref,
      variables,
    }: {
      projectPath: string;
      ref: string;
      variables?: Array<{ key: string; value: string; variable_type?: 'env_var' | 'file' }>;
    }) => {
      logger.info('tool.triggerPipeline.start', { projectPath, ref });
      try {
        const pipeline = await gitlab.createPipeline({ projectPath, ref, variables });
        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify(
                {
                  status: 'triggered',
                  pipelineId: pipeline.id,
                  ref: pipeline.ref,
                  pipelineStatus: pipeline.status,
                  webUrl: pipeline.web_url,
                },
                null,
                2
              ),
            },
          ],
        };
      } catch (error) {
        logger.error('tool.triggerPipeline.error', { error });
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

  // 4. gitlab-retry-pipeline
  registerTool(
    server,
    'gitlab-retry-pipeline',
    'Retry failed or canceled jobs in a GitLab pipeline.',
    {
      projectPath: z.string().describe('The project path with namespace'),
      pipelineId: z.number().int().describe('The ID of the pipeline to retry'),
    },
    async ({ projectPath, pipelineId }: { projectPath: string; pipelineId: number }) => {
      logger.info('tool.retryPipeline.start', { projectPath, pipelineId });
      try {
        const pipeline = await gitlab.retryPipeline(projectPath, pipelineId);
        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify(
                {
                  status: 'retrying',
                  pipelineId: pipeline.id,
                  pipelineStatus: pipeline.status,
                  webUrl: pipeline.web_url,
                },
                null,
                2
              ),
            },
          ],
        };
      } catch (error) {
        logger.error('tool.retryPipeline.error', { error });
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

  // 5. gitlab-cancel-pipeline
  registerTool(
    server,
    'gitlab-cancel-pipeline',
    'Cancel a running or pending GitLab pipeline.',
    {
      projectPath: z.string().describe('The project path with namespace'),
      pipelineId: z.number().int().describe('The ID of the pipeline to cancel'),
    },
    async ({ projectPath, pipelineId }: { projectPath: string; pipelineId: number }) => {
      logger.info('tool.cancelPipeline.start', { projectPath, pipelineId });
      try {
        const pipeline = await gitlab.cancelPipeline(projectPath, pipelineId);
        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify(
                {
                  status: 'canceled',
                  pipelineId: pipeline.id,
                  pipelineStatus: pipeline.status,
                },
                null,
                2
              ),
            },
          ],
        };
      } catch (error) {
        logger.error('tool.cancelPipeline.error', { error });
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

  // 6. gitlab-get-pipeline-jobs
  registerTool(
    server,
    'gitlab-get-pipeline-jobs',
    'List all jobs in a GitLab pipeline with stage, status, failure reasons, and duration.',
    {
      projectPath: z.string().describe('The project path with namespace'),
      pipelineId: z.number().int().describe('The ID of the pipeline'),
      scope: z.string().optional().describe('Filter jobs by status or scope (e.g. "failed")'),
    },
    async ({
      projectPath,
      pipelineId,
      scope,
    }: {
      projectPath: string;
      pipelineId: number;
      scope?: string;
    }) => {
      logger.info('tool.getPipelineJobs.start', { projectPath, pipelineId, scope });
      try {
        const jobs = await gitlab.getPipelineJobs(projectPath, pipelineId, scope);
        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify(jobs, null, 2),
            },
          ],
        };
      } catch (error) {
        logger.error('tool.getPipelineJobs.error', { error });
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

  // 7. gitlab-get-job-trace
  registerTool(
    server,
    'gitlab-get-job-trace',
    'Fetch the terminal output log (trace) of a CI/CD job to diagnose build, test, or deployment failures.',
    {
      projectPath: z.string().describe('The project path with namespace'),
      jobId: z.number().int().describe('The ID of the job'),
      tailLines: z.number().int().optional().default(200).describe('Maximum number of tail lines to return (default 200)'),
    },
    async ({
      projectPath,
      jobId,
      tailLines,
    }: {
      projectPath: string;
      jobId: number;
      tailLines: number;
    }) => {
      logger.info('tool.getJobTrace.start', { projectPath, jobId, tailLines });
      try {
        const fullTrace = await gitlab.getJobTrace(projectPath, jobId);
        const lines = fullTrace.split('\n');
        const truncated = lines.length > tailLines ? lines.slice(lines.length - tailLines).join('\n') : fullTrace;

        return {
          content: [
            {
              type: 'text' as const,
              text: truncated,
            },
          ],
        };
      } catch (error) {
        logger.error('tool.getJobTrace.error', { error });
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
