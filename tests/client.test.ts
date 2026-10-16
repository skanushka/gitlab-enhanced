import { describe, expect, it, vi } from 'vitest';
import {
  GitLabClient,
  GitLabNotFoundError,
  GitLabUnauthorizedError,
  GitLabForbiddenError,
  GitLabRateLimitError,
  GitLabReadOnlyError,
} from '../src/gitlab/client.js';
import { Config } from '../src/config.js';

describe('GitLabClient', () => {
  const baseConfig: Config = {
    gitlabBaseUrl: 'https://gitlab.example.com/api/v4',
    gitlabToken: 'test-token',
    requestTimeoutMs: 5000,
    readOnlyMode: false,
    maxRetries: 1,
  };

  it('correctly sets authentication and header parameters', async () => {
    let capturedUrl = '';
    let capturedHeaders: Record<string, string> = {};

    const mockFetch = vi.fn().mockImplementation(async (url: string, init: any) => {
      capturedUrl = url;
      capturedHeaders = init.headers;
      return {
        ok: true,
        status: 200,
        json: async () => ({ id: 42, title: 'Sample MR' }),
      };
    });

    const client = new GitLabClient(baseConfig, mockFetch as any);
    const result = await client.getMergeRequest({ projectPath: 'group/subgroup/project', iid: 15 });

    expect(capturedUrl).toBe('https://gitlab.example.com/api/v4/projects/group%2Fsubgroup%2Fproject/merge_requests/15');
    expect(capturedHeaders['Private-Token']).toBe('test-token');
    expect(capturedHeaders['Accept']).toBe('application/json');
    expect(result.id).toBe(42);
  });

  it('throws GitLabNotFoundError on 404 response', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 404,
      statusText: 'Not Found',
      text: async () => JSON.stringify({ message: '404 Project Not Found' }),
    });

    const client = new GitLabClient(baseConfig, mockFetch as any);

    await expect(client.getProject('nonexistent/project')).rejects.toThrow(GitLabNotFoundError);
  });

  it('throws GitLabUnauthorizedError on 401 response', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      statusText: 'Unauthorized',
      text: async () => '401 Unauthorized',
    });

    const client = new GitLabClient(baseConfig, mockFetch as any);

    await expect(client.getProject('some/project')).rejects.toThrow(GitLabUnauthorizedError);
  });

  it('throws GitLabForbiddenError on 403 response', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 403,
      statusText: 'Forbidden',
      text: async () => '403 Forbidden',
    });

    const client = new GitLabClient(baseConfig, mockFetch as any);

    await expect(client.getProject('some/project')).rejects.toThrow(GitLabForbiddenError);
  });

  it('throws GitLabRateLimitError on 429 response after retries', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 429,
      statusText: 'Too Many Requests',
      text: async () => 'Rate limit exceeded',
    });

    const client = new GitLabClient({ ...baseConfig, maxRetries: 0 }, mockFetch as any);

    await expect(client.getProject('some/project')).rejects.toThrow(GitLabRateLimitError);
  });

  it('enforces read-only mode for mutating operations', async () => {
    const readOnlyClient = new GitLabClient(
      { ...baseConfig, readOnlyMode: true },
      vi.fn() as any
    );

    await expect(
      readOnlyClient.createMergeRequest({
        projectPath: 'group/repo',
        sourceBranch: 'feature',
        targetBranch: 'main',
        title: 'New MR',
      })
    ).rejects.toThrow(GitLabReadOnlyError);

    await expect(
      readOnlyClient.createIssue({
        projectPath: 'group/repo',
        title: 'New Task',
      })
    ).rejects.toThrow(GitLabReadOnlyError);

    await expect(
      readOnlyClient.deleteContainerRepositoryTag('group/repo', 1, 'latest')
    ).rejects.toThrow(GitLabReadOnlyError);
  });

  it('encodes query parameters properly', async () => {
    let capturedUrl = '';
    const mockFetch = vi.fn().mockImplementation(async (url: string) => {
      capturedUrl = url;
      return {
        ok: true,
        status: 200,
        json: async () => [],
      };
    });

    const client = new GitLabClient(baseConfig, mockFetch as any);
    await client.listIssues('my-group/my-project', {
      state: 'opened',
      issueType: 'task',
      search: 'database migration',
      perPage: 25,
      page: 2,
    });

    const url = new URL(capturedUrl);
    expect(url.searchParams.get('state')).toBe('opened');
    expect(url.searchParams.get('issue_type')).toBe('task');
    expect(url.searchParams.get('search')).toBe('database migration');
    expect(url.searchParams.get('per_page')).toBe('25');
    expect(url.searchParams.get('page')).toBe('2');
  });
});
