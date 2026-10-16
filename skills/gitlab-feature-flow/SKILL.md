---
name: gitlab-feature-flow
description: Orchestrate the complete feature lifecycle on GitLab. Interactively suggest and create a branch (defaulting base to repo default branch), commit changes with Conventional Commits standards, and raise a GitLab Merge Request against the base branch using gitlab-enhanced MCP tools.
---

# GitLab Complete Feature Lifecycle Orchestrator

## Overview

Use this skill to guide the end-to-end delivery lifecycle for any feature, bug fix, or refactor:
1. **Resolve Base Branch**: Automatically query repository metadata for the default branch (`main`/`master`).
2. **Branch Creation**: Generate intelligent semantic branch name suggestions (e.g. `feature/...`, `fix/...`), confirm with user, and create the branch.
3. **Structured Commit**: Author production-grade Conventional Commits with clear titles and structured descriptions.
4. **Raise Merge Request**: Open a GitLab Merge Request targeting the base branch with a complete review template.

---

## MCP Tools Utilized

- `gitlab-get-project`: Discover project metadata and repository `default_branch`.
- `gitlab-create-branch`: Create the branch in the GitLab repository from the base branch.
- `gitlab-get-branch`: Verify branch existence and latest commit SHA.
- `gitlab-commit-files`: Atomically commit changes via API (or guide local git commit & push).
- `gitlab-create-merge-request`: Open the Merge Request targeting the base branch.

---

## Interactive Step-by-Step Protocol

### Step 1: Detect Repository & Default Branch
1. Identify the target project path (e.g. from local git remote `origin` or user prompt).
2. Call `gitlab-get-project`:
   ```json
   {
     "projectPath": "<projectPath>"
   }
   ```
3. Extract `defaultBranch` (typically `main` or `master`). This is the default base branch (`baseBranch`).

---

### Step 2: Propose Branch Name & Base Branch
1. Analyze the user's intent or uncommitted changes:
   - Features: `feature/<kebab-case-short-desc>` (e.g., `feature/stripe-webhook-handler`)
   - Bug fixes: `fix/<kebab-case-short-desc>` (e.g., `fix/jwt-expiry-race-condition`)
   - Refactoring: `refactor/<kebab-case-short-desc>` (e.g., `refactor/extract-token-verifier`)
   - Ops/Docs: `chore/<kebab-case-short-desc>` or `docs/<kebab-case-short-desc>`
2. Present the proposal to the user:
   - **Suggested Branch**: `feature/my-new-feature`
   - **Base Branch**: `<defaultBranch>` (e.g., `main`)
   - Ask user for confirmation or their preferred custom branch name.
3. Once confirmed:
   - Call `gitlab-create-branch`:
     ```json
     {
       "projectPath": "<projectPath>",
       "branch": "<confirmedBranch>",
       "ref": "<baseBranch>"
     }
     ```
   - In local workspace, switch to the new branch:
     ```bash
     git checkout -b <confirmedBranch>
     # or git fetch && git checkout <confirmedBranch>
     ```

---

### Step 3: Author Structured Conventional Commit
1. Inspect the modified files and verify diff correctness and test status.
2. Structure the commit message adhering to [Conventional Commits](https://www.conventionalcommits.org/):
   - **Header**: `<type>(<scope>): <concise imperative summary>` (max 72 chars, lowercase, no trailing period)
     - Types: `feat`, `fix`, `refactor`, `perf`, `test`, `docs`, `chore`
   - **Body**: Detailed bullet points explaining:
     - Why this change is necessary.
     - What was modified or refactored.
     - Any breaking changes or operational notes.
   - **Footer**: References to issues (e.g., `Closes #123`).
3. Commit and push:
   - Via local git:
     ```bash
     git add -A
     git commit -m "<type>(<scope>): <summary>" -m "<detailed description>"
     git push -u origin <confirmedBranch>
     ```
   - Or via `gitlab-commit-files` for API-driven workflows.

---

### Step 4: Raise Merge Request Against Base Branch
1. Formulate the Merge Request parameters:
   - **Title**: Clean and human-readable, reflecting the commit header (e.g., `feat(auth): implement refresh token rotation`).
   - **Description**: Production-grade markdown template:
     ```markdown
     ## Summary & Motivation
     <concise explanation of what this MR accomplishes and why>

     ## Key Changes
     - <change 1>
     - <change 2>

     ## Testing & Verification
     - Unit tests added/updated and passing.
     - Verified regression edge cases.

     ## Related Issues
     Closes #<issue_iid>
     ```
   - **Source Branch**: `<confirmedBranch>`
   - **Target Branch**: `<baseBranch>` (the base branch resolved in Step 1)
   - **Draft**: `true` (recommended default until final review)
   - **Remove Source Branch**: `true`
   - **Squash Commits**: `true`
2. Call `gitlab-create-merge-request`:
   ```json
   {
     "projectPath": "<projectPath>",
     "sourceBranch": "<confirmedBranch>",
     "targetBranch": "<baseBranch>",
     "title": "<MR Title>",
     "description": "<MR Description>",
     "draft": true,
     "removeSourceBranch": true,
     "squash": true
   }
   ```

---

### Step 5: Deliver Summary & Handoff
Present the user with an executive summary:
- ✅ **New Branch**: `<confirmedBranch>` (branched from `<baseBranch>`)
- ✅ **Commit**: `<commitTitle>`
- 🚀 **Merge Request**: `<webUrl>` (MR #`<iid>`)
- **Suggested Next Step**: "Run `/review-mr` to conduct a zero-defect Google Staff+ code review on this new MR."
