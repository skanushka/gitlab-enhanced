import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { GitLabClient } from '../gitlab/client.js';
import { logger } from '../logger.js';
import { registerTool } from './registerHelper.js';

export function registerContainerRegistryTools(server: McpServer, gitlab: GitLabClient) {
  // 1. gitlab-get-container-repositories
  registerTool(
    server,
    'gitlab-get-container-repositories',
    'List container registry image repositories in a GitLab project.',
    {
      projectPath: z.string().describe('The project path with namespace (e.g., "owner/repo")'),
      tagsCount: z.boolean().optional().default(true).describe('Whether to include tag count in the response'),
    },
    async ({ projectPath, tagsCount }: { projectPath: string; tagsCount?: boolean }) => {
      logger.info('tool.getContainerRepositories.start', { projectPath, tagsCount });
      try {
        const repos = await gitlab.listContainerRepositories(projectPath, tagsCount);
        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify(repos, null, 2),
            },
          ],
        };
      } catch (error) {
        logger.error('tool.getContainerRepositories.error', { error });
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

  // 2. gitlab-get-container-repository-tags
  registerTool(
    server,
    'gitlab-get-container-repository-tags',
    'List image tags in a GitLab container registry repository.',
    {
      projectPath: z.string().describe('The project path with namespace'),
      repositoryId: z.number().int().describe('The ID of the container repository'),
    },
    async ({ projectPath, repositoryId }: { projectPath: string; repositoryId: number }) => {
      logger.info('tool.getContainerRepositoryTags.start', { projectPath, repositoryId });
      try {
        const tags = await gitlab.listContainerRepositoryTags(projectPath, repositoryId);
        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify(tags, null, 2),
            },
          ],
        };
      } catch (error) {
        logger.error('tool.getContainerRepositoryTags.error', { error });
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

  // 3. gitlab-get-container-tag-details
  registerTool(
    server,
    'gitlab-get-container-tag-details',
    'Get metadata for a specific container image tag (digest, created date, size).',
    {
      projectPath: z.string().describe('The project path with namespace'),
      repositoryId: z.number().int().describe('The ID of the container repository'),
      tagName: z.string().describe('The name of the tag (e.g. "latest", "v1.0.0")'),
    },
    async ({
      projectPath,
      repositoryId,
      tagName,
    }: {
      projectPath: string;
      repositoryId: number;
      tagName: string;
    }) => {
      logger.info('tool.getContainerTagDetails.start', { projectPath, repositoryId, tagName });
      try {
        const tag = await gitlab.getContainerRepositoryTag(projectPath, repositoryId, tagName);
        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify(tag, null, 2),
            },
          ],
        };
      } catch (error) {
        logger.error('tool.getContainerTagDetails.error', { error });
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

  // 4. gitlab-delete-container-tag
  registerTool(
    server,
    'gitlab-delete-container-tag',
    'Delete a specific image tag from the GitLab container registry.',
    {
      projectPath: z.string().describe('The project path with namespace'),
      repositoryId: z.number().int().describe('The ID of the container repository'),
      tagName: z.string().describe('The tag name to delete'),
    },
    async ({
      projectPath,
      repositoryId,
      tagName,
    }: {
      projectPath: string;
      repositoryId: number;
      tagName: string;
    }) => {
      logger.info('tool.deleteContainerTag.start', { projectPath, repositoryId, tagName });
      try {
        await gitlab.deleteContainerRepositoryTag(projectPath, repositoryId, tagName);
        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify(
                {
                  status: 'deleted',
                  repositoryId,
                  tagName,
                  message: `Tag '${tagName}' deleted successfully`,
                },
                null,
                2
              ),
            },
          ],
        };
      } catch (error) {
        logger.error('tool.deleteContainerTag.error', { error });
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

  // 5. gitlab-get-container-registry-info
  registerTool(
    server,
    'gitlab-get-container-registry-info',
    'Get GitLab Container Registry hostname, image repository path, and commands to build and push images via Docker / Podman / Kaniko.',
    {
      projectPath: z.string().describe('The project path with namespace (e.g., "owner/repo")'),
    },
    async ({ projectPath }: { projectPath: string }) => {
      logger.info('tool.getContainerRegistryInfo.start', { projectPath });
      try {
        const info = await gitlab.getContainerRegistryInfo(projectPath);
        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify(info, null, 2),
            },
          ],
        };
      } catch (error) {
        logger.error('tool.getContainerRegistryInfo.error', { error });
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
