import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { GitLabClient } from '../gitlab/client.js';
import { registerMergeRequestTools } from './mergeRequests.js';
import { registerTaskAndIssueTools } from './tasksAndIssues.js';
import { registerTimeTrackingTools } from './timeTracking.js';
import { registerPipelineTools } from './pipelines.js';
import { registerSecurityTools } from './security.js';
import { registerContainerRegistryTools } from './containerRegistry.js';
import { registerRepositoryTools } from './repository.js';

export function registerAllTools(server: McpServer, gitlab: GitLabClient) {
  registerMergeRequestTools(server, gitlab);
  registerTaskAndIssueTools(server, gitlab);
  registerTimeTrackingTools(server, gitlab);
  registerPipelineTools(server, gitlab);
  registerSecurityTools(server, gitlab);
  registerContainerRegistryTools(server, gitlab);
  registerRepositoryTools(server, gitlab);
}

export {
  registerMergeRequestTools,
  registerTaskAndIssueTools,
  registerTimeTrackingTools,
  registerPipelineTools,
  registerSecurityTools,
  registerContainerRegistryTools,
  registerRepositoryTools,
};
