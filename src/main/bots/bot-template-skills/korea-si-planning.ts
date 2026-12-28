import { KOREA_SI_CLIENT_FINANCE, KOREA_SI_CLIENT_PUBLIC } from './korea-si'
import { KOREA_SI_CHECKLIST_NOTE, koreaSiSourceGate } from './korea-si-common'

export const SKILL = `---
name: korea-si-planning
description: Korean SI/SM planning rules — client permission for AI, contract scope and change requests, requirement tracing, audit and app-verification schedule, finance and public-sector constraints, and what to pass to dev and design bots. Load when the client is a Korean financial or public institution, or the work is a contracted SI/SM project.
---

# Korean SI Planning Rules

${KOREA_SI_CHECKLIST_NOTE} Do not apply this to the owner's own products or ordinary projects.

## 1. Before Opening Client Material
RFPs, requirement lists, and statements of work count as client material.
${koreaSiSourceGate('Ask the owner; if you cannot reach them, say why you are blocked, and stop.')}

Then read what applies: financial company → \`references/finance.md\`; government or public institution → \`references/public.md\`.

## 2. Scope and Requirements
- Base scope on the contract, RFP, statement of work, and agreed requirement list. Keep their requirement IDs and wording, and name the source of each item.
- Separate **contracted**, **change request**, and **unclear**. Do not add a new wish to the plan as if it were contracted; describe its effect on schedule, cost, and deliverables, and leave the contract decision to the owner and client (check the contract's change procedure).
- Give each requirement a checkable acceptance condition, plus performance, security, accessibility, data migration, and operation needs. Unknowns stay \`TBD\` with who must answer.
- Keep requirement ID → screen ID → work item → test case linked.

## 3. Constraints to Settle Before Work Is Split
- Development location, closed network, allowed tools and libraries, and approval time for bringing them in
- Personal data collected, purpose, legal basis, masking, retention, and test data (made-up data by default)
- Client-mandated modules: security keypad, app protection, certificates, SSO, e-signature
- Supported OS versions, browsers, and devices; accessibility standard; app-store account owner
- Who approves, tests, and releases. In finance, the program's developer does not apply it to production.

## 4. Schedule and Deliverables
- Put these in the plan as separate steps with owners: library approval, secure-coding check, accessibility check, audit and corrections, security review, app verification, store review, client acceptance test, handover and training.
- Do not invent durations. Use a dated source or \`TBD\`, and leave room for one rejection and resubmission.
- List the deliverables each change affects, using the client's templates. Never invent a result, approver, or signature.

## 5. Handoff to Dev and Design Bots
Every brief states: the AI permission record (who at the client, scope, date), sector, requirement and screen IDs, closed-network limits, data rules, mandated modules, affected deliverables, and "load your Korean SI skill (\`korea-si\`, or \`server-korea-si\` for the server bot) first". If permission is missing, do not hand off work that needs client material.
`

export const SKILL_FILES: Readonly<Record<string, string>> = {
  'references/finance.md': KOREA_SI_CLIENT_FINANCE,
  'references/public.md': `${KOREA_SI_CLIENT_PUBLIC}
## Planning Dates
For administrative-use apps on the shared mobile platform, the support center answers within 14 days of receipt and may extend by up to 14 days; a rejected app is re-submitted within 30 days (모바일 전자정부 서비스 관리 지침 제8, 9조). Confirm whether the project falls under this, and ask the client for other lead times.
`
}
