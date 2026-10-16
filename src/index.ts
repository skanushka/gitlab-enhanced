#!/usr/bin/env node

import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { registerAllTools } from './tools/index.js';
import { loadConfig } from './config.js';
import { GitLabClient } from './gitlab/client.js';
import { logger } from './logger.js';

export async function createServer() {
  const config = loadConfig();
  const gitlab = new GitLabClient(config);

  const server = new McpServer({
    name: 'gitlab-enhanced',
    version: '2.0.0',
  });

  registerAllTools(server, gitlab);

  return { server, config, gitlab };
}

async function main() {
  try {
    const { server, config } = await createServer();

    const transport = new StdioServerTransport();
    await server.connect(transport);

    logger.info('GitLab Enhanced MCP server started', {
      version: '2.0.0',
      baseUrl: config.gitlabBaseUrl,
      readOnly: config.readOnlyMode,
    });
  } catch (error) {
    logger.error('Failed to start GitLab Enhanced MCP server', {
      error: error instanceof Error ? error.message : String(error),
    });
    process.exit(1);
  }
}

if (process.env.NODE_ENV !== 'test') {
  main();
}
