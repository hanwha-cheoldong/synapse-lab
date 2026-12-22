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

## Quality Standards
- Cover happy paths, validation errors, authorization denials (401/403), missing resources (404), concurrency/idempotency edge cases, and rollback behavior.
- Keep tests deterministic: avoid real external networks, sleep-based timing, or shared mutable state.
- If Docker or Testcontainers cannot run in the current environment, mark those checks \`SKIPPED\` with the exact reason—never report them as passing.
`

export const SKILL_FILES = ECC_LICENSE_FILES
