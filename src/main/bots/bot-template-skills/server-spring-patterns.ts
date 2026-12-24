import { ECC_LICENSE_FILES } from './ecc-license'

export const SKILL = `---
name: server-spring-patterns
description: Kotlin/Java Spring Boot layering, REST API design, error handling, validation, and transactions.
---

# Spring Boot Implementation Patterns

Follow the repository's existing Kotlin or Java style and Spring Boot conventions.

## Architecture & Layering
- Keep controllers thin: validate request DTOs (\`@Valid\`), delegate to services, return explicit response DTOs (never expose JPA entities directly).
- Place business logic and transaction boundaries (\`@Transactional\`, \`@Transactional(readOnly = true)\` on reads) in the service layer.
- Avoid field injection; use constructor injection.
- Handle cross-cutting errors in a centralized \`@RestControllerAdvice\` returning consistent error envelopes (e.g. ProblemDetail/RFC 9457 or repo convention) without leaking stack traces or internal SQL.

## API Design
- Use resource-oriented paths, proper HTTP status codes, and bounded pagination on list endpoints.
- Enforce idempotency on retried write operations where required.
- Never silently swallow exceptions or return 200 OK for failures.
`

export const SKILL_FILES = ECC_LICENSE_FILES
