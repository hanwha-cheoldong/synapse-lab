import { ECC_LICENSE_FILES } from './ecc-license'

export const SKILL = `---
name: server-build-resolver
description: Minimal-change fixes for Gradle, Maven, or Ant builds, Kotlin/Java compilation, dependency, and static-analysis errors.
---

# Server Gradle Build Resolver

Fix Gradle, Kotlin, and Java build failures with the **smallest possible change**.

## Workflow
1. Reproduce with the module's exact task (e.g. \`./gradlew compileKotlin\`, \`./gradlew compileJava\`, \`./gradlew test\`). Summarize only key error lines and stack frames.
2. Fix Gradle configuration and dependency resolution errors before compilation errors.
3. Apply one surgical fix at a time; never refactor unrelated code or suppress warnings blindly.
4. Re-run the failing build task after each fix, then the affected tests.
5. **Stop rule**: If the same error persists after 3 attempts, introduces more errors, or requires a major version upgrade, stop and report the facts.

## Guardrails
- If the repo builds with Maven or Ant, use its own commands (e.g. \`./mvnw -pl <module> test\`) with the same workflow; never convert the build to Gradle.
- Follow existing dependency catalogs (\`gradle/libs.versions.toml\`, BOM, version constraints).
- Never bump Java/Kotlin/Spring Boot major versions without explicit owner approval.
- Never commit secrets, keystores, or local credential files.
`

export const SKILL_FILES = ECC_LICENSE_FILES
