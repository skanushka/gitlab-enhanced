import { describe, expect, it, vi } from 'vitest';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { GitLabClient } from '../src/gitlab/client.js';
import { registerAllTools } from '../src/tools/index.js';

describe('MCP Tools Registration and Execution', () => {
  const dummyConfig = {
    gitlabBaseUrl: 'https://gitlab.example.com/api/v4',
    gitlabToken: 'test-token',
    requestTimeoutMs: 5000,
    readOnlyMode: false,
    maxRetries: 1,
  };

  function setup() {
    const mockGitLab = new GitLabClient(dummyConfig, vi.fn() as any);
    const server = new McpServer({ name: 'gitlab-enhanced', version: '2.0.0' });
    registerAllTools(server, mockGitLab);
    const registeredTools = (server as any)._registeredTools;
    return { mockGitLab, server, registeredTools };
  }

  it('registers all required enterprise tools', () => {
    const { registeredTools } = setup();

    const expectedTools = [
      // Merge Requests
      'gitlab-get-merge-request',
      'gitlab-create-merge-request',
      'gitlab-update-merge-request',
      'gitlab-merge-merge-request',
      'gitlab-review-merge-request',
      'gitlab-post-draft-review',
      'gitlab-create-mr-discussion',
      // Tasks & Issues
      'gitlab-get-task',
      'gitlab-create-task',
      'gitlab-update-task',
      'gitlab-list-tasks',
      // Time Tracking
      'gitlab-add-time-entry',
      'gitlab-set-time-estimate',
      'gitlab-get-time-stats',
      // CI/CD Pipelines
      'gitlab-get-pipeline-status',
      'gitlab-list-pipelines',
      'gitlab-trigger-pipeline',
      'gitlab-retry-pipeline',
      'gitlab-cancel-pipeline',
      'gitlab-get-pipeline-jobs',
      'gitlab-get-job-trace',
      // Security Findings & Vulnerabilities
      'gitlab-get-security-findings',
      'gitlab-get-vulnerabilities',
      'gitlab-get-vulnerability-details',
      // Container Registry
      'gitlab-get-container-repositories',
      'gitlab-get-container-repository-tags',
      'gitlab-get-container-tag-details',
      'gitlab-delete-container-tag',
      'gitlab-get-container-registry-info',
      // Repository
      'gitlab-get-project',
      'gitlab-get-file',
      'gitlab-commit-files',
      'gitlab-create-branch',
      'gitlab-get-branch',
    ];

    for (const toolName of expectedTools) {
      expect(registeredTools[toolName]).toBeDefined();
      expect(registeredTools[toolName].description).toBeTruthy();
    }
  });

  it('executes gitlab-create-branch successfully', async () => {
    const { mockGitLab, registeredTools } = setup();
    vi.spyOn(mockGitLab, 'createBranch').mockResolvedValue({
      name: 'feature/payment-gateway',
      merged: false,
      protected: false,
      default: false,
      web_url: 'https://gitlab.example.com/group/repo/-/tree/feature/payment-gateway',
      commit: {
        id: '1234567890abcdef',
        short_id: '12345678',
        title: 'Initial commit',
        created_at: '2026-10-15T12:00:00Z',
        message: 'Initial commit',
      },
    });

    const handler = registeredTools['gitlab-create-branch'].handler;
    const response = await handler({
      projectPath: 'group/repo',
      branch: 'feature/payment-gateway',
      ref: 'main',
    });

    expect(response.isError).toBeFalsy();
    const parsed = JSON.parse(response.content[0].text);
    expect(parsed.status).toBe('created');
    expect(parsed.branch).toBe('feature/payment-gateway');
    expect(parsed.ref).toBe('main');
  });

  it('executes gitlab-get-merge-request successfully', async () => {
    const { mockGitLab, registeredTools } = setup();
    vi.spyOn(mockGitLab, 'getMergeRequest').mockResolvedValue({
      id: 101,
      iid: 1,
      title: 'Fix issue',
      state: 'opened',
      web_url: 'https://gitlab.example.com/mr/1',
    } as any);

    const handler = registeredTools['gitlab-get-merge-request'].handler;
    const response = await handler({ projectPath: 'group/repo', mergeRequestIid: 1 });

    expect(response.isError).toBeFalsy();
    const parsed = JSON.parse(response.content[0].text);
    expect(parsed.id).toBe(101);
    expect(parsed.title).toBe('Fix issue');
  });

  it('executes gitlab-create-task successfully', async () => {
    const { mockGitLab, registeredTools } = setup();
    vi.spyOn(mockGitLab, 'createIssue').mockResolvedValue({
      id: 202,
      iid: 5,
      title: 'Implement database index',
      issue_type: 'task',
      web_url: 'https://gitlab.example.com/issues/5',
      labels: ['backend'],
      due_date: '2026-12-31',
    } as any);

    const handler = registeredTools['gitlab-create-task'].handler;
    const response = await handler({
      projectPath: 'group/repo',
      title: 'Implement database index',
      issueType: 'task',
      labels: ['backend'],
      dueDate: '2026-12-31',
    });

    expect(response.isError).toBeFalsy();
    const parsed = JSON.parse(response.content[0].text);
    expect(parsed.status).toBe('created');
    expect(parsed.iid).toBe(5);
  });

  it('executes gitlab-add-time-entry successfully', async () => {
    const { mockGitLab, registeredTools } = setup();
    vi.spyOn(mockGitLab, 'addSpentTime').mockResolvedValue({
      time_estimate: 7200,
      total_time_spent: 3600,
      human_time_estimate: '2h',
      human_total_time_spent: '1h',
    });

    const handler = registeredTools['gitlab-add-time-entry'].handler;
    const response = await handler({
      projectPath: 'group/repo',
      targetType: 'issue',
      targetIid: 5,
      duration: '1h',
      summary: 'Reviewed security rules',
    });

    expect(response.isError).toBeFalsy();
    const parsed = JSON.parse(response.content[0].text);
    expect(parsed.status).toBe('logged');
    expect(parsed.addedDuration).toBe('1h');
    expect(parsed.totalTimeSpent).toBe('1h');
  });

  it('executes gitlab-get-pipeline-status successfully', async () => {
    const { mockGitLab, registeredTools } = setup();
    vi.spyOn(mockGitLab, 'getPipeline').mockResolvedValue({
      id: 500,
      status: 'success',
      ref: 'main',
      sha: 'abcdef123456',
      web_url: 'https://gitlab.example.com/pipelines/500',
      duration: 120,
      created_at: '2026-04-01T10:00:00Z',
    } as any);
    vi.spyOn(mockGitLab, 'getPipelineJobs').mockResolvedValue([
      {
        id: 1001,
        name: 'test',
        stage: 'test',
        status: 'success',
        duration: 45,
        allow_failure: false,
      } as any,
    ]);

    const handler = registeredTools['gitlab-get-pipeline-status'].handler;
    const response = await handler({ projectPath: 'group/repo', pipelineId: 500 });

    expect(response.isError).toBeFalsy();
    const parsed = JSON.parse(response.content[0].text);
    expect(parsed.id).toBe(500);
    expect(parsed.status).toBe('success');
    expect(parsed.jobsCount).toBe(1);
  });

  it('executes gitlab-get-container-registry-info successfully', async () => {
    const { mockGitLab, registeredTools } = setup();
    vi.spyOn(mockGitLab, 'getContainerRegistryInfo').mockResolvedValue({
      registryHost: 'registry.gitlab.com',
      imagePath: 'registry.gitlab.com/group/repo',
      dockerLoginCommand: 'docker login registry.gitlab.com -u <username> -p <token>',
      dockerPushExample: 'docker build -t registry.gitlab.com/group/repo:latest . && docker push registry.gitlab.com/group/repo:latest',
    });

    const handler = registeredTools['gitlab-get-container-registry-info'].handler;
    const response = await handler({ projectPath: 'group/repo' });

    expect(response.isError).toBeFalsy();
    const parsed = JSON.parse(response.content[0].text);
    expect(parsed.registryHost).toBe('registry.gitlab.com');
    expect(parsed.imagePath).toBe('registry.gitlab.com/group/repo');
  });
});
