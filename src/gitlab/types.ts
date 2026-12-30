/**
 * GitLab API Type Definitions
 * Enterprise-grade typings for GitLab REST API v4 entities
 */

export interface GitLabMergeRequestDetails {
  projectPath: string;
  iid: number;
}

export interface GitLabUser {
  id: number;
  name: string;
  username: string;
  state?: string;
  avatar_url?: string;
  web_url?: string;
}

export interface GitLabDiffFile {
  old_path: string;
  new_path: string;
  a_mode?: string;
  b_mode?: string;
  new_file: boolean;
  renamed_file: boolean;
  deleted_file: boolean;
  diff: string;
}

export interface GitLabDiffVersion {
  id: number;
  head_commit_sha: string;
  base_commit_sha: string;
  start_commit_sha: string;
  created_at: string;
  merge_request_id?: number;
  state: string;
  real_size?: string;
}

export interface GitLabNote {
  id: number;
  body: string;
  attachment?: unknown;
  author: GitLabUser;
  created_at: string;
  updated_at?: string;
  system: boolean;
  noteable_id: number;
  noteable_type: string;
  resolvable?: boolean;
  resolved?: boolean;
}

export interface GitLabMergeRequest {
  id: number;
  iid: number;
  project_id: number;
  title: string;
  description: string;
  state: 'opened' | 'closed' | 'locked' | 'merged';
  created_at: string;
  updated_at: string;
  merged_by?: GitLabUser;
  merged_at?: string;
  closed_by?: GitLabUser;
  closed_at?: string;
  target_branch: string;
  source_branch: string;
  user_notes_count: number;
  upvotes: number;
  downvotes: number;
  author: GitLabUser;
  assignees?: GitLabUser[];
  reviewers?: GitLabUser[];
  source_project_id: number;
  target_project_id: number;
  labels: string[];
  draft: boolean;
  work_in_progress: boolean;
  milestone?: {
    id: number;
    iid: number;
    title: string;
  };
  merge_when_pipeline_succeeds: boolean;
  merge_status: string;
  detailed_merge_status?: string;
  sha: string;
  merge_commit_sha?: string;
  squash_commit_sha?: string;
  discussion_locked?: boolean;
  should_remove_source_branch?: boolean;
  force_remove_source_branch?: boolean;
  web_url: string;
  time_stats?: GitLabTimeStats;
  squash: boolean;
  has_conflicts: boolean;
  blocking_discussions_resolved: boolean;
  changes_count?: string;
}

export interface CreateMergeRequestInput {
  projectPath: string;
  sourceBranch: string;
  targetBranch: string;
  title: string;
  description?: string;
  assigneeIds?: number[];
  reviewerIds?: number[];
  labels?: string[];
  draft?: boolean;
  removeSourceBranch?: boolean;
  squash?: boolean;
  milestoneId?: number;
}

export interface UpdateMergeRequestInput {
  projectPath: string;
  mergeRequestIid: number;
  title?: string;
  description?: string;
  targetBranch?: string;
  assigneeIds?: number[];
  reviewerIds?: number[];
  labels?: string[];
  addLabels?: string[];
  removeLabels?: string[];
  stateEvent?: 'close' | 'reopen';
  draft?: boolean;
  removeSourceBranch?: boolean;
  squash?: boolean;
}

export interface MergeMergeRequestInput {
  projectPath: string;
  mergeRequestIid: number;
  mergeCommitMessage?: string;
  squashCommitMessage?: string;
  squash?: boolean;
  shouldRemoveSourceBranch?: boolean;
  mergeWhenPipelineSucceeds?: boolean;
  sha?: string;
}

export interface CreateDraftNoteInput {
  note: string;
  position?: {
    new_path?: string;
    old_path?: string;
    new_line?: number;
    old_line?: number;
  };
}

export interface GitLabTimeStats {
  time_estimate: number;
  total_time_spent: number;
  human_time_estimate: string | null;
  human_total_time_spent: string | null;
}

export interface GitLabIssue {
  id: number;
  iid: number;
  project_id: number;
  title: string;
  description: string;
  state: 'opened' | 'closed';
  created_at: string;
  updated_at: string;
  closed_at?: string;
  closed_by?: GitLabUser;
  labels: string[];
  milestone?: {
    id: number;
    iid: number;
    title: string;
  };
  assignees?: GitLabUser[];
  author: GitLabUser;
  type: string;
  issue_type?: 'issue' | 'incident' | 'test_case' | 'task';
  user_notes_count: number;
  upvotes: number;
  downvotes: number;
  due_date?: string;
  confidential: boolean;
  weight?: number;
  web_url: string;
  time_stats: GitLabTimeStats;
  task_completion_status?: {
    count: number;
    completed_count: number;
  };
  has_tasks?: boolean;
}

export interface CreateTaskInput {
  projectPath: string;
  title: string;
  description?: string;
  issueType?: 'task' | 'issue' | 'incident';
  confidential?: boolean;
  assigneeIds?: number[];
  milestoneId?: number;
  labels?: string[];
  dueDate?: string;
  weight?: number;
}

export interface UpdateTaskInput {
  projectPath: string;
  issueIid: number;
  title?: string;
  description?: string;
  stateEvent?: 'close' | 'reopen';
  labels?: string[];
  addLabels?: string[];
  removeLabels?: string[];
  assigneeIds?: number[];
  milestoneId?: number;
  dueDate?: string;
  weight?: number;
  confidential?: boolean;
}

export interface GitLabPipeline {
  id: number;
  iid: number;
  project_id: number;
  sha: string;
  ref: string;
  status: 'created' | 'waiting_for_resource' | 'preparing' | 'pending' | 'running' | 'success' | 'failed' | 'canceled' | 'skipped' | 'manual' | 'scheduled';
  source: string;
  created_at: string;
  updated_at: string;
  web_url: string;
  before_sha?: string;
  tag?: boolean;
  yaml_errors?: string;
  user?: GitLabUser;
  started_at?: string;
  finished_at?: string;
  duration?: number;
  queued_duration?: number;
  coverage?: string;
}

export interface GitLabJob {
  id: number;
  status: string;
  stage: string;
  name: string;
  ref: string;
  tag: boolean;
  coverage?: string;
  allow_failure: boolean;
  created_at: string;
  started_at?: string;
  finished_at?: string;
  duration?: number;
  queued_duration?: number;
  user?: GitLabUser;
  commit?: {
    id: string;
    short_id: string;
    title: string;
  };
  pipeline?: {
    id: number;
    project_id: number;
    ref: string;
    sha: string;
    status: string;
  };
  web_url: string;
  failure_reason?: string;
}

export interface CreatePipelineInput {
  projectPath: string;
  ref: string;
  variables?: Array<{
    key: string;
    value: string;
    variable_type?: 'env_var' | 'file';
  }>;
}

export interface GitLabSecurityFindingScanner {
  id: string;
  name: string;
  vendor?: string;
}

export interface GitLabSecurityFindingLocation {
  file?: string;
  start_line?: number;
  end_line?: number;
  class?: string;
  method?: string;
  image?: string;
  operating_system?: string;
  package_name?: string;
  package_version?: string;
  dependency?: {
    package?: {
      name?: string;
    };
    version?: string;
  };
  crash_address?: string;
  crash_type?: string;
}

export interface GitLabSecurityFindingIdentifier {
  name: string;
  type: string;
  value: string;
  url?: string;
}

export interface GitLabVulnerabilityFinding {
  id: number;
  uuid: string;
  name: string;
  description?: string;
  severity: 'info' | 'unknown' | 'low' | 'medium' | 'high' | 'critical';
  confidence: 'ignore' | 'unknown' | 'experimental' | 'low' | 'medium' | 'high' | 'confirmed';
  report_type: 'sast' | 'dast' | 'dependency_scanning' | 'container_scanning' | 'cluster_image_scanning' | 'secret_detection' | 'coverage_fuzzing' | 'api_fuzzing';
  state?: string;
  scanner?: GitLabSecurityFindingScanner;
  location?: GitLabSecurityFindingLocation;
  identifiers?: GitLabSecurityFindingIdentifier[];
  solution?: string;
}

export interface GitLabVulnerability {
  id: number;
  title: string;
  description?: string;
  state: 'detected' | 'confirmed' | 'dismissed' | 'resolved';
  severity: 'info' | 'unknown' | 'low' | 'medium' | 'high' | 'critical';
  confidence: 'ignore' | 'unknown' | 'experimental' | 'low' | 'medium' | 'high' | 'confirmed';
  report_type: string;
  created_at: string;
  updated_at: string;
  resolved_at?: string;
  resolved_by?: GitLabUser;
  dismissed_at?: string;
  dismissed_by?: GitLabUser;
  project?: {
    id: number;
    name: string;
    full_path: string;
  };
  finding?: GitLabVulnerabilityFinding;
  issue_links?: Array<{
    id: number;
    issue_iid: number;
    issue_url: string;
  }>;
  web_url?: string;
}

export interface GitLabContainerRepository {
  id: number;
  name: string;
  path: string;
  project_id: number;
  location: string;
  created_at: string;
  cleanup_policy_started_at?: string;
  tags_count?: number;
  tags?: GitLabContainerTag[];
}

export interface GitLabContainerTag {
  name: string;
  path: string;
  location: string;
  revision?: string;
  short_revision?: string;
  digest?: string;
  created_at?: string;
  total_size?: number;
}

export interface GitLabProject {
  id: number;
  description?: string;
  name: string;
  name_with_namespace: string;
  path: string;
  path_with_namespace: string;
  created_at: string;
  default_branch: string;
  tag_list: string[];
  topics: string[];
  ssh_url_to_repo: string;
  http_url_to_repo: string;
  web_url: string;
  readme_url?: string;
  visibility: 'private' | 'internal' | 'public';
  open_issues_count?: number;
  star_count?: number;
  forks_count?: number;
  archived: boolean;
  container_registry_image_prefix?: string;
  container_registry_enabled?: boolean;
}

export interface GitLabFileContent {
  file_name: string;
  file_path: string;
  size: number;
  encoding: 'base64' | 'text';
  content_sha256?: string;
  ref: string;
  blob_id: string;
  commit_id: string;
  last_commit_id?: string;
  content: string;
}

export interface GitLabCommitAction {
  action: 'create' | 'delete' | 'move' | 'update' | 'chmod';
  file_path: string;
  previous_path?: string;
  content?: string;
  encoding?: 'text' | 'base64';
  last_commit_id?: string;
  execute_filemode?: boolean;
}

export interface CreateCommitInput {
  projectPath: string;
  branch: string;
  commitMessage: string;
  actions: GitLabCommitAction[];
  startBranch?: string;
  authorEmail?: string;
  authorName?: string;
}

export interface GitLabBranch {
  name: string;
  merged: boolean;
  protected: boolean;
  default: boolean;
  web_url: string;
  commit: {
    id: string;
    short_id: string;
    title: string;
    created_at: string;
    message: string;
    author_name?: string;
    author_email?: string;
  };
}

export interface CreateBranchInput {
  projectPath: string;
  branch: string;
  ref: string;
}

export type ProjectVisibility = 'private' | 'internal' | 'public';
export type ProjectMergeMethod = 'merge' | 'rebase_merge' | 'ff';
export type ProjectSquashOption = 'never' | 'always' | 'default_on' | 'default_off';

export interface CreateProjectInput {
  name: string;
  path?: string;
  namespaceId?: number;
  description?: string;
  visibility?: ProjectVisibility;
  defaultBranch?: string;
  initializeWithReadme?: boolean;
  mergeMethod?: ProjectMergeMethod;
  squashOption?: ProjectSquashOption;
  removeSourceBranchAfterMerge?: boolean;
  onlyAllowMergeIfPipelineSucceeds?: boolean;
  onlyAllowMergeIfAllDiscussionsAreResolved?: boolean;
  topics?: string[];
}

export interface UpdateProjectInput {
  projectPath: string;
  name?: string;
  description?: string;
  defaultBranch?: string;
  visibility?: ProjectVisibility;
  mergeMethod?: ProjectMergeMethod;
  squashOption?: ProjectSquashOption;
  removeSourceBranchAfterMerge?: boolean;
  onlyAllowMergeIfPipelineSucceeds?: boolean;
  onlyAllowMergeIfAllDiscussionsAreResolved?: boolean;
  topics?: string[];
}

export interface GitLabAccessLevelEntry {
  access_level: number;
  access_level_description: string;
  user_id?: number | null;
  group_id?: number | null;
}

export interface GitLabProtectedBranch {
  id: number;
  name: string;
  push_access_levels: GitLabAccessLevelEntry[];
  merge_access_levels: GitLabAccessLevelEntry[];
  unprotect_access_levels?: GitLabAccessLevelEntry[];
  allow_force_push: boolean;
  code_owner_approval_required?: boolean;
}

export interface ProtectBranchInput {
  projectPath: string;
  name: string;
  pushAccessLevel?: number;
  mergeAccessLevel?: number;
  unprotectAccessLevel?: number;
  allowForcePush?: boolean;
  codeOwnerApprovalRequired?: boolean;
}

export interface GitLabApprovalRule {
  id: number;
  name: string;
  rule_type: string;
  approvals_required: number;
  users: GitLabUser[];
  groups: Array<{ id: number; name: string; full_path: string }>;
  protected_branches: Array<{ id: number; name: string }>;
  applies_to_all_protected_branches?: boolean;
}

export interface CreateApprovalRuleInput {
  projectPath: string;
  name: string;
  approvalsRequired: number;
  userIds?: number[];
  groupIds?: number[];
  protectedBranchIds?: number[];
  appliesToAllProtectedBranches?: boolean;
}

export interface UpdateApprovalRuleInput {
  projectPath: string;
  approvalRuleId: number;
  name: string;
  approvalsRequired: number;
  userIds?: number[];
  groupIds?: number[];
  protectedBranchIds?: number[];
  appliesToAllProtectedBranches?: boolean;
}

export interface GitLabProjectMember extends GitLabUser {
  access_level: number;
  expires_at?: string | null;
}

export interface AddProjectMemberInput {
  projectPath: string;
  userId: number;
  accessLevel: number;
  expiresAt?: string;
}

