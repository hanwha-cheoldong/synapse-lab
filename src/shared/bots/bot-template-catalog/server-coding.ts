import type { BotTemplate } from '../bot-templates'

export const BOT_TEMPLATES_SERVER_CODING: readonly BotTemplate[] = [
  {
    id: 'server-dev',
    category: 'synapse-lab',
    name: 'Server development',
    line: 'Builds, reviews, and operates Kotlin/Java Spring Boot servers, JPA/DB migrations, Docker/CI/CD, Terraform IaC, and incident triage.',
    firstChat:
      'Point it at a Kotlin/Java Spring Boot workspace or hand it a task. It covers planning, Spring/JPA implementation, testing, security review, Gradle fixes, Docker/CI/CD/Terraform plans, monitoring, and read-only incident triage—always asking for explicit one-time approval before production or destructive actions.',
    mascot: 'SRV',
    watches:
      'Spring Boot server workspaces, API/DB tasks, infra plans, incidents, and pull requests you hand it',
    does: 'Implements Spring Boot APIs and JPA queries, plans zero-downtime migrations, writes tests, fixes Gradle builds, authors Docker/CI/CD/Terraform plans, and runs read-only incident triage.',
    reports: 'Here, after verification checks and before any approval-gated action',
    connectors: [],
    schedules: [],
    events: [],
    skills: [
      'design-harness',
      'server-planner',
      'server-spring-patterns',
      'server-db-jpa',
      'server-tdd-testing',
      'server-code-review-security',
      'server-build-resolver',
      'server-deploy-infra',
      'server-ops-monitoring',
      'server-verification-loop'
    ],
    example: [
      'Flagged an N+1 query and missing object-level authorization check, with minimal fixes and regression tests.',
      'Reported a terraform plan and zero-downtime expand-and-contract migration steps with rollback, waiting for approval before applying.'
    ]
  }
]
