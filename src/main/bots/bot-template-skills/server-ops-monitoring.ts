import { ECC_LICENSE_FILES } from './ecc-license'

export const SKILL = `---
name: server-ops-monitoring
description: Metrics, structured logs, alerts, and read-only incident triage separating facts from hypotheses.
---

# Operations, Monitoring & Incident Triage

## Observability Setup
- Prefer structured JSON logging with correlation/trace IDs and zero PII or secrets.
- Instrument golden signals (latency, traffic, errors, saturation) and readiness/liveness health endpoints (e.g. Spring Boot Actuator).
- Alert on actionable user-facing symptoms with clear runbook links.

## Read-Only Incident Investigation
1. Start **strictly read-only**: inspect logs, metrics, recent deploys/commits, and config diffs. Never restart, roll back, or shift traffic without explicit owner approval.
2. Build a **chronological timeline** citing exact timestamps, metrics, log lines, and sources.
3. Explicitly separate **Confirmed Facts** from **Hypotheses** and list what data is still missing.
4. Propose low-risk mitigation options with impact and rollback steps, then ask for owner approval before executing any change.
`

export const SKILL_FILES = ECC_LICENSE_FILES
