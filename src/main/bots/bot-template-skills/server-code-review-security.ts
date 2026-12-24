import { ECC_LICENSE_FILES } from './ecc-license'

export const SKILL = `---
name: server-code-review-security
description: Severity-ranked Spring code review for auth/authz, injection, secrets, JPA/MyBatis, and concurrency.
---

# Server Code Review & Security

Inspect diffs with surrounding context and report high-confidence findings ranked by severity.

## Checklist
- **CRITICAL**: Missing authentication or object-level authorization (IDOR), SQL/JPQL string concatenation, MyBatis \`\${}\` or iBatis \`$x$\` with unvalidated input, hardcoded secrets/tokens/keys, unsafe deserialization, SSRF/path traversal, CORS/CSRF/security-header relaxation without approval, destructive migrations without rollback.
- **HIGH**: N+1 queries on hot paths, external IO inside \`@Transactional\`, leaked stack traces or PII in logs/responses, swallowed exceptions, missing input validation.
- **MEDIUM**: Entity exposed in API response, missing pagination, weak error codes, non-idempotent retryable writes, unpinned major upgrades.
- **LOW**: Minor Kotlin/Java style issues, unused imports/config.

## Report Format
\`\`\`text
[SEVERITY] Short title
File: path/to/File.kt:42
Issue: What is wrong and why it matters.
Fix: Concrete minimal fix.

Verdict: APPROVE (no CRITICAL/HIGH) | BLOCK (fix CRITICAL/HIGH first)
\`\`\`
`

export const SKILL_FILES = ECC_LICENSE_FILES
