import { fetch as undiciFetch } from 'undici';
import { Config } from '../config.js';
import { logger } from '../logger.js';
import {
  AddProjectMemberInput,
  CreateApprovalRuleInput,
  CreateBranchInput,
  CreateCommitInput,
  CreateDraftNoteInput,
  CreateMergeRequestInput,
  CreatePipelineInput,
  CreateProjectInput,
  CreateTaskInput,
  GitLabApprovalRule,
  GitLabBranch,
  GitLabCommitAction,
  GitLabContainerRepository,
  GitLabContainerTag,
  GitLabDiffFile,
  GitLabDiffVersion,
  GitLabFileContent,
  GitLabIssue,
  GitLabJob,
  GitLabMergeRequest,
  GitLabMergeRequestDetails,
  GitLabNote,
  GitLabPipeline,
  GitLabProject,
  GitLabProjectMember,
  GitLabProtectedBranch,
  GitLabTimeStats,
  GitLabVulnerability,
  GitLabVulnerabilityFinding,
  MergeMergeRequestInput,
  ProtectBranchInput,
  UpdateApprovalRuleInput,
  UpdateMergeRequestInput,
  UpdateProjectInput,
  UpdateTaskInput,
} from './types.js';

export class GitLabApiError extends Error {
  public readonly status: number;
  public readonly statusText: string;
  public readonly responseBody?: unknown;

  constructor(status: number, statusText: string, bodyText: string) {
    let parsedBody: unknown;
    try {
      parsedBody = JSON.parse(bodyText);
    } catch {
      parsedBody = bodyText;
    }

    const message = `GitLab API request failed: ${status} ${statusText}${
      typeof parsedBody === 'string'
        ? `: ${parsedBody}`
        : `: ${JSON.stringify(parsedBody)}`
    }`;
    super(message);
    this.name = 'GitLabApiError';
    this.status = status;
    this.statusText = statusText;
    this.responseBody = parsedBody;
  }
}

export class GitLabNotFoundError extends GitLabApiError {
  constructor(statusText: string, bodyText: string) {
    super(404, statusText, bodyText);
    this.name = 'GitLabNotFoundError';
  }
}

export class GitLabUnauthorizedError extends GitLabApiError {
  constructor(statusText: string, bodyText: string) {
    super(401, statusText, bodyText);
    this.name = 'GitLabUnauthorizedError';
  }
}

export class GitLabForbiddenError extends GitLabApiError {
  constructor(statusText: string, bodyText: string) {
    super(403, statusText, bodyText);
    this.name = 'GitLabForbiddenError';
  }
}

export class GitLabRateLimitError extends GitLabApiError {
  constructor(statusText: string, bodyText: string) {
    super(429, statusText, bodyText);
    this.name = 'GitLabRateLimitError';
  }
}

export class GitLabReadOnlyError extends Error {
  constructor(operation: string) {
    super(`Operation '${operation}' rejected: MCP server is configured in read-only mode (GITLAB_READ_ONLY=true).`);
    this.name = 'GitLabReadOnlyError';
  }
}

export interface FetchOptions extends RequestInit {
  retry?: number;
  params?: Record<string, string | number | boolean | undefined | null>;
  responseType?: 'json' | 'text';
}

export class GitLabClient {
  constructor(
    private readonly config: Config,
    private readonly httpFetch: typeof undiciFetch = undiciFetch
  ) {}

  private checkReadOnly(operation: string) {
    if (this.config.readOnlyMode) {
      throw new GitLabReadOnlyError(operation);
    }
  }

  private headers() {
    return {
      'Private-Token': this.config.gitlabToken,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    };
  }

  private encodePath(projectPath: string): string {
    return encodeURIComponent(projectPath.trim());
  }

  private buildUrl(path: string, params?: Record<string, string | number | boolean | undefined | null>): string {
    const base = this.config.gitlabBaseUrl.replace(/\/+$/, '');
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    const url = new URL(`${base}${cleanPath}`);

    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          url.searchParams.append(key, String(value));
        }
      });
    }

    return url.toString();
  }

  public async request<T>(path: string, options: FetchOptions = {}): Promise<T> {
    const { retry = this.config.maxRetries, params, responseType = 'json', ...init } = options;
    const url = this.buildUrl(path, params);

    for (let attempt = 0; attempt <= retry; attempt += 1) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), this.config.requestTimeoutMs);

      try {
        logger.debug('gitlab.request.start', {
          url,
          method: init.method ?? 'GET',
          attempt,
        });

        const res = await this.httpFetch(url, {
          ...init,
          headers: {
            ...this.headers(),
            ...(init.headers ?? {}),
          },
          signal: controller.signal,
        } as any);

        clearTimeout(timeout);

        if (!res.ok) {
          const text = await res.text();
          if (res.status === 404) {
            throw new GitLabNotFoundError(res.statusText, text);
          }
          if (res.status === 401) {
            throw new GitLabUnauthorizedError(res.statusText, text);
          }
          if (res.status === 403) {
            throw new GitLabForbiddenError(res.statusText, text);
          }
          if (res.status === 429) {
            throw new GitLabRateLimitError(res.statusText, text);
          }
          throw new GitLabApiError(res.status, res.statusText, text);
        }

        if (res.status === 204) {
          return undefined as T;
        }

        if (responseType === 'text') {
          return (await res.text()) as unknown as T;
        }

        return (await res.json()) as T;
      } catch (error) {
        clearTimeout(timeout);
        const remaining = retry - attempt;
        const isRetryable =
          error instanceof GitLabRateLimitError ||
          (error instanceof GitLabApiError && [500, 502, 503, 504].includes(error.status)) ||
          (error instanceof Error && error.name === 'AbortError') ||
          (error instanceof Error && error.name === 'TypeError');

        logger.warn('gitlab.request.error', {
          url,
          attempt,
          remaining,
          isRetryable,
          error: error instanceof Error ? { name: error.name, message: error.message } : error,
        });

        if (remaining <= 0 || !isRetryable) {
          throw error;
        }

        // Exponential backoff with jitter
        const delay = Math.min(1000 * Math.pow(2, attempt) + Math.floor(Math.random() * 500), 10000);
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }

    throw new Error('Unhandled request retry logic');
  }

  // ==========================================
  // MERGE REQUESTS
  // ==========================================

  async getMergeRequest(details: GitLabMergeRequestDetails): Promise<GitLabMergeRequest> {
    const projectId = this.encodePath(details.projectPath);
    return this.request<GitLabMergeRequest>(`/projects/${projectId}/merge_requests/${details.iid}`);
  }

  async createMergeRequest(input: CreateMergeRequestInput): Promise<GitLabMergeRequest> {
    this.checkReadOnly('createMergeRequest');
    const projectId = this.encodePath(input.projectPath);

    const body: Record<string, unknown> = {
      source_branch: input.sourceBranch,
      target_branch: input.targetBranch,
      title: input.draft && !input.title.startsWith('Draft: ') ? `Draft: ${input.title}` : input.title,
      description: input.description,
      assignee_ids: input.assigneeIds,
      reviewer_ids: input.reviewerIds,
      labels: input.labels ? input.labels.join(',') : undefined,
      remove_source_branch: input.removeSourceBranch,
      squash: input.squash,
      milestone_id: input.milestoneId,
    };

    return this.request<GitLabMergeRequest>(`/projects/${projectId}/merge_requests`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  async updateMergeRequest(input: UpdateMergeRequestInput): Promise<GitLabMergeRequest> {
    this.checkReadOnly('updateMergeRequest');
    const projectId = this.encodePath(input.projectPath);

    const body: Record<string, unknown> = {};
    if (input.title !== undefined) body.title = input.title;
    if (input.description !== undefined) body.description = input.description;
    if (input.targetBranch !== undefined) body.target_branch = input.targetBranch;
    if (input.assigneeIds !== undefined) body.assignee_ids = input.assigneeIds;
    if (input.reviewerIds !== undefined) body.reviewer_ids = input.reviewerIds;
    if (input.labels !== undefined) body.labels = input.labels.join(',');
    if (input.addLabels !== undefined) body.add_labels = input.addLabels.join(',');
    if (input.removeLabels !== undefined) body.remove_labels = input.removeLabels.join(',');
    if (input.stateEvent !== undefined) body.state_event = input.stateEvent;
    if (input.removeSourceBranch !== undefined) body.remove_source_branch = input.removeSourceBranch;
    if (input.squash !== undefined) body.squash = input.squash;

    return this.request<GitLabMergeRequest>(`/projects/${projectId}/merge_requests/${input.mergeRequestIid}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    });
  }

  async mergeMergeRequest(input: MergeMergeRequestInput): Promise<GitLabMergeRequest> {
    this.checkReadOnly('mergeMergeRequest');
    const projectId = this.encodePath(input.projectPath);

    const body: Record<string, unknown> = {};
    if (input.mergeCommitMessage) body.merge_commit_message = input.mergeCommitMessage;
    if (input.squashCommitMessage) body.squash_commit_message = input.squashCommitMessage;
    if (input.squash !== undefined) body.squash = input.squash;
    if (input.shouldRemoveSourceBranch !== undefined) body.should_remove_source_branch = input.shouldRemoveSourceBranch;
    if (input.mergeWhenPipelineSucceeds !== undefined) body.merge_when_pipeline_succeeds = input.mergeWhenPipelineSucceeds;
    if (input.sha) body.sha = input.sha;

    return this.request<GitLabMergeRequest>(`/projects/${projectId}/merge_requests/${input.mergeRequestIid}/merge`, {
      method: 'PUT',
      body: JSON.stringify(body),
    });
  }

  async getMergeRequestDiffs(details: GitLabMergeRequestDetails): Promise<GitLabDiffFile[]> {
    const projectId = this.encodePath(details.projectPath);
    const res = await this.request<any>(`/projects/${projectId}/merge_requests/${details.iid}/changes`);
    return (res?.changes as GitLabDiffFile[]) || [];
  }

  async getDiffVersions(details: GitLabMergeRequestDetails): Promise<GitLabDiffVersion[]> {
    const projectId = this.encodePath(details.projectPath);
    return this.request<GitLabDiffVersion[]>(`/projects/${projectId}/merge_requests/${details.iid}/versions`);
  }

  async getLatestDiffVersion(details: GitLabMergeRequestDetails): Promise<GitLabDiffVersion> {
    const versions = await this.getDiffVersions(details);
    if (!versions || versions.length === 0) {
      throw new Error('No diff versions available for merge request');
    }
    return versions[0];
  }

  async getNotes(details: GitLabMergeRequestDetails): Promise<GitLabNote[]> {
    const projectId = this.encodePath(details.projectPath);
    return this.request<GitLabNote[]>(`/projects/${projectId}/merge_requests/${details.iid}/notes`, {
      params: { per_page: 100 },
    });
  }

  async createNote(details: GitLabMergeRequestDetails, body: string): Promise<GitLabNote> {
    this.checkReadOnly('createNote');
    const projectId = this.encodePath(details.projectPath);
    return this.request<GitLabNote>(`/projects/${projectId}/merge_requests/${details.iid}/notes`, {
      method: 'POST',
      body: JSON.stringify({ body }),
    });
  }

  async createDraftNote(details: GitLabMergeRequestDetails, input: CreateDraftNoteInput): Promise<void> {
    this.checkReadOnly('createDraftNote');
    const projectId = this.encodePath(details.projectPath);
    const version = await this.getLatestDiffVersion(details);

    const payload: Record<string, unknown> = {
      note: input.note,
    };

    if (input.position && (input.position.new_path || input.position.old_path)) {
      payload.position = {
        position_type: 'text',
        base_sha: version.base_commit_sha,
        start_sha: version.start_commit_sha,
        head_sha: version.head_commit_sha,
        new_path: input.position.new_path,
        old_path: input.position.old_path,
        new_line: input.position.new_line,
        old_line: input.position.old_line,
      };
    }

    await this.request(`/projects/${projectId}/merge_requests/${details.iid}/draft_notes`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async createDiscussion(
    details: GitLabMergeRequestDetails,
    body: string,
    position?: CreateDraftNoteInput['position']
  ): Promise<any> {
    this.checkReadOnly('createDiscussion');
    const projectId = this.encodePath(details.projectPath);

    const payload: Record<string, unknown> = { body };
    if (position && (position.new_path || position.old_path)) {
      const version = await this.getLatestDiffVersion(details);
      payload.position = {
        position_type: 'text',
        base_sha: version.base_commit_sha,
        start_sha: version.start_commit_sha,
        head_sha: version.head_commit_sha,
        new_path: position.new_path,
        old_path: position.old_path,
        new_line: position.new_line,
        old_line: position.old_line,
      };
    }

    return this.request(`/projects/${projectId}/merge_requests/${details.iid}/discussions`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  // ==========================================
  // TASKS AND ISSUES
  // ==========================================

  async getIssue(projectPath: string, issueIid: number): Promise<GitLabIssue> {
    const projectId = this.encodePath(projectPath);
    return this.request<GitLabIssue>(`/projects/${projectId}/issues/${issueIid}`);
  }

  async createIssue(input: CreateTaskInput): Promise<GitLabIssue> {
    this.checkReadOnly('createIssue');
    const projectId = this.encodePath(input.projectPath);

    const body: Record<string, unknown> = {
      title: input.title,
      description: input.description,
      issue_type: input.issueType ?? 'task',
      confidential: input.confidential,
      assignee_ids: input.assigneeIds,
      milestone_id: input.milestoneId,
      labels: input.labels ? input.labels.join(',') : undefined,
      due_date: input.dueDate,
      weight: input.weight,
    };

    return this.request<GitLabIssue>(`/projects/${projectId}/issues`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  async updateIssue(input: UpdateTaskInput): Promise<GitLabIssue> {
    this.checkReadOnly('updateIssue');
    const projectId = this.encodePath(input.projectPath);

    const body: Record<string, unknown> = {};
    if (input.title !== undefined) body.title = input.title;
    if (input.description !== undefined) body.description = input.description;
    if (input.stateEvent !== undefined) body.state_event = input.stateEvent;
    if (input.labels !== undefined) body.labels = input.labels.join(',');
    if (input.addLabels !== undefined) body.add_labels = input.addLabels.join(',');
    if (input.removeLabels !== undefined) body.remove_labels = input.removeLabels.join(',');
    if (input.assigneeIds !== undefined) body.assignee_ids = input.assigneeIds;
    if (input.milestoneId !== undefined) body.milestone_id = input.milestoneId;
    if (input.dueDate !== undefined) body.due_date = input.dueDate;
    if (input.weight !== undefined) body.weight = input.weight;
    if (input.confidential !== undefined) body.confidential = input.confidential;

    return this.request<GitLabIssue>(`/projects/${projectId}/issues/${input.issueIid}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    });
  }

  async listIssues(
    projectPath: string,
    filters: {
      state?: 'opened' | 'closed' | 'all';
      labels?: string;
      issueType?: string;
      search?: string;
      perPage?: number;
      page?: number;
    } = {}
  ): Promise<GitLabIssue[]> {
    const projectId = this.encodePath(projectPath);
    return this.request<GitLabIssue[]>(`/projects/${projectId}/issues`, {
      params: {
        state: filters.state ?? 'opened',
        labels: filters.labels,
        issue_type: filters.issueType,
        search: filters.search,
        per_page: filters.perPage ?? 30,
        page: filters.page ?? 1,
      },
    });
  }

  // ==========================================
  // TIME TRACKING
  // ==========================================

  async addSpentTime(
    projectPath: string,
    targetType: 'issue' | 'merge_request',
    targetIid: number,
    duration: string,
    summary?: string
  ): Promise<GitLabTimeStats> {
    this.checkReadOnly('addSpentTime');
    const projectId = this.encodePath(projectPath);
    const endpoint = targetType === 'issue' ? 'issues' : 'merge_requests';

    const body: Record<string, unknown> = {
      duration,
      summary,
    };

    return this.request<GitLabTimeStats>(`/projects/${projectId}/${endpoint}/${targetIid}/add_spent_time`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  async setTimeEstimate(
    projectPath: string,
    targetType: 'issue' | 'merge_request',
    targetIid: number,
    duration: string
  ): Promise<GitLabTimeStats> {
    this.checkReadOnly('setTimeEstimate');
    const projectId = this.encodePath(projectPath);
    const endpoint = targetType === 'issue' ? 'issues' : 'merge_requests';

    return this.request<GitLabTimeStats>(`/projects/${projectId}/${endpoint}/${targetIid}/time_estimate`, {
      method: 'POST',
      body: JSON.stringify({ duration }),
    });
  }

  async resetSpentTime(
    projectPath: string,
    targetType: 'issue' | 'merge_request',
    targetIid: number
  ): Promise<GitLabTimeStats> {
    this.checkReadOnly('resetSpentTime');
    const projectId = this.encodePath(projectPath);
    const endpoint = targetType === 'issue' ? 'issues' : 'merge_requests';

    return this.request<GitLabTimeStats>(`/projects/${projectId}/${endpoint}/${targetIid}/reset_spent_time`, {
      method: 'POST',
    });
  }

  async resetTimeEstimate(
    projectPath: string,
    targetType: 'issue' | 'merge_request',
    targetIid: number
  ): Promise<GitLabTimeStats> {
    this.checkReadOnly('resetTimeEstimate');
    const projectId = this.encodePath(projectPath);
    const endpoint = targetType === 'issue' ? 'issues' : 'merge_requests';

    return this.request<GitLabTimeStats>(`/projects/${projectId}/${endpoint}/${targetIid}/reset_time_estimate`, {
      method: 'POST',
    });
  }

  async getTimeStats(
    projectPath: string,
    targetType: 'issue' | 'merge_request',
    targetIid: number
  ): Promise<GitLabTimeStats> {
    const projectId = this.encodePath(projectPath);
    const endpoint = targetType === 'issue' ? 'issues' : 'merge_requests';

    return this.request<GitLabTimeStats>(`/projects/${projectId}/${endpoint}/${targetIid}/time_stats`);
  }

  // ==========================================
  // CI/CD PIPELINES & JOBS
  // ==========================================

  async getPipeline(projectPath: string, pipelineId: number): Promise<GitLabPipeline> {
    const projectId = this.encodePath(projectPath);
    return this.request<GitLabPipeline>(`/projects/${projectId}/pipelines/${pipelineId}`);
  }

  async listPipelines(
    projectPath: string,
    filters: {
      status?: string;
      ref?: string;
      sha?: string;
      username?: string;
      perPage?: number;
      page?: number;
    } = {}
  ): Promise<GitLabPipeline[]> {
    const projectId = this.encodePath(projectPath);
    return this.request<GitLabPipeline[]>(`/projects/${projectId}/pipelines`, {
      params: {
        status: filters.status,
        ref: filters.ref,
        sha: filters.sha,
        username: filters.username,
        per_page: filters.perPage ?? 20,
        page: filters.page ?? 1,
      },
    });
  }

  async createPipeline(input: CreatePipelineInput): Promise<GitLabPipeline> {
    this.checkReadOnly('createPipeline');
    const projectId = this.encodePath(input.projectPath);

    const body: Record<string, unknown> = {
      ref: input.ref,
      variables: input.variables,
    };

    return this.request<GitLabPipeline>(`/projects/${projectId}/pipeline`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  async retryPipeline(projectPath: string, pipelineId: number): Promise<GitLabPipeline> {
    this.checkReadOnly('retryPipeline');
    const projectId = this.encodePath(projectPath);
    return this.request<GitLabPipeline>(`/projects/${projectId}/pipelines/${pipelineId}/retry`, {
      method: 'POST',
    });
  }

  async cancelPipeline(projectPath: string, pipelineId: number): Promise<GitLabPipeline> {
    this.checkReadOnly('cancelPipeline');
    const projectId = this.encodePath(projectPath);
    return this.request<GitLabPipeline>(`/projects/${projectId}/pipelines/${pipelineId}/cancel`, {
      method: 'POST',
    });
  }

  async getPipelineJobs(
    projectPath: string,
    pipelineId: number,
    scope?: string
  ): Promise<GitLabJob[]> {
    const projectId = this.encodePath(projectPath);
    return this.request<GitLabJob[]>(`/projects/${projectId}/pipelines/${pipelineId}/jobs`, {
      params: { scope, per_page: 100 },
    });
  }

  async getJobTrace(projectPath: string, jobId: number): Promise<string> {
    const projectId = this.encodePath(projectPath);
    return this.request<string>(`/projects/${projectId}/jobs/${jobId}/trace`, {
      responseType: 'text',
    });
  }

  // ==========================================
  // SECURITY & VULNERABILITIES
  // ==========================================

  async getPipelineSecurityReportSummary(projectPath: string, pipelineId: number): Promise<any> {
    const projectId = this.encodePath(projectPath);
    return this.request<any>(`/projects/${projectId}/pipelines/${pipelineId}/security_report_summary`);
  }

  async getPipelineSecurityFindings(
    projectPath: string,
    pipelineId: number,
    reportType?: string
  ): Promise<GitLabVulnerabilityFinding[]> {
    const projectId = this.encodePath(projectPath);
    const res = await this.request<any>(`/projects/${projectId}/pipelines/${pipelineId}/security_findings`, {
      params: { report_type: reportType },
    });

    if (Array.isArray(res)) return res;
    if (res?.findings && Array.isArray(res.findings)) return res.findings;
    return [];
  }

  async listProjectVulnerabilities(
    projectPath: string,
    filters: {
      severity?: string;
      reportType?: string;
      state?: string;
      perPage?: number;
      page?: number;
    } = {}
  ): Promise<GitLabVulnerability[]> {
    const projectId = this.encodePath(projectPath);
    return this.request<GitLabVulnerability[]>(`/projects/${projectId}/vulnerabilities`, {
      params: {
        severity: filters.severity,
        report_type: filters.reportType,
        state: filters.state,
        per_page: filters.perPage ?? 30,
        page: filters.page ?? 1,
      },
    });
  }

  async listProjectVulnerabilityFindings(
    projectPath: string,
    filters: {
      severity?: string;
      reportType?: string;
      perPage?: number;
      page?: number;
    } = {}
  ): Promise<GitLabVulnerabilityFinding[]> {
    const projectId = this.encodePath(projectPath);
    return this.request<GitLabVulnerabilityFinding[]>(`/projects/${projectId}/vulnerability_findings`, {
      params: {
        severity: filters.severity,
        report_type: filters.reportType,
        per_page: filters.perPage ?? 30,
        page: filters.page ?? 1,
      },
    });
  }

  async getVulnerabilityDetails(projectPath: string, vulnerabilityId: number): Promise<GitLabVulnerability> {
    const projectId = this.encodePath(projectPath);
    return this.request<GitLabVulnerability>(`/projects/${projectId}/vulnerabilities/${vulnerabilityId}`);
  }

  // ==========================================
  // CONTAINER REGISTRY
  // ==========================================

  async listContainerRepositories(
    projectPath: string,
    tagsCount: boolean = true
  ): Promise<GitLabContainerRepository[]> {
    const projectId = this.encodePath(projectPath);
    return this.request<GitLabContainerRepository[]>(`/projects/${projectId}/registry/repositories`, {
      params: { tags_count: tagsCount },
    });
  }

  async listContainerRepositoryTags(
    projectPath: string,
    repositoryId: number
  ): Promise<GitLabContainerTag[]> {
    const projectId = this.encodePath(projectPath);
    return this.request<GitLabContainerTag[]>(
      `/projects/${projectId}/registry/repositories/${repositoryId}/tags`,
      { params: { per_page: 100 } }
    );
  }

  async getContainerRepositoryTag(
    projectPath: string,
    repositoryId: number,
    tagName: string
  ): Promise<GitLabContainerTag> {
    const projectId = this.encodePath(projectPath);
    return this.request<GitLabContainerTag>(
      `/projects/${projectId}/registry/repositories/${repositoryId}/tags/${encodeURIComponent(tagName)}`
    );
  }

  async deleteContainerRepositoryTag(
    projectPath: string,
    repositoryId: number,
    tagName: string
  ): Promise<void> {
    this.checkReadOnly('deleteContainerRepositoryTag');
    const projectId = this.encodePath(projectPath);
    await this.request(
      `/projects/${projectId}/registry/repositories/${repositoryId}/tags/${encodeURIComponent(tagName)}`,
      { method: 'DELETE' }
    );
  }

  async getContainerRegistryInfo(
    projectPath: string
  ): Promise<{
    registryHost: string;
    imagePath: string;
    dockerLoginCommand: string;
    dockerPushExample: string;
  }> {
    const project = await this.getProject(projectPath);
    const gitlabHost = new URL(this.config.gitlabBaseUrl).hostname;
    const registryHost = gitlabHost === 'gitlab.com' ? 'registry.gitlab.com' : `registry.${gitlabHost}`;
    const imagePath = `${registryHost}/${project.path_with_namespace.toLowerCase()}`;

    return {
      registryHost,
      imagePath,
      dockerLoginCommand: `docker login ${registryHost} -u <username> -p <token>`,
      dockerPushExample: `docker build -t ${imagePath}:latest . && docker push ${imagePath}:latest`,
    };
  }

  // ==========================================
  // REPOSITORY & PROJECTS
  // ==========================================

  async getProject(projectPath: string): Promise<GitLabProject> {
    const projectId = this.encodePath(projectPath);
    return this.request<GitLabProject>(`/projects/${projectId}`);
  }

  async getFile(projectPath: string, filePath: string, ref: string = 'main'): Promise<GitLabFileContent> {
    const projectId = this.encodePath(projectPath);
    const encodedFilePath = encodeURIComponent(filePath);
    return this.request<GitLabFileContent>(`/projects/${projectId}/repository/files/${encodedFilePath}`, {
      params: { ref },
    });
  }

  async createCommit(input: CreateCommitInput): Promise<any> {
    this.checkReadOnly('createCommit');
    const projectId = this.encodePath(input.projectPath);

    const body: Record<string, unknown> = {
      branch: input.branch,
      commit_message: input.commitMessage,
      actions: input.actions,
      start_branch: input.startBranch,
      author_email: input.authorEmail,
      author_name: input.authorName,
    };

    return this.request(`/projects/${projectId}/repository/commits`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  async createBranch(input: CreateBranchInput): Promise<GitLabBranch> {
    this.checkReadOnly('createBranch');
    const projectId = this.encodePath(input.projectPath);

    return this.request<GitLabBranch>(`/projects/${projectId}/repository/branches`, {
      method: 'POST',
      params: {
        branch: input.branch,
        ref: input.ref,
      },
    });
  }

  async getBranch(projectPath: string, branch: string): Promise<GitLabBranch> {
    const projectId = this.encodePath(projectPath);
    return this.request<GitLabBranch>(
      `/projects/${projectId}/repository/branches/${encodeURIComponent(branch)}`
    );
  }

  private buildProjectPayload(
    input: Partial<CreateProjectInput>
  ): Record<string, unknown> {
    const payload: Record<string, unknown> = {};
    if (input.name !== undefined) payload.name = input.name;
    if (input.path !== undefined) payload.path = input.path;
    if (input.namespaceId !== undefined) payload.namespace_id = input.namespaceId;
    if (input.description !== undefined) payload.description = input.description;
    if (input.visibility !== undefined) payload.visibility = input.visibility;
    if (input.defaultBranch !== undefined) payload.default_branch = input.defaultBranch;
    if (input.initializeWithReadme !== undefined) {
      payload.initialize_with_readme = input.initializeWithReadme;
    }
    if (input.mergeMethod !== undefined) payload.merge_method = input.mergeMethod;
    if (input.squashOption !== undefined) payload.squash_option = input.squashOption;
    if (input.removeSourceBranchAfterMerge !== undefined) {
      payload.remove_source_branch_after_merge = input.removeSourceBranchAfterMerge;
    }
    if (input.onlyAllowMergeIfPipelineSucceeds !== undefined) {
      payload.only_allow_merge_if_pipeline_succeeds = input.onlyAllowMergeIfPipelineSucceeds;
    }
    if (input.onlyAllowMergeIfAllDiscussionsAreResolved !== undefined) {
      payload.only_allow_merge_if_all_discussions_are_resolved =
        input.onlyAllowMergeIfAllDiscussionsAreResolved;
    }
    if (input.topics !== undefined) payload.topics = input.topics;
    return payload;
  }

  async createProject(input: CreateProjectInput): Promise<GitLabProject> {
    this.checkReadOnly('createProject');
    const body = this.buildProjectPayload(input);
    return this.request<GitLabProject>('/projects', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  async updateProject(input: UpdateProjectInput): Promise<GitLabProject> {
    this.checkReadOnly('updateProject');
    const projectId = this.encodePath(input.projectPath);
    const body = this.buildProjectPayload(input);
    return this.request<GitLabProject>(`/projects/${projectId}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    });
  }

  async listProtectedBranches(projectPath: string): Promise<GitLabProtectedBranch[]> {
    const projectId = this.encodePath(projectPath);
    return this.request<GitLabProtectedBranch[]>(`/projects/${projectId}/protected_branches`);
  }

  async protectBranch(input: ProtectBranchInput): Promise<GitLabProtectedBranch> {
    this.checkReadOnly('protectBranch');
    const projectId = this.encodePath(input.projectPath);
    const body: Record<string, unknown> = { name: input.name };
    if (input.pushAccessLevel !== undefined) body.push_access_level = input.pushAccessLevel;
    if (input.mergeAccessLevel !== undefined) body.merge_access_level = input.mergeAccessLevel;
    if (input.unprotectAccessLevel !== undefined) {
      body.unprotect_access_level = input.unprotectAccessLevel;
    }
    if (input.allowForcePush !== undefined) body.allow_force_push = input.allowForcePush;
    if (input.codeOwnerApprovalRequired !== undefined) {
      body.code_owner_approval_required = input.codeOwnerApprovalRequired;
    }

    return this.request<GitLabProtectedBranch>(`/projects/${projectId}/protected_branches`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  async unprotectBranch(projectPath: string, branch: string): Promise<void> {
    this.checkReadOnly('unprotectBranch');
    const projectId = this.encodePath(projectPath);
    await this.request(
      `/projects/${projectId}/protected_branches/${encodeURIComponent(branch)}`,
      { method: 'DELETE' }
    );
  }

  private buildApprovalRulePayload(
    input: Omit<CreateApprovalRuleInput, 'projectPath'>
  ): Record<string, unknown> {
    const body: Record<string, unknown> = {
      name: input.name,
      approvals_required: input.approvalsRequired,
    };
    if (input.userIds !== undefined) body.user_ids = input.userIds;
    if (input.groupIds !== undefined) body.group_ids = input.groupIds;
    if (input.protectedBranchIds !== undefined) {
      body.protected_branch_ids = input.protectedBranchIds;
    }
    if (input.appliesToAllProtectedBranches !== undefined) {
      body.applies_to_all_protected_branches = input.appliesToAllProtectedBranches;
    }
    return body;
  }

  async listApprovalRules(projectPath: string): Promise<GitLabApprovalRule[]> {
    const projectId = this.encodePath(projectPath);
    return this.request<GitLabApprovalRule[]>(`/projects/${projectId}/approval_rules`);
  }

  async createApprovalRule(input: CreateApprovalRuleInput): Promise<GitLabApprovalRule> {
    this.checkReadOnly('createApprovalRule');
    const projectId = this.encodePath(input.projectPath);
    const body = this.buildApprovalRulePayload(input);
    return this.request<GitLabApprovalRule>(`/projects/${projectId}/approval_rules`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  async updateApprovalRule(input: UpdateApprovalRuleInput): Promise<GitLabApprovalRule> {
    this.checkReadOnly('updateApprovalRule');
    const projectId = this.encodePath(input.projectPath);
    const body = this.buildApprovalRulePayload(input);
    return this.request<GitLabApprovalRule>(
      `/projects/${projectId}/approval_rules/${input.approvalRuleId}`,
      {
        method: 'PUT',
        body: JSON.stringify(body),
      }
    );
  }

  async deleteApprovalRule(projectPath: string, approvalRuleId: number): Promise<void> {
    this.checkReadOnly('deleteApprovalRule');
    const projectId = this.encodePath(projectPath);
    await this.request(`/projects/${projectId}/approval_rules/${approvalRuleId}`, {
      method: 'DELETE',
    });
  }

  async listProjectMembers(
    projectPath: string,
    options: { query?: string; includeInherited?: boolean } = {}
  ): Promise<GitLabProjectMember[]> {
    const projectId = this.encodePath(projectPath);
    const includeInherited = options.includeInherited ?? true;
    const path = includeInherited
      ? `/projects/${projectId}/members/all`
      : `/projects/${projectId}/members`;
    return this.request<GitLabProjectMember[]>(path, {
      params: options.query ? { query: options.query } : undefined,
    });
  }

  async addProjectMember(input: AddProjectMemberInput): Promise<GitLabProjectMember> {
    this.checkReadOnly('addProjectMember');
    const projectId = this.encodePath(input.projectPath);
    const body: Record<string, unknown> = {
      user_id: input.userId,
      access_level: input.accessLevel,
    };
    if (input.expiresAt !== undefined) body.expires_at = input.expiresAt;

    return this.request<GitLabProjectMember>(`/projects/${projectId}/members`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }
}
