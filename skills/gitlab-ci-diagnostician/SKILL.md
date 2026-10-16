---
name: gitlab-ci-diagnostician
description: Diagnose and resolve GitLab CI/CD pipeline and job failures. Inspect pipeline health, retrieve terminal log traces for failed jobs, identify root causes, and trigger or retry pipelines using gitlab-enhanced MCP tools.
---

# GitLab CI/CD Diagnostician

## Overview

Use this skill when a GitLab pipeline fails, tests break in CI, or build artifacts fail to deploy.

---

## MCP Tools Utilized

- `gitlab-get-pipeline-status`: Check pipeline status, execution duration, and view all stages and jobs.
- `gitlab-get-pipeline-jobs`: Filter jobs by status (`failed`, `canceled`).
- `gitlab-get-job-trace`: Fetch build log console output (tail lines or full output) for debugging.
- `gitlab-retry-pipeline`: Retry failed jobs once transient errors or code fixes are resolved.
- `gitlab-trigger-pipeline`: Launch a fresh pipeline on a branch with custom environment variables.
- `gitlab-cancel-pipeline`: Stop run-away or outdated pipelines.

---

## Diagnostic Loop Protocol

### Step 1: Inspect Pipeline Failure
Call `gitlab-get-pipeline-status`:
```json
{
  "projectPath": "group/project",
  "pipelineId": 1042
}
```
Identify jobs with `status: "failed"` and note their job IDs and `failureReason`.

### Step 2: Fetch Failure Logs
Call `gitlab-get-job-trace` for the failed job:
```json
{
  "projectPath": "group/project",
  "jobId": 5892,
  "tailLines": 150
}
```

### Step 3: Analyze Root Cause
Common failure modes to check:
1. **Compilation / Type Error:** Syntax error, missing dependency, or typing mismatch.
2. **Test Assertion Failure:** Trace back to the exact test file and line number.
3. **Flaky Test / Network Timeout:** Intermittent external resource failure or database lock.
4. **Environment / Secret Mismatch:** Missing CI/CD variable or invalid credentials.

### Step 4: Remediate & Retest
- If the issue was transient (e.g., registry rate limit or network glitch), call `gitlab-retry-pipeline`.
- If code needs fixing, apply the code change locally, commit, and push.
- If necessary, trigger a fresh pipeline with `gitlab-trigger-pipeline`.
