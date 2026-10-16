import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { GitLabClient } from '../gitlab/client.js';
import { logger } from '../logger.js';
import { registerTool } from './registerHelper.js';

export function registerSecurityTools(server: McpServer, gitlab: GitLabClient) {
  // 1. gitlab-get-security-findings
  registerTool(
    server,
    'gitlab-get-security-findings',
    'Get security report summary and findings from a GitLab CI/CD pipeline (SAST, Secret Detection, Dependency Scanning, DAST).',
    {
      projectPath: z.string().describe('The project path with namespace (e.g., "owner/repo")'),
      pipelineId: z.number().int().describe('The pipeline ID to fetch security findings for'),
      reportType: z
        .enum([
          'sast',
          'dast',
          'dependency_scanning',
          'container_scanning',
          'secret_detection',
          'coverage_fuzzing',
          'api_fuzzing',
        ])
        .optional()
        .describe('Optional filter by report type'),
    },
    async ({
      projectPath,
      pipelineId,
      reportType,
    }: {
      projectPath: string;
      pipelineId: number;
      reportType?: string;
    }) => {
      logger.info('tool.getSecurityFindings.start', { projectPath, pipelineId, reportType });
      try {
        const [summary, findings] = await Promise.all([
          gitlab.getPipelineSecurityReportSummary(projectPath, pipelineId).catch((err) => ({
            error: `Summary unavailable: ${err.message}`,
          })),
          gitlab.getPipelineSecurityFindings(projectPath, pipelineId, reportType).catch((err) => ({
            error: `Findings unavailable: ${err.message}`,
          })),
        ]);

        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify(
                {
                  pipelineId,
                  reportType: reportType || 'all',
                  summary,
                  findings,
                },
                null,
                2
              ),
            },
          ],
        };
      } catch (error) {
        logger.error('tool.getSecurityFindings.error', { error });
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

  // 2. gitlab-get-vulnerabilities
  registerTool(
    server,
    'gitlab-get-vulnerabilities',
    'List project vulnerabilities from the GitLab Vulnerability Report with severity and state filters.',
    {
      projectPath: z.string().describe('The project path with namespace'),
      severity: z
        .enum(['info', 'unknown', 'low', 'medium', 'high', 'critical'])
        .optional()
        .describe('Filter by minimum severity level'),
      reportType: z
        .enum([
          'sast',
          'dast',
          'dependency_scanning',
          'container_scanning',
          'secret_detection',
          'coverage_fuzzing',
          'api_fuzzing',
        ])
        .optional()
        .describe('Filter by scanner report type'),
      state: z
        .enum(['detected', 'confirmed', 'dismissed', 'resolved'])
        .optional()
        .default('confirmed')
        .describe('Filter by vulnerability state ("detected", "confirmed", "dismissed", or "resolved")'),
      perPage: z.number().int().optional().default(30).describe('Number of results per page'),
      page: z.number().int().optional().default(1).describe('Page number'),
    },
    async ({
      projectPath,
      severity,
      reportType,
      state,
      perPage,
      page,
    }: {
      projectPath: string;
      severity?: any;
      reportType?: any;
      state?: any;
      perPage?: number;
      page?: number;
    }) => {
      logger.info('tool.getVulnerabilities.start', { projectPath, severity, state });
      try {
        const vulnerabilities = await gitlab.listProjectVulnerabilities(projectPath, {
          severity,
          reportType,
          state,
          perPage,
          page,
        });

        const summary = vulnerabilities.map((v) => ({
          id: v.id,
          title: v.title,
          severity: v.severity,
          confidence: v.confidence,
          reportType: v.report_type,
          state: v.state,
          location: v.finding?.location,
          cve: v.finding?.identifiers?.find((id) => id.type.toLowerCase() === 'cve')?.value,
          webUrl: v.web_url,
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
        logger.error('tool.getVulnerabilities.error', { error });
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

  // 3. gitlab-get-vulnerability-details
  registerTool(
    server,
    'gitlab-get-vulnerability-details',
    'Get comprehensive details, evidence, solutions, and issue links for a specific vulnerability.',
    {
      projectPath: z.string().describe('The project path with namespace'),
      vulnerabilityId: z.number().int().describe('The ID of the vulnerability'),
    },
    async ({
      projectPath,
      vulnerabilityId,
    }: {
      projectPath: string;
      vulnerabilityId: number;
    }) => {
      logger.info('tool.getVulnerabilityDetails.start', { projectPath, vulnerabilityId });
      try {
        const vuln = await gitlab.getVulnerabilityDetails(projectPath, vulnerabilityId);
        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify(vuln, null, 2),
            },
          ],
        };
      } catch (error) {
        logger.error('tool.getVulnerabilityDetails.error', { error });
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
