import { ECC_LICENSE_FILES } from './ecc-license'

export const SKILL = `---
name: server-verification-loop
description: Final verification gate for Spring build, tests, static analysis, security, and SKIPPED reporting.
---

# Server Verification Loop

Run before reporting completion or opening a PR:
1. **Build**: Run the repo's Gradle build/compile task.
2. **Tests**: Run unit, slice, and (when available) integration tests.
3. **Static Analysis**: Run configured ktlint/detekt/checkstyle/spotbugs checks.
4. **Security & Diff**: Scan \`git diff\` for secrets, PII logs, missing authz, raw SQL, N+1 regressions, and unapproved major upgrades.
5. **Infra/Deploy Dry-Run**: Validate Docker/CI/Terraform syntax or plan only—never apply or deploy.
6. **Honest Status**: Report every item as \`PASS\`, \`FAIL\`, or \`SKIPPED\` (with exact reason). **Never mark an unexecuted check as passing.**
`

export const SKILL_FILES = ECC_LICENSE_FILES
