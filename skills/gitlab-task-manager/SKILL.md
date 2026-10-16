---
name: gitlab-task-manager
description: Manage GitLab work items, tasks, issues, and time tracking. Create tasks, set weights and due dates, log spent time, set estimates, and query project issue boards using gitlab-enhanced MCP tools.
---

# GitLab Task & Time Manager

## Overview

Use this skill to create and triage GitLab work items (tasks, issues, incidents) and track operational time spent against sprint deliverables.

---

## MCP Tools Utilized

- `gitlab-create-task`: Create new tasks or issues with weights, milestones, labels, and due dates.
- `gitlab-update-task`: Update task status (`close`/`reopen`), assignees, and descriptions.
- `gitlab-get-task`: Fetch full details and time statistics for a specific task.
- `gitlab-list-tasks`: Search and filter issues/tasks by status, label, or keyword.
- `gitlab-add-time-entry`: Log spent time (e.g., `"2h 15m"`) with summary notes.
- `gitlab-set-time-estimate`: Set estimated effort (e.g., `"1w 2d"`).
- `gitlab-get-time-stats`: Review spent vs. estimated effort.

---

## Standard Workflows

### 1. Creating a Task or Work Item
```json
{
  "projectPath": "group/project",
  "title": "Migrate database pool to HikariCP",
  "description": "Improve connection resilience under high concurrent load.",
  "issueType": "task",
  "weight": 3,
  "dueDate": "2026-11-15",
  "labels": ["backend", "performance"]
}
```

### 2. Time Tracking & Logging
Log time spent on an issue or task:
```json
{
  "projectPath": "group/project",
  "targetType": "issue",
  "targetIid": 45,
  "duration": "3h 30m",
  "summary": "Completed connection pool benchmark and tuning"
}
```

Set or update the estimate:
```json
{
  "projectPath": "group/project",
  "targetType": "issue",
  "targetIid": 45,
  "duration": "6h"
}
```

### 3. Triaging & Listing Tasks
Query open tasks with specific labels:
```json
{
  "projectPath": "group/project",
  "state": "opened",
  "issueType": "task",
  "labels": "backend",
  "perPage": 20
}
```
