# Architecture Documentation: GitLab Enhanced MCP Server

## System Overview

`gitlab-enhanced` is a production-grade [Model Context Protocol (MCP)](https://modelcontextprotocol.io/) server providing Large Language Models (LLMs) and autonomous AI coding agents with bidirectional access to the GitLab REST API v4.

```mermaid
flowchart TD
    Client["MCP Client\n(Claude Desktop, Antigravity, Cursor, Windsurf)"]
    Server["GitLab Enhanced MCP Server\n(StdioServerTransport)"]
    Router["Tool Dispatcher & Input Validation\n(Zod Schemas)"]
    Safety["Safety & Guardrails Layer\n(GITLAB_READ_ONLY Gatekeeper)"]
    GitLabClient["GitLabClient\n(Retry + Backoff + Rate Limit Handling)"]
    GitLabAPI["GitLab REST API v4\n(GitLab.com or Self-Hosted)"]

    Client <-->|"JSON-RPC (stdio)"| Server
    Server --> Router
    Router --> Safety
    Safety --> GitLabClient
    GitLabClient <-->|"HTTPS (Private-Token)"| GitLabAPI
```

---

## Architecture Principles

### 1. Separation of Concerns
The server follows clean architecture boundaries:
- **`src/index.ts`:** Entry point and server lifecycle orchestration.
- **`src/config.ts`:** Environment-driven configuration schema parsing and validation.
- **`src/logger.ts`:** High-performance structured logging exclusively via standard error (`stderr`), keeping `stdout` dedicated to MCP JSON-RPC messages.
- **`src/gitlab/client.ts`:** Encapsulated HTTP client managing authentication, URL encoding, retry logic with exponential backoff, rate limiting, and custom domain errors.
- **`src/gitlab/types.ts`:** Type definitions strictly reflecting GitLab REST API v4 domain models.
- **`src/tools/`:** Domain-specific MCP tool definitions with Zod parameter validation schemas and JSON-RPC response formatting.

---

## Tool Domain Modules

| Domain | File | Primary Responsibility |
|---|---|---|
| **Merge Requests** | `src/tools/mergeRequests.ts` | Creation, querying, updating, merging, review context collection, inline draft comments, and discussions. |
| **Tasks & Issues** | `src/tools/tasksAndIssues.ts` | Work item / task creation, milestone and label assignment, updates, and full-text searches. |
| **Time Tracking** | `src/tools/timeTracking.ts` | Spent time logging, time estimate adjustments, and real-time sprint statistics. |
| **CI/CD Pipelines** | `src/tools/pipelines.ts` | Pipeline status inspection, triggers with custom variables, retries, job monitoring, and console log trace extraction. |
| **Security & DevSecOps** | `src/tools/security.ts` | Pipeline security report analysis, project vulnerability querying, and remediation inspections. |
| **Container Registry** | `src/tools/containerRegistry.ts` | Registry image repository listing, tag details, tag cleanup, and Docker/Podman push instructions. |
| **Repository Operations** | `src/tools/repository.ts` | Direct repository file reading, project metadata inspection, and multi-file atomic commits. |

---

## Error Handling & Resiliency

```mermaid
sequenceDiagram
    autonumber
    participant Tool as MCP Tool Handler
    participant Client as GitLabClient
    participant API as GitLab API v4

    Tool->>Client: request(endpoint, options)
    loop Up to maxRetries (default: 3)
        Client->>API: HTTP Request (Private-Token)
        alt 200 OK
            API-->>Client: 200 JSON Response
            Client-->>Tool: Parsed Entity
        else 429 Rate Limit or 5xx Server Error
            API-->>Client: 429 / 5xx
            Client->>Client: Sleep with Exponential Backoff + Jitter
        else 404 / 401 / 403 Fatal Client Error
            API-->>Client: 404 / 401 / 403
            Client-->>Tool: Throw Typed GitLabApiError
        end
    end
```

### Typed Error Hierarchy
- **`GitLabApiError`**: Base class containing HTTP status, status text, and response details.
- **`GitLabNotFoundError` (404)**: Resource does not exist.
- **`GitLabUnauthorizedError` (401)**: Invalid, expired, or missing `GITLAB_TOKEN`.
- **`GitLabForbiddenError` (403)**: Token lacks necessary scope or project role.
- **`GitLabRateLimitError` (429)**: Exceeded GitLab API rate limits.
- **`GitLabReadOnlyError`**: Thrown when a mutating tool is called while `GITLAB_READ_ONLY=true`.

---

## Security Model

1. **Least-Privilege Token Support:** Functions with Project Access Tokens, Group Access Tokens, Personal Access Tokens, and CI Job Tokens.
2. **Read-Only Gatekeeper:** Setting `GITLAB_READ_ONLY=true` immediately rejects all destructive actions (creating/updating MRs, issues, commits, pipeline triggers, tag deletions) at the client boundary before any network request is dispatched.
3. **Stdio Isolation:** All diagnostic messages and stack traces are strictly sent to `stderr`. `stdout` carries only valid JSON-RPC frames, preventing output pollution that could desynchronize MCP client sessions.
