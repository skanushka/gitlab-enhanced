---
name: gitlab-mr
description: Orchestrate end-to-end GitLab Merge Request lifecycles. Create merge requests, inspect changes, manage assignees and reviewers, update branch targets, start discussions, and safely merge approved MRs with squash and branch cleanup.
---

# GitLab Merge Request Orchestrator

## Overview

Use this skill when managing GitLab Merge Requests from conception to production merge.

---

## Capabilities & MCP Tool Mapping

| Action | MCP Tool | Purpose |
|---|---|---|
| **Create MR** | `gitlab-create-merge-request` | Open new MR with draft state, source/target branches, title, description, reviewers, and labels. |
| **Inspect MR** | `gitlab-get-merge-request` | Verify MR status, mergeability, approval states, and pipeline links. |
| **Update MR** | `gitlab-update-merge-request` | Mark ready (undraft), close/reopen, change target branch, update title or labels. |
| **Discuss** | `gitlab-create-mr-discussion` | Start a threaded discussion or post a review comment. |
| **Merge MR** | `gitlab-merge-merge-request` | Execute merge with squashing, branch deletion, and pipeline completion gates. |

---

## Workflow Steps

### 1. Creating a Merge Request
When the user asks to open an MR for their current work:
1. Verify the branch names: `sourceBranch` and `targetBranch` (e.g. `main`).
2. Draft a clear title and description summarizing changes, motivation, and test coverage.
3. Call `gitlab-create-merge-request`:
   ```json
   {
     "projectPath": "group/project",
     "sourceBranch": "feature/login-fix",
     "targetBranch": "main",
     "title": "Fix session invalidation on logout",
     "description": "## Changes\n- Clears session cookies on logout\n- Adds regression test",
     "draft": true,
     "removeSourceBranch": true,
     "squash": true
   }
   ```

### 2. Updating & Marking Ready
To remove draft status and prepare for final review:
```json
{
  "projectPath": "group/project",
  "mergeRequestIid": 12,
  "title": "Fix session invalidation on logout",
  "addLabels": ["ready-for-review"]
}
```

### 3. Safely Merging
Verify that:
- CI pipeline succeeded (`gitlab-get-pipeline-status`).
- No unresolved blocking discussions remain (`gitlab-get-merge-request`).
- Approvals are in order.
Then invoke `gitlab-merge-merge-request`:
```json
{
  "projectPath": "group/project",
  "mergeRequestIid": 12,
  "squash": true,
  "shouldRemoveSourceBranch": true,
  "mergeWhenPipelineSucceeds": true
}
```
