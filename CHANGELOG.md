# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [2.0.0] - 2026-10-16

### Added
- **Merge Request Tools:**
  - `gitlab-get-merge-request`: Fetch detailed merge request overview, approvals, branches, and review states.
  - `gitlab-create-merge-request`: Create merge requests with branch, title, description, assignees, reviewers, labels, and draft options.
  - `gitlab-update-merge-request`: Update title, description, target branch, state (close/reopen), labels, and assignees.
  - `gitlab-merge-merge-request`: Merge approved merge requests with squashing and branch deletion options.
  - `gitlab-create-mr-discussion`: Start instant discussion threads or line-anchored notes.
- **Task & Issue Tools:**
  - `gitlab-get-task`: Retrieve full details of an issue or work item task.
  - `gitlab-create-task`: Create work item tasks, issues, and incidents with weights and due dates.
  - `gitlab-update-task`: Update task properties, close/reopen, and manage labels.
  - `gitlab-list-tasks`: Query and filter issues/tasks by status, label, or search string.
- **Time Tracking Tools:**
  - `gitlab-add-time-entry`: Log spent time using GitLab duration strings (e.g. `"3h 30m"`).
  - `gitlab-set-time-estimate`: Set estimated time on tasks, issues, or merge requests.
  - `gitlab-get-time-stats`: Fetch comprehensive time tracking statistics.
- **CI/CD Pipeline Tools:**
  - `gitlab-get-pipeline-status`: Inspect pipeline execution status and summary of jobs.
  - `gitlab-list-pipelines`: Filter and list pipelines by ref, sha, and status.
  - `gitlab-trigger-pipeline`: Trigger a pipeline on a ref with custom CI variables.
  - `gitlab-retry-pipeline`: Retry failed jobs in a pipeline.
  - `gitlab-cancel-pipeline`: Cancel running pipelines.
  - `gitlab-get-pipeline-jobs`: List all jobs with stages, statuses, and failure reasons.
  - `gitlab-get-job-trace`: Fetch build logs and console trace for job debugging.
- **Security & DevSecOps Tools:**
  - `gitlab-get-security-findings`: Pipeline security reports (SAST, DAST, Secret Detection, Dependency Scanning).
  - `gitlab-get-vulnerabilities`: Project vulnerability report with severity and state filters.
  - `gitlab-get-vulnerability-details`: Deep-dive into vulnerability evidence, CVE/CWE identifiers, and remediation advice.
- **Container Registry Tools:**
  - `gitlab-get-container-repositories`: List container image repositories.
  - `gitlab-get-container-repository-tags`: List image tags with digest and size.
  - `gitlab-get-container-tag-details`: Inspect tag details.
  - `gitlab-delete-container-tag`: Delete container image tags.
  - `gitlab-get-container-registry-info`: Registry hostname, image path, and Docker/Podman push instructions.
- **Repository Operations:**
  - `gitlab-get-project`: Retrieve project metadata and statistics.
  - `gitlab-create-branch`: Create a new branch in a repository from a base branch or commit.
  - `gitlab-get-branch`: Retrieve branch details and commit metadata.
  - `gitlab-get-file`: Read file contents directly from repository at any ref.
  - `gitlab-commit-files`: Atomically commit multi-file changes to a branch.
- **Agent Skills:**
  - `skills/gitlab-feature-flow`: Complete development lifecycle orchestrator (default branch discovery, interactive branch naming, Conventional Commits, MR creation against base branch).
  - `skills/review-mr`: Staff+ / Principal Zero-Defect Code Review protocol for `/review-mr`.
  - `skills/gitlab-mr`: End-to-end MR lifecycle management.
  - `skills/gitlab-task-manager`: Work item and time tracking.
  - `skills/gitlab-ci-diagnostician`: CI/CD failure diagnostics and logs.
  - `skills/gitlab-security-audit`: DevSecOps and vulnerability remediation.
- **Core Architecture & Standards:**
  - Added `GITLAB_READ_ONLY` safety switch for audit and restricted environments.
  - Added automated exponential backoff with jitter on HTTP 429 and 5xx responses.
  - Added `.gitlab-ci.yml` pipeline with linting, testing, and building stages.
  - Added MIT License and `.env.example`.
  - Added Vitest test suite with 100% passing unit tests.

### Changed
- Renamed project from `gitlab-mcp` to `gitlab-enhanced`.
- Modernized build configuration and eliminated TypeScript generic recursion memory limits.
- Upgraded configuration parsing with strict Zod validation and descriptive error reporting.

### Deprecated
- Standalone `src/tools/postDraftComments.ts` consolidated into `src/tools/mergeRequests.ts`. Backward-compatibility re-exports maintained.

---

## [1.0.0] - 2026-03-30
- Initial release of basic GitLab merge request review and draft note posting tools.
