import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { ZodRawShape } from 'zod';

export type ToolResponse = {
  content: Array<{ type: 'text'; text: string }>;
  isError?: boolean;
};

/**
 * Type-safe tool registration wrapper.
 * Avoids TypeScript compiler exponential union expansion on overloaded McpServer.tool signatures.
 */
export function registerTool<T extends ZodRawShape, Args = any>(
  server: McpServer,
  name: string,
  description: string,
  schema: T,
  handler: (args: Args) => Promise<ToolResponse>
): void {
  (server as any).tool(name, description, schema, handler);
}
