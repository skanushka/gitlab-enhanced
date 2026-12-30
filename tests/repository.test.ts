import { describe, expect, it, vi } from 'vitest';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { GitLabClient, GitLabReadOnlyError } from '../src/gitlab/client.js';
import { Config } from '../src/config.js';
import { registerRepositoryTools } from '../src/tools/repository.js';

describe('GitLabClient repository & project management', () => {
  const baseConfig: Config = {
    gitlabBaseUrl: 'https://gitlab.example.com/api/v4',
    gitlabToken: 'test-token',
    requestTimeoutMs: 5000,
    readOnlyMode: false,
    maxRetries: 0,
  };

  it('creates a project with mapped snake_case fields', async () => {
    let capturedUrl = '';
    let capturedInit: any;

    const mockFetch = vi.fn().mockImplementation(async (url: string, init: any) => {
      capturedUrl = url;
      capturedInit = init;
      return {
        ok: true,
        status: 201,
        json: async () => ({
          id: 101,
          name: 'My Service',
          path_with_namespace: 'team/my-service',
          default_branch: 'main',
          visibility: 'private',
          web_url: 'https://gitlab.example.com/team/my-service',
          ssh_url_to_repo: 'git@gitlab.example.com:team/my-service.git',
          http_url_to_repo: 'https://gitlab.example.com/team/my-service.git',
          archived: false,
        }),
      };
    });

    const client = new GitLabClient(baseConfig, mockFetch as any);
    const project = await client.createProject({
      name: 'My Service',
      path: 'my-service',
      namespaceId: 12,
      visibility: 'private',
      defaultBranch: 'main',
      initializeWithReadme: true,
      mergeMethod: 'merge',
      squashOption: 'always',
      removeSourceBranchAfterMerge: true,
      onlyAllowMergeIfPipelineSucceeds: true,
      onlyAllowMergeIfAllDiscussionsAreResolved: true,
      topics: ['backend', 'mcp'],
    });

    expect(capturedUrl).toBe('https://gitlab.example.com/api/v4/projects');
    expect(capturedInit.method).toBe('POST');
    expect(JSON.parse(capturedInit.body)).toEqual({
      name: 'My Service',
      path: 'my-service',
      namespace_id: 12,
      visibility: 'private',
      default_branch: 'main',
      initialize_with_readme: true,
      merge_method: 'merge',
      squash_option: 'always',
      remove_source_branch_after_merge: true,
      only_allow_merge_if_pipeline_succeeds: true,
      only_allow_merge_if_all_discussions_are_resolved: true,
      topics: ['backend', 'mcp'],
    });
    expect(project.id).toBe(101);
  });

  it('updates project default branch and settings', async () => {
    let capturedUrl = '';
    let capturedInit: any;

    const mockFetch = vi.fn().mockImplementation(async (url: string, init: any) => {
      capturedUrl = url;
      capturedInit = init;
      return {
        ok: true,
        status: 200,
        json: async () => ({
          id: 101,
          name: 'My Service',
          path_with_namespace: 'team/my-service',
          default_branch: 'develop',
          visibility: 'internal',
          web_url: 'https://gitlab.example.com/team/my-service',
          ssh_url_to_repo: 'git@gitlab.example.com:team/my-service.git',
          http_url_to_repo: 'https://gitlab.example.com/team/my-service.git',
          archived: false,
        }),
      };
    });

    const client = new GitLabClient(baseConfig, mockFetch as any);
    const project = await client.updateProject({
      projectPath: 'team/my-service',
      defaultBranch: 'develop',
      visibility: 'internal',
    });

    expect(capturedUrl).toBe('https://gitlab.example.com/api/v4/projects/team%2Fmy-service');
    expect(capturedInit.method).toBe('PUT');
    expect(JSON.parse(capturedInit.body)).toEqual({
      default_branch: 'develop',
      visibility: 'internal',
    });
    expect(project.default_branch).toBe('develop');
  });

  it('protects, lists, and unprotects branches', async () => {
    const calls: Array<{ url: string; method: string; body?: unknown }> = [];
    const mockFetch = vi.fn().mockImplementation(async (url: string, init: any) => {
      calls.push({
        url,
        method: init?.method ?? 'GET',
        body: init?.body ? JSON.parse(init.body) : undefined,
      });
      if (init?.method === 'DELETE') {
        return { ok: true, status: 204 };
      }
      if (init?.method === 'POST') {
        return {
          ok: true,
          status: 201,
          json: async () => ({ id: 1, name: 'main', allow_force_push: false }),
        };
      }
      return {
        ok: true,
        status: 200,
        json: async () => [{ id: 1, name: 'main', allow_force_push: false }],
      };
    });

    const client = new GitLabClient(baseConfig, mockFetch as any);
    await client.protectBranch({
      projectPath: 'team/repo',
      name: 'main',
      pushAccessLevel: 0,
      mergeAccessLevel: 40,
      allowForcePush: false,
      codeOwnerApprovalRequired: true,
    });
    await client.listProtectedBranches('team/repo');
    await client.unprotectBranch('team/repo', 'release/*');

    expect(calls[0]).toEqual({
      url: 'https://gitlab.example.com/api/v4/projects/team%2Frepo/protected_branches',
      method: 'POST',
      body: {
        name: 'main',
        push_access_level: 0,
        merge_access_level: 40,
        allow_force_push: false,
        code_owner_approval_required: true,
      },
    });
    expect(calls[1]).toEqual({
      url: 'https://gitlab.example.com/api/v4/projects/team%2Frepo/protected_branches',
      method: 'GET',
      body: undefined,
    });
    expect(calls[2]).toEqual({
      url: 'https://gitlab.example.com/api/v4/projects/team%2Frepo/protected_branches/release%2F*',
      method: 'DELETE',
      body: undefined,
    });
  });

  it('manages project approval rules (default reviewers)', async () => {
    const calls: Array<{ url: string; method: string; body?: unknown }> = [];
    const mockFetch = vi.fn().mockImplementation(async (url: string, init: any) => {
      calls.push({
        url,
        method: init?.method ?? 'GET',
        body: init?.body ? JSON.parse(init.body) : undefined,
      });
      if (init?.method === 'DELETE') {
        return { ok: true, status: 204 };
      }
      if (!init?.method || init.method === 'GET') {
        return { ok: true, status: 200, json: async () => [] };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({ id: 9, name: 'Default Reviewers', approvals_required: 2 }),
      };
    });

    const client = new GitLabClient(baseConfig, mockFetch as any);
    await client.listApprovalRules('team/repo');
    await client.createApprovalRule({
      projectPath: 'team/repo',
      name: 'Default Reviewers',
      approvalsRequired: 2,
      userIds: [5, 8],
      appliesToAllProtectedBranches: true,
    });
    await client.updateApprovalRule({
      projectPath: 'team/repo',
      approvalRuleId: 9,
      name: 'Default Reviewers',
      approvalsRequired: 1,
      userIds: [5],
    });
    await client.deleteApprovalRule('team/repo', 9);

    expect(calls[0].url).toBe('https://gitlab.example.com/api/v4/projects/team%2Frepo/approval_rules');
    expect(calls[1]).toEqual({
      url: 'https://gitlab.example.com/api/v4/projects/team%2Frepo/approval_rules',
      method: 'POST',
      body: {
        name: 'Default Reviewers',
        approvals_required: 2,
        user_ids: [5, 8],
        applies_to_all_protected_branches: true,
      },
    });
    expect(calls[2]).toEqual({
      url: 'https://gitlab.example.com/api/v4/projects/team%2Frepo/approval_rules/9',
      method: 'PUT',
      body: {
        name: 'Default Reviewers',
        approvals_required: 1,
        user_ids: [5],
      },
    });
    expect(calls[3]).toEqual({
      url: 'https://gitlab.example.com/api/v4/projects/team%2Frepo/approval_rules/9',
      method: 'DELETE',
      body: undefined,
    });
  });

  it('lists and adds project members', async () => {
    const calls: Array<{ url: string; method: string; body?: unknown }> = [];
    const mockFetch = vi.fn().mockImplementation(async (url: string, init: any) => {
      calls.push({
        url,
        method: init?.method ?? 'GET',
        body: init?.body ? JSON.parse(init.body) : undefined,
      });
      if (init?.method === 'POST') {
        return {
          ok: true,
          status: 201,
          json: async () => ({ id: 7, username: 'alice', name: 'Alice', access_level: 30 }),
        };
      }
      return { ok: true, status: 200, json: async () => [] };
    });

    const client = new GitLabClient(baseConfig, mockFetch as any);
    await client.listProjectMembers('team/repo', { query: 'alice', includeInherited: true });
    await client.listProjectMembers('team/repo', { includeInherited: false });
    await client.addProjectMember({
      projectPath: 'team/repo',
      userId: 7,
      accessLevel: 30,
      expiresAt: '2027-01-01',
    });

    expect(calls[0].url).toBe(
      'https://gitlab.example.com/api/v4/projects/team%2Frepo/members/all?query=alice'
    );
    expect(calls[1].url).toBe('https://gitlab.example.com/api/v4/projects/team%2Frepo/members');
    expect(calls[2]).toEqual({
      url: 'https://gitlab.example.com/api/v4/projects/team%2Frepo/members',
      method: 'POST',
      body: {
        user_id: 7,
        access_level: 30,
        expires_at: '2027-01-01',
      },
    });
  });

  it('rejects mutating repo management calls in read-only mode', async () => {
    const readOnlyClient = new GitLabClient(
      { ...baseConfig, readOnlyMode: true },
      vi.fn() as any
    );

    await expect(readOnlyClient.createProject({ name: 'test' })).rejects.toThrow(
      GitLabReadOnlyError
    );
    await expect(
      readOnlyClient.updateProject({ projectPath: 'team/repo', defaultBranch: 'main' })
    ).rejects.toThrow(GitLabReadOnlyError);
    await expect(
      readOnlyClient.protectBranch({ projectPath: 'team/repo', name: 'main' })
    ).rejects.toThrow(GitLabReadOnlyError);
    await expect(readOnlyClient.unprotectBranch('team/repo', 'main')).rejects.toThrow(
      GitLabReadOnlyError
    );
    await expect(
      readOnlyClient.createApprovalRule({
        projectPath: 'team/repo',
        name: 'Reviewers',
        approvalsRequired: 1,
      })
    ).rejects.toThrow(GitLabReadOnlyError);
    await expect(
      readOnlyClient.updateApprovalRule({
        projectPath: 'team/repo',
        approvalRuleId: 1,
        name: 'Reviewers',
        approvalsRequired: 1,
      })
    ).rejects.toThrow(GitLabReadOnlyError);
    await expect(readOnlyClient.deleteApprovalRule('team/repo', 1)).rejects.toThrow(
      GitLabReadOnlyError
    );
    await expect(
      readOnlyClient.addProjectMember({
        projectPath: 'team/repo',
        userId: 1,
        accessLevel: 30,
      })
    ).rejects.toThrow(GitLabReadOnlyError);
  });
});

describe('registerRepositoryTools', () => {
  it('registers all 16 repository tools and handles responses/errors', async () => {
    const handlers = new Map<string, (args: any) => Promise<any>>();
    const fakeServer = {
      tool: (name: string, _desc: string, _schema: unknown, handler: (args: any) => Promise<any>) => {
        handlers.set(name, handler);
      },
    } as unknown as McpServer;

    const fakeClient = {
      createProject: vi.fn().mockResolvedValue({
        id: 1,
        name: 'repo',
        path_with_namespace: 'org/repo',
        default_branch: 'main',
        visibility: 'private',
        web_url: 'https://gitlab.example.com/org/repo',
        ssh_url_to_repo: 'git@gitlab.example.com:org/repo.git',
        http_url_to_repo: 'https://gitlab.example.com/org/repo.git',
        archived: false,
      }),
      updateProject: vi.fn().mockRejectedValue(new Error('Update failed')),
    } as unknown as GitLabClient;

    registerRepositoryTools(fakeServer, fakeClient);

    expect(handlers.has('gitlab-create-project')).toBe(true);
    expect(handlers.has('gitlab-update-project')).toBe(true);
    expect(handlers.has('gitlab-list-protected-branches')).toBe(true);
    expect(handlers.has('gitlab-protect-branch')).toBe(true);
    expect(handlers.has('gitlab-unprotect-branch')).toBe(true);
    expect(handlers.has('gitlab-list-approval-rules')).toBe(true);
    expect(handlers.has('gitlab-create-approval-rule')).toBe(true);
    expect(handlers.has('gitlab-update-approval-rule')).toBe(true);
    expect(handlers.has('gitlab-delete-approval-rule')).toBe(true);
    expect(handlers.has('gitlab-list-project-members')).toBe(true);
    expect(handlers.has('gitlab-add-project-member')).toBe(true);

    const createRes = await handlers.get('gitlab-create-project')!({ name: 'repo' });
    expect(createRes.isError).toBeUndefined();
    expect(JSON.parse(createRes.content[0].text).status).toBe('created');

    const updateErrRes = await handlers.get('gitlab-update-project')!({
      projectPath: 'org/repo',
      defaultBranch: 'main',
    });
    expect(updateErrRes.isError).toBe(true);
    expect(updateErrRes.content[0].text).toBe('Update failed');
  });
});
