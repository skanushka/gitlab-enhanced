import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { GitLabClient } from '../gitlab/client.js';

/**
 * @deprecated All merge request review and draft comment tools are now managed in mergeRequests.ts
 */
export function registerTools(_server: McpServer, _gitlab: GitLabClient) {
  // Handled in registerMergeRequestTools to prevent duplicate tool registration
}
