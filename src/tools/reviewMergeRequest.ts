import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { GitLabClient } from '../gitlab/client.js';
import { registerMergeRequestTools } from './mergeRequests.js';

export function listTools(server: McpServer, gitlab: GitLabClient) {
  registerMergeRequestTools(server, gitlab);
}
