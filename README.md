# GitLab Enhanced MCP Server (`gitlab-enhanced`)

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-blue.svg)](https://www.typescriptlang.org/)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D18.0.0-brightgreen.svg)](https://nodejs.org/)
[![Model Context Protocol](https://img.shields.io/badge/MCP-Protocol%20v1.18+-purple.svg)](https://modelcontextprotocol.io/)

**GitLab Enhanced** is a production-grade [Model Context Protocol (MCP)](https://modelcontextprotocol.io/) server that equips AI assistants (Claude Desktop, Antigravity, Cursor, Windsurf, OpenDevin, and custom autonomous agents) with native, comprehensive GitLab orchestrator capabilities.

---

## 🌟 Key Features & Capabilities

- 🔀 **Merge Requests (Full Lifecycle):** Create, inspect, update, and merge MRs. Fetch deep diffs and versions, post line-anchored draft notes, or start immediate discussion threads.
- 📋 **Work Items & Tasks:** Create, update, list, and filter tasks, issues, and incidents with assignees, weights, due dates, confidentiality, and labels.
- ⏱️ **Time Tracking:** Log spent time (`"3h 30m"`, `"1d"`), configure time estimates, and retrieve real-time spent vs. remaining velocity stats.
- 🚀 **CI/CD Pipelines & Jobs:** Monitor pipeline status, trigger new pipelines with custom CI variables, retry failed jobs, cancel executions, and inspect tail build console logs.
- 🛡️ **DevSecOps & Vulnerabilities:** Fetch pipeline security reports (SAST, DAST, Secret Detection, Dependency Scanning), query project vulnerability findings, and examine detailed CVE/CWE remediation advice.
- 📦 **Container Registry:** List image repositories and tags, inspect image sizes and digest hashes, delete obsolete tags, and retrieve Docker / Podman / Kaniko push commands.
- 📁 **Repository, Branch & Governance Operations:** Create and update projects, manage protected branches, configure MR approval rules, manage project members, fetch raw file contents from any branch or tag, and atomically commit multi-file changes.
- 🔒 **Enterprise Safety & Reliability:** Built-in `GITLAB_READ_ONLY` safety switch, automated exponential backoff with jitter on HTTP 429/5xx, and strict JSON-RPC standard I/O isolation.

---

## 🚀 Quick Start

### Prerequisites
- Node.js >= 18.0.0
- A GitLab Personal Access Token, Project Access Token, or Group Access Token with `api` or `read_api` scopes.

### Installation

Clone the repository and build:
```bash
git clone https://github.com/skanushka/gitlab-enhanced.git
cd gitlab-enhanced
npm install
npm run build
```

---

## ⚙️ Configuration

Configure the server via environment variables:

| Variable | Required | Default | Description |
|---|---|---|---|
| `GITLAB_TOKEN` | **Yes** | — | GitLab Access Token (`glpat-...`) with appropriate API scopes. |
| `GITLAB_BASE_URL` | No | `https://gitlab.com/api/v4` | Base URL of your GitLab instance REST API v4. For self-hosted instances: `https://gitlab.example.corp/api/v4`. |
| `GITLAB_REQUEST_TIMEOUT_MS` | No | `20000` | HTTP request timeout in milliseconds. |
| `GITLAB_READ_ONLY` | No | `false` | When set to `true`, disables all mutating operations (creating/updating MRs, issues, commits, pipeline triggers). |
| `GITLAB_MAX_RETRIES` | No | `3` | Maximum retry attempts for transient errors and HTTP 429/5xx responses. |
| `LOG_LEVEL` | No | `info` | Logging verbosity: `debug`, `info`, `warn`, `error` (routed to `stderr`). |

---

## 🔌 Connecting to MCP Clients

Before connecting any client, make sure you have built the server (`npm run build`) so `/absolute/path/to/gitlab-enhanced/dist/index.js` exists. All examples below use `GITLAB_BASE_URL` defaulting to `https://gitlab.com/api/v4`—change it to your self-hosted GitLab API v4 URL if needed.

### 1. Claude Desktop
Add to your Claude Desktop configuration (`~/Library/Application Support/Claude/claude_desktop_config.json` on macOS or `%APPDATA%\Claude\claude_desktop_config.json` on Windows):

```json
{
  "mcpServers": {
    "gitlab-enhanced": {
      "command": "node",
      "args": ["/absolute/path/to/gitlab-enhanced/dist/index.js"],
      "env": {
        "GITLAB_TOKEN": "glpat-your-secret-token",
        "GITLAB_BASE_URL": "https://gitlab.com/api/v4"
      }
    }
  }
}
```

### 2. Claude Code (CLI)
Register via the CLI:

```bash
claude mcp add gitlab-enhanced \
  -e GITLAB_TOKEN=glpat-your-secret-token \
  -e GITLAB_BASE_URL=https://gitlab.com/api/v4 \
  -- node /absolute/path/to/gitlab-enhanced/dist/index.js
```

Or add a project-level `.mcp.json` file at your repository root:

```json
{
  "mcpServers": {
    "gitlab-enhanced": {
      "command": "node",
      "args": ["/absolute/path/to/gitlab-enhanced/dist/index.js"],
      "env": {
        "GITLAB_TOKEN": "glpat-your-secret-token",
        "GITLAB_BASE_URL": "https://gitlab.com/api/v4"
      }
    }
  }
}
```

### 3. Antigravity
Add to `~/.gemini/antigravity/mcp_config.json`:

```json
{
  "mcpServers": {
    "gitlab-enhanced": {
      "command": "node",
      "args": ["/absolute/path/to/gitlab-enhanced/dist/index.js"],
      "env": {
        "GITLAB_TOKEN": "glpat-your-secret-token",
        "GITLAB_BASE_URL": "https://gitlab.com/api/v4"
      }
    }
  }
}
```

### 4. Cursor
Add to `.cursor/mcp.json` (project-level) or `~/.cursor/mcp.json` (global):

```json
{
  "mcpServers": {
    "gitlab-enhanced": {
      "command": "node",
      "args": ["/absolute/path/to/gitlab-enhanced/dist/index.js"],
      "env": {
        "GITLAB_TOKEN": "glpat-your-secret-token",
        "GITLAB_BASE_URL": "https://gitlab.com/api/v4"
      }
    }
  }
}
```

### 5. Windsurf
Add to `~/.codeium/windsurf/mcp_config.json`:

```json
{
  "mcpServers": {
    "gitlab-enhanced": {
      "command": "node",
      "args": ["/absolute/path/to/gitlab-enhanced/dist/index.js"],
      "env": {
        "GITLAB_TOKEN": "glpat-your-secret-token",
        "GITLAB_BASE_URL": "https://gitlab.com/api/v4"
      }
    }
  }
}
```

### 6. VS Code (GitHub Copilot)
Add to `.vscode/mcp.json` in your workspace (note that VS Code uses `"servers"` with `"type": "stdio"`):

```json
{
  "servers": {
    "gitlab-enhanced": {
      "type": "stdio",
      "command": "node",
      "args": ["/absolute/path/to/gitlab-enhanced/dist/index.js"],
      "env": {
        "GITLAB_TOKEN": "glpat-your-secret-token",
        "GITLAB_BASE_URL": "https://gitlab.com/api/v4"
      }
    }
  }
}
```

### 7. Gemini CLI
Add to `~/.gemini/settings.json`:

```json
{
  "mcpServers": {
    "gitlab-enhanced": {
      "command": "node",
      "args": ["/absolute/path/to/gitlab-enhanced/dist/index.js"],
      "env": {
        "GITLAB_TOKEN": "glpat-your-secret-token",
        "GITLAB_BASE_URL": "https://gitlab.com/api/v4"
      }
    }
  }
}
```

### 8. OpenAI Codex CLI
Register via the CLI:

```bash
codex mcp add gitlab-enhanced \
  --env GITLAB_TOKEN=glpat-your-secret-token \
  --env GITLAB_BASE_URL=https://gitlab.com/api/v4 \
  -- node /absolute/path/to/gitlab-enhanced/dist/index.js
```

Or add directly to `~/.codex/config.toml`:

```toml
[mcp_servers.gitlab-enhanced]
command = "node"
args = ["/absolute/path/to/gitlab-enhanced/dist/index.js"]

[mcp_servers.gitlab-enhanced.env]
GITLAB_TOKEN = "glpat-your-secret-token"
GITLAB_BASE_URL = "https://gitlab.com/api/v4"
```

### 9. Direct CLI / Any Stdio MCP Client
```bash
export GITLAB_TOKEN="glpat-your-secret-token"
export GITLAB_BASE_URL="https://gitlab.com/api/v4"
node dist/index.js
```

---

## 🛠️ Complete Tool Reference

### Merge Request Tools

| Tool | Description | Key Parameters |
|---|---|---|
| `gitlab-get-merge-request` | Get MR overview, status, approvals, and branches | `projectPath`, `mergeRequestIid` |
| `gitlab-create-merge-request` | Create a new merge request | `projectPath`, `sourceBranch`, `targetBranch`, `title`, `description?`, `draft?`, `labels?`, `assigneeIds?`, `removeSourceBranch?`, `squash?` |
| `gitlab-update-merge-request` | Update title, description, branch, state, labels | `projectPath`, `mergeRequestIid`, `title?`, `description?`, `stateEvent?` (`close`/`reopen`), `labels?`, `addLabels?`, `removeLabels?` |
| `gitlab-merge-merge-request` | Merge an approved merge request | `projectPath`, `mergeRequestIid`, `mergeCommitMessage?`, `squash?`, `shouldRemoveSourceBranch?`, `mergeWhenPipelineSucceeds?` |
| `gitlab-review-merge-request` | Fetch complete review context (diffs, changes, notes) | `projectPath`, `mergeRequestIid` |
| `gitlab-post-draft-review` | Post inline draft comments and summary | `projectPath`, `mergeRequestIid`, `summary?`, `comments: [{ note, path?, line? }]` |
| `gitlab-create-mr-discussion` | Start an immediate discussion thread or comment | `projectPath`, `mergeRequestIid`, `body`, `path?`, `line?` |

### Task & Work Item Tools

| Tool | Description | Key Parameters |
|---|---|---|
| `gitlab-get-task` | Get task or issue details and status | `projectPath`, `taskIid` |
| `gitlab-create-task` | Create work item task, issue, or incident | `projectPath`, `title`, `description?`, `issueType?` (`task`/`issue`/`incident`), `dueDate?`, `weight?`, `labels?`, `assigneeIds?` |
| `gitlab-update-task` | Update task title, status, weight, due date, labels | `projectPath`, `taskIid`, `title?`, `description?`, `stateEvent?` (`close`/`reopen`), `dueDate?`, `weight?`, `labels?` |
| `gitlab-list-tasks` | Query and filter tasks/issues in a project | `projectPath`, `state?` (`opened`/`closed`/`all`), `issueType?`, `labels?`, `search?`, `perPage?`, `page?` |

### Time Tracking Tools

| Tool | Description | Key Parameters |
|---|---|---|
| `gitlab-add-time-entry` | Log spent time against task, issue, or MR | `projectPath`, `targetType` (`issue`/`merge_request`), `targetIid`, `duration` (e.g. `"2h 30m"`), `summary?` |
| `gitlab-set-time-estimate` | Set estimated time on task, issue, or MR | `projectPath`, `targetType` (`issue`/`merge_request`), `targetIid`, `duration` (e.g. `"1d 4h"`) |
| `gitlab-get-time-stats` | Get time stats (spent, estimate, human strings) | `projectPath`, `targetType` (`issue`/`merge_request`), `targetIid` |

### CI/CD Pipeline Tools

| Tool | Description | Key Parameters |
|---|---|---|
| `gitlab-get-pipeline-status` | Get pipeline execution health, duration, and jobs | `projectPath`, `pipelineId` |
| `gitlab-list-pipelines` | Filter pipelines by ref, commit SHA, or status | `projectPath`, `status?`, `ref?`, `sha?`, `perPage?` |
| `gitlab-trigger-pipeline` | Trigger new pipeline run with CI variables | `projectPath`, `ref`, `variables?: [{ key, value, variable_type? }]` |
| `gitlab-retry-pipeline` | Retry failed jobs in a pipeline | `projectPath`, `pipelineId` |
| `gitlab-cancel-pipeline` | Cancel running pipeline | `projectPath`, `pipelineId` |
| `gitlab-get-pipeline-jobs` | List all jobs with stage, duration, failure reason | `projectPath`, `pipelineId`, `scope?` |
| `gitlab-get-job-trace` | Fetch raw console output log of a job | `projectPath`, `jobId`, `tailLines?` (default 200) |

### DevSecOps & Security Tools

| Tool | Description | Key Parameters |
|---|---|---|
| `gitlab-get-security-findings` | Pipeline findings (SAST, DAST, Secret, Dependency) | `projectPath`, `pipelineId`, `reportType?` |
| `gitlab-get-vulnerabilities` | Project Vulnerability Report with filters | `projectPath`, `severity?`, `reportType?`, `state?`, `perPage?`, `page?` |
| `gitlab-get-vulnerability-details` | Vulnerability details, evidence, and CVE info | `projectPath`, `vulnerabilityId` |

### Container Registry Tools

| Tool | Description | Key Parameters |
|---|---|---|
| `gitlab-get-container-repositories` | List image repositories in project | `projectPath`, `tagsCount?` |
| `gitlab-get-container-repository-tags` | List image tags with digest and size | `projectPath`, `repositoryId` |
| `gitlab-get-container-tag-details` | Inspect specific image tag metadata | `projectPath`, `repositoryId`, `tagName` |
| `gitlab-delete-container-tag` | Delete an image tag | `projectPath`, `repositoryId`, `tagName` |
| `gitlab-get-container-registry-info` | Get registry host & Docker/Podman push commands | `projectPath` |

### Direct Repository Tools

| Tool | Description | Key Parameters |
|---|---|---|
| `gitlab-get-project` | Get project metadata and statistics | `projectPath` |
| `gitlab-create-project` | Create a new GitLab project/repository with visibility, default branch, and merge settings | `name`, `path?`, `namespaceId?`, `visibility?`, `defaultBranch?`, `initializeWithReadme?`, `mergeMethod?`, `squashOption?` |
| `gitlab-update-project` | Update project settings, visibility, default branch, merge method, and squash policy | `projectPath`, `name?`, `description?`, `defaultBranch?`, `visibility?`, `mergeMethod?`, `squashOption?` |
| `gitlab-create-branch` | Create a new branch from a base branch or commit | `projectPath`, `branch`, `ref` (base branch/SHA) |
| `gitlab-get-branch` | Get branch details and latest commit metadata | `projectPath`, `branch` |
| `gitlab-list-protected-branches` | List protected branches and their push/merge rules | `projectPath` |
| `gitlab-protect-branch` | Protect a branch or wildcard pattern with push/merge/force-push/CODEOWNERS rules | `projectPath`, `name`, `pushAccessLevel?`, `mergeAccessLevel?`, `allowForcePush?`, `codeOwnerApprovalRequired?` |
| `gitlab-unprotect-branch` | Remove protection from a branch or wildcard pattern | `projectPath`, `branch` |
| `gitlab-list-approval-rules` | List project-level MR approval rules | `projectPath` |
| `gitlab-create-approval-rule` | Create a project-level MR approval rule with default reviewers | `projectPath`, `name`, `approvalsRequired`, `userIds?`, `groupIds?`, `appliesToAllProtectedBranches?` |
| `gitlab-update-approval-rule` | Update an existing MR approval rule | `projectPath`, `approvalRuleId`, `name`, `approvalsRequired`, `userIds?`, `groupIds?` |
| `gitlab-delete-approval-rule` | Delete a project-level MR approval rule | `projectPath`, `approvalRuleId` |
| `gitlab-list-project-members` | List project members and access levels | `projectPath`, `query?`, `includeInherited?` |
| `gitlab-add-project-member` | Add a user to a project with a given access level | `projectPath`, `userId`, `accessLevel`, `expiresAt?` |
| `gitlab-get-file` | Read raw file contents from any branch/tag | `projectPath`, `filePath`, `ref?` (default: `"main"`) |
| `gitlab-commit-files` | Commit multi-file changes to a branch atomically | `projectPath`, `branch`, `commitMessage`, `actions: [{ action, filePath, content }]` |

---

## 🧠 Bundled Agent Skills

`gitlab-enhanced` ships with ready-to-use autonomous skills in the `skills/` directory for AI agents:

| Skill | Trigger / Command | Focus & MCP Tool Integration |
|---|---|---|
| **Feature Lifecycle Flow** | `skills/gitlab-feature-flow` | Complete development lifecycle: queries repo default branch, interactively suggests branch names, commits with Conventional Commits, and raises MRs against the base branch. Uses `gitlab-get-project`, `gitlab-create-branch`, and `gitlab-create-merge-request`. |
| **Staff+ Code Review** | `/review-mr <MR_URL>` | Zero-defect code review enforcing Google Style, SonarQube Clean Code, and OWASP Top 10. Uses `gitlab-review-merge-request` and `gitlab-post-draft-review`. |
| **MR Orchestrator** | `skills/gitlab-mr` | End-to-end MR lifecycle: creating branches, opening draft MRs, updating reviewers, and merging with squashing via `gitlab-create-merge-request` and `gitlab-merge-merge-request`. |
| **Task & Time Manager** | `skills/gitlab-task-manager` | Work item triage, issue board querying, and logging spent hours via `gitlab-create-task`, `gitlab-list-tasks`, and `gitlab-add-time-entry`. |
| **CI/CD Diagnostician** | `skills/gitlab-ci-diagnostician` | Investigating failed pipelines, tailing job console traces, and retrying jobs via `gitlab-get-pipeline-status`, `gitlab-get-job-trace`, and `gitlab-retry-pipeline`. |
| **DevSecOps Security Audit** | `skills/gitlab-security-audit` | Auditing SAST, Secret Detection, and Dependency Scanning reports via `gitlab-get-security-findings` and `gitlab-get-vulnerabilities`. |

---

## 🔒 Security Best Practices

1. **Principle of Least Privilege:** Generate tokens with only the minimal scopes required for your intended workflow (`read_api` for read-only querying, `api` for full lifecycle operations).
2. **Audit Guardrails:** In staging, continuous monitoring, or sensitive production environments, enable `GITLAB_READ_ONLY=true`. Mutating calls will be rejected with an immediate `GitLabReadOnlyError` before executing any network payload.
3. **No Credential Leakage:** Tokens are never echoed in logs or responses. All error logging strips sensitive authorization headers.

---

## 🧪 Testing & Verification

Run tests:
```bash
npm test
```

Run test suite in watch mode:
```bash
npm run test:watch
```

Run type-checker:
```bash
npm run lint
```

Build production bundle:
```bash
npm run build
```

---

## 🤝 Contributing

We welcome contributions! Please see [CONTRIBUTING.md](CONTRIBUTING.md) for details on code style, testing requirements, and branch workflows. Also see [ARCHITECTURE.md](ARCHITECTURE.md) for architectural guidelines and [RELEASE_NOTES.md](RELEASE_NOTES.md) for recent changes.

---

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
