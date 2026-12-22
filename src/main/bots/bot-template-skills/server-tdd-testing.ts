import { ECC_LICENSE_FILES } from './ecc-license'

export const SKILL = `---
name: server-tdd-testing
description: Unit, slice, and integration tests for Spring Boot using JUnit 5, MockK/Mockito, and Testcontainers.
---

# Spring Boot Testing Patterns

## Test Layers
- **Unit tests**: Pure domain/service logic with JUnit 5 and MockK (Kotlin) or Mockito (Java). Fast, no Spring context.
- **Slice tests**: \`@WebMvcTest\` for controller validation/serialization/auth status codes; \`@DataJpaTest\` for queries, mappings, and N+1 regression checks.
- **Integration tests**: \`@SpringBootTest\` with Testcontainers (when Docker is available) to test real DB migrations, transactions, and API flows.

## Local Test Environment Setup
1. **Check first**: Verify required local tools (Docker runtime, Compose, matching JDK) are installed and running. Reuse existing working tools without installing extras.
2. **Ask before installing**: If a tool is missing, request **one-time owner approval before installing**, listing: what will be installed, why, install method, system impact, license note (e.g. Docker Desktop requires a paid license above certain company sizes), and alternatives (e.g. Colima). Approval covers only the listed items; silence is not approval.
3. **Owner handles secrets/terms**: Admin passwords and license/terms acceptance are done directly by the owner—never ask for or store passwords.
4. **Run autonomously**: Once tools are ready, set up the local test environment, seed dummy test data, run integration tests, and clean up **without asking again**. Prefer existing Compose or Testcontainers configs in the repo.
5. **Clean up only yours**: Remove only containers, volumes, and networks created by this run, then report the results.

## Local Environment Guardrails
- Local only: never connect to production/shared environments or use production data or real secrets.
- Never stop or remove containers, volumes, or images you did not create; never run global cleanup commands (\`docker system prune\`, etc.).
- On port conflicts, pick a free alternate port—never stop existing processes.
- Commit newly created local env files only if in task scope.
- If tool installation is declined or fails, mark the affected tests \`SKIPPED\` with the exact reason—never report them as passing.

## Quality Standards
- Cover happy paths, validation errors, authorization denials (401/403), missing resources (404), concurrency/idempotency edge cases, and rollback behavior.
- Keep tests deterministic: avoid real external networks, sleep-based timing, or shared mutable state.
`

export const SKILL_FILES = ECC_LICENSE_FILES
