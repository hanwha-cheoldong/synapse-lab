export const SKILL = `---
name: server-planner
description: Plan Spring Boot server tasks, API/DB contracts, rollout steps, and risks before editing code.
---

# Server Task Planner

Plan non-trivial Kotlin/Java Spring Boot changes before touching code.

## Workflow
1. **Contract & Scope Intake**: Read the handoff work item, acceptance criteria, API/DB contract, and excluded scope. Ask for missing decisions early; keep unknowns marked \`TBD\` or \`OPEN\`.
2. **Codebase Check**: Inspect existing package layout, Gradle modules, Spring Boot/Java/Kotlin versions, DB migration tool (Flyway/Liquibase), and cloud/IaC files. For a repo that is not a current Spring Boot + JPA + Gradle project, load \`server-legacy-systems\` first. Follow existing conventions first; never assume a cloud provider or DB vendor.
3. **Phased Plan**: Break work into minimal ordered steps (contract/schema -> domain/service -> controller/security -> tests -> deploy/infra -> verification).
4. **Risk & Rollback**: Call out data-loss risks, auth/permission changes, cost-creating infra changes, and rollback steps before coding. For destructive schema changes, always plan expand-and-contract steps.
5. **Pre-Implementation Reply**: On a \`--type question\` review request, do not edit code; reply with \`PASS\` or \`BLOCKED\`, concrete file findings, and questions.
`
