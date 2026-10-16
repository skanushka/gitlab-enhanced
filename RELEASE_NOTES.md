# Release Notes: GitLab Enhanced MCP Server v2.0.0

**Release Date:** October 2026  
**Status:** Production Grade  
**Package:** `gitlab-enhanced`  
**License:** MIT  

---

## Executive Summary

`gitlab-enhanced` (v2.0.0) transforms the Model Context Protocol (MCP) toolchain for GitLab from a merge request reviewer into an enterprise-grade, comprehensive GitLab orchestrator for AI agents and developer toolchains.

With v2.0.0, AI agents and engineers gain native, production-grade capabilities across seven major operational domains: **Merge Requests**, **Work Items & Tasks**, **Time Tracking & Estimates**, **CI/CD Pipelines & Jobs**, **DevSecOps & Vulnerabilities**, **Container Registry**, and **Direct Repository Operations**.

---

## Highlights & Major Capabilities

### 1. Merge Request Lifecycle Management
- **Full MR CRUD & Status:** Inspect merge requests (`gitlab-get-merge-request`), create merge requests with branch, title, description, assignees, reviewers, labels, and draft options (`gitlab-create-merge-request`), and update existing merge requests (`gitlab-update-merge-request`).
- **Automated Merge Execution:** Merge approved merge requests (`gitlab-merge-merge-request`) with options for commit messages, squashing, source branch deletion, and pipeline completion waits (`merge_when_pipeline_succeeds`).
- **Collaborative Discussions & Reviews:** Retains deep offline review capabilities (`gitlab-review-merge-request` and `gitlab-post-draft-review`) alongside immediate thread creation (`gitlab-create-mr-discussion`).

### 2. Work Items & Task Management
- **Task & Issue Orchestration:** Create work items, tasks, and issues (`gitlab-create-task`) with story points/weight, due dates, confidentiality, and assignment.
- **Task Lifecycle:** Update progress, labels, assignees, and close/reopen tasks programmatically (`gitlab-update-task`).
- **Query & Triage:** List and filter tasks by state (`opened`/`closed`), label tags, type, or full-text search (`gitlab-list-tasks`).

### 3. Integrated Time Tracking
- **Time Logging:** Log spent time (`gitlab-add-time-entry`) with human-friendly duration strings (`"3h 30m"`, `"1d 2h"`) and summary notes on issues, tasks, or MRs.
- **Estimation:** Set and adjust estimates (`gitlab-set-time-estimate`) to forecast sprint velocities.
- **Statistics:** Retrieve real-time spent vs. estimated metrics (`gitlab-get-time-stats`).

### 4. CI/CD Pipeline Observability & Control
- **Pipeline Health:** Inspect pipeline status, duration, queued time, and job status summaries (`gitlab-get-pipeline-status`).
- **Pipeline Triggers & Remediation:** Trigger new pipelines on refs with custom variables (`gitlab-trigger-pipeline`), retry failed jobs (`gitlab-retry-pipeline`), or cancel running pipelines (`gitlab-cancel-pipeline`).
- **Job Diagnostics:** List detailed job states (`gitlab-get-pipeline-jobs`) and fetch tail build console logs / traces (`gitlab-get-job-trace`) to diagnose failures directly inside the AI context.

### 5. DevSecOps & Security Findings
- **Pipeline Security Findings:** Retrieve SAST, DAST, Secret Detection, and Dependency Scanning reports from CI pipelines (`gitlab-get-security-findings`).
- **Project Vulnerability Management:** Query project vulnerabilities with severity and state filters (`gitlab-get-vulnerabilities`).
- **Vulnerability Deep-Dive:** Inspect full vulnerability evidence, identifiers (CVE/CWE), scanner details, file locations, and remediation suggestions (`gitlab-get-vulnerability-details`).

### 6. Container Registry Operations
- **Image Repository Management:** List container repositories (`gitlab-get-container-repositories`) and associated image tags (`gitlab-get-container-repository-tags`).
- **Tag Inspection & Cleanup:** Inspect tag digests and sizes (`gitlab-get-container-tag-details`) and safely delete obsolete tags (`gitlab-delete-container-tag`).
- **Build & Push Helper:** Retrieve registry hostname, formatted image paths, and Docker / Podman / Kaniko push command templates (`gitlab-get-container-registry-info`).

### 7. Repository & Direct File Operations
- **Project Metadata:** Fetch project details, repository statistics, and branch topology (`gitlab-get-project`).
- **Direct File Retrieval:** Read repository files at any commit, branch, or tag (`gitlab-get-file`).
- **Multi-File Atomic Commits:** Commit atomic create, update, and delete actions directly to a repository branch (`gitlab-commit-files`).

---

## Reliability, Security & Architecture Enhancements

- **Resilient Network Client:** Built with exponential backoff and jitter retries for network drops and HTTP 429 / 5xx responses, respecting GitLab rate limits.
- **Enterprise Read-Only Mode:** Optional `GITLAB_READ_ONLY=true` switch guarantees zero mutating actions in audit or read-only deployments.
- **Structured JSON Logging:** Production-grade logging with configurable `LOG_LEVEL` sent exclusively to `stderr`, preserving strict standard I/O communication for MCP transports.
- **Zero-Warning TypeScript 5.9 Compatibility:** Decoupled parameter schemas to eliminate TypeScript compiler recursion and out-of-memory bottlenecks.
- **100% Test Coverage on Core Logic:** Vitest unit test suite covering client request serialization, error mapping, configuration parsing, and all MCP tool registrations.

---

## Migration from `gitlab-mr-mcp` (v1.x)

1. Rename repository and package dependencies to `gitlab-enhanced`.
2. Existing tools `gitlab-review-merge-request` and `gitlab-post-draft-review` are 100% backward-compatible.
3. Update MCP client configuration (Claude Desktop, Antigravity, Cursor, Windsurf) to point to `gitlab-enhanced`.
