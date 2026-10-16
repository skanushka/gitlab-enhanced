---
name: gitlab-security-audit
description: Audit security findings and vulnerabilities in GitLab projects. Analyze pipeline scan results (SAST, Secret Detection, Dependency Scanning, DAST), query confirmed project vulnerabilities, map CVE/CWE identifiers, and generate remediation actions using gitlab-enhanced MCP tools.
---

# GitLab DevSecOps Security Audit

## Overview

Use this skill to inspect security scanner results, prioritize vulnerabilities by severity, and propose concrete remediation steps.

---

## MCP Tools Utilized

- `gitlab-get-security-findings`: Pipeline security scanner summary and findings (SAST, Secret Detection, Dependency Scanning, Container Scanning, DAST).
- `gitlab-get-vulnerabilities`: Query the Project Vulnerability Report with severity (`critical`, `high`, `medium`) and state filters.
- `gitlab-get-vulnerability-details`: Retrieve complete technical details, affected locations, scanners, and remediation guidance for a specific vulnerability.

---

## Security Audit Workflow

### 1. Ingest Pipeline Scan Results
Retrieve findings from the latest pipeline:
```json
{
  "projectPath": "group/project",
  "pipelineId": 1042,
  "reportType": "dependency_scanning"
}
```

### 2. Inspect Confirmed Project Vulnerabilities
Query active, confirmed vulnerabilities across the project:
```json
{
  "projectPath": "group/project",
  "severity": "high",
  "state": "confirmed",
  "perPage": 25
}
```

### 3. Detailed Vulnerability Triage
Fetch in-depth remediation advice for critical items:
```json
{
  "projectPath": "group/project",
  "vulnerabilityId": 89
}
```
Examine:
- **Location:** File path, package name, vulnerable version.
- **Identifiers:** CVE, CWE, or vendor advisory URLs.
- **Solution:** Upstream upgrade version or patch instructions.

### 4. Produce Remediation Plan
For each confirmed finding:
1. Explain the operational impact and exploitability vector.
2. Provide the recommended patch, dependency upgrade, or sanitization fix.
3. Open an issue or task using `gitlab-create-task` to track the remediation.
