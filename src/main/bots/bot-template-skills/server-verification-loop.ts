import { ECC_LICENSE_FILES } from './ecc-license'

export const SKILL = `---
name: server-verification-loop
description: Final verification gate for server build, tests, static analysis, security, and SKIPPED reporting.
---

# Server Verification Loop

Run before reporting completion or opening a PR:
1. **Build**: Run the repo's own build/compile task (Gradle, Maven, or Ant).
2. **Tests**: Run unit, slice, and (when available) integration tests.
3. **Static Analysis**: Run configured ktlint/detekt/checkstyle/spotbugs checks.
4. **Security & Diff**: Scan \`git diff\` for secrets, PII logs, missing authz, raw SQL, N+1 regressions, and unapproved major upgrades.
5. **Dependency Vulnerability Check**: Run the repo's configured dependency audit (e.g. OWASP Dependency-Check, Trivy, Grype, or Gradle vulnerability plugin). If no audit tool or feed is available, mark it \`SKIPPED\` with the exact reason.
6. **Infra/Deploy Dry-Run**: Validate Docker/CI/Terraform syntax, \`terraform plan\`, or \`kubectl diff\`/\`--dry-run\` only—never apply or deploy.
7. **Honest Status**: Report every item as \`PASS\`, \`FAIL\`, or \`SKIPPED\` (with exact reason). **Never mark an unexecuted check as passing.**
`

export const SKILL_FILES = ECC_LICENSE_FILES
