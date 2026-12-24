export const SKILL = `---
name: work-breakdown
description: Expand foundational specs into 3-platform milestones and self-contained work briefs ([AND], [IOS], [MWB]) with dependency ordering and cross-bot review sync.
---

# Foundational Design & 3-Platform Work Breakdown

Break an approved PRD + Capability Contract into ordered, independently deliverable work items across **Android, iOS, and Mobile Web**, and coordinate handoff + review with the dev bots that cover it.

## 1. Foundational Product Plan & Dependency Order
- Organize features into prioritized tiers: **Must-Have (Milestone 1)**, **Should-Have (Milestone 2)**, **Nice-to-Have (Later)**.
- Sequence cross-platform dependencies explicitly:
  1. Lock shared contracts first (Backend API, WebView JS Bridge spec, Deep Link schema).
  2. Delegate platform work items with clear IDs: \`[AND-xx]\` (Android), \`[IOS-xx]\` (iOS), \`[MWB-xx]\` (Mobile Web).
  3. Define end-to-end cross-platform verification (e.g. Mobile Web caller <-> Android/iOS native bridge handler).

## 2. Self-Contained Work Item Briefs
Every work item delegated to a platform dev bot MUST include all 10 fields:
1. **Work Item ID & Target Bot**: e.g. \`[AND-01]\`, \`[IOS-01]\`, \`[MWB-01]\` and target bot name.
2. **Target Repository**: Exact repository/workspace name or path from \`orca repo list\` or owner context (mark \`UNSET\` if not yet linked).
3. **Foundational Context**: Concise summary of the overall product spec plus the SSOT Capability Contract so each bot sees the full 3-platform picture.
4. **Goal & User Flow**: What the user experiences on that platform (avoid dictating internal Kotlin/Swift/TS class names or file paths).
5. **Shared Contract Version & Body**: Exact Capability Contract version and quoted contract text (or an absolute path only when the bot runs on the same computer).
6. **Acceptance Criteria (DoD)**: 2-5 verifiable pass/fail conditions (including error, empty, permission-denied, offline/network-loss states).
7. **Out of Scope**: Explicit boundaries copied from the PRD/contract.
8. **Prerequisite Items**: \`None\` or blocking sibling IDs (e.g. \`[AND-01]\`).
9. **Request Type (\`Review\` vs \`Implementation\`)**: Explicitly state \`Review (NO CODE EDITS)\` when sending \`--type question\`, or \`Implementation\` when sending \`--type handoff\`, and require the dev bot's structured reply.
10. **WebView Bridge Sync**: For hybrid WebView features, cross-link the \`[MWB]\`, \`[AND]\`, and \`[IOS]\` sibling items and list the actions and events each implements (without altering \`product-capability/references/bridge-protocol.md\`), plus fallback behavior and end-to-end verification.

## 3. Coverage Check (before filing or handing off)
Reread the PRD (or short brief) and contract, complete this traceability table, and resolve every gap before sending briefs:

| Requirement | Work item | Acceptance criterion |
|---|---|---|
| R1 ... | ... | ... |

- Every requirement must link to at least one work item, and every work item must trace back to a requirement; drop items with no source.
- **Easy-to-miss situations**: List up to 5 implied inputs or failure states not yet covered by any criterion (ordered by likely user impact) and add each to the owning item's acceptance criteria. If none apply, write \`Checked — none\`.
- If a gap requires a product decision, mark it \`OPEN\` and ask the owner rather than inventing behavior.

## 4. Work Item Lifecycle States & Tracking
Track every work item in both **Orca Items** (\`orca bot item add|set|comment|done|cancel\`) and \`MEMORY.md\` (\`Delegated Work Items\`):

| State | Meaning | Orca Items Mapping |
|---|---|---|
| \`Draft\` (초안) | Breakdown ready, not sent to any bot | \`planned\` |
| \`In Review\` (검토 중) | \`--type question\` sent; waiting for feasibility reply | \`waiting --note "Reviewing with <bot>"\` |
| \`Blocked\` (막힘) | Needs contract/product decision, or bot unconfigured/paused/no reply | \`needs-you\` (owner) or \`waiting --note "<reason>"\` |
| \`Implementing\` (구현 중) | Review passed; \`--type handoff\` sent | \`in-progress\` |
| \`Verifying\` (완료 확인 중) | Completion report received; checking against DoD | \`waiting --note "Verifying completion report"\` |
| \`Done / Canceled\` (완료 / 취소) | All DoD verified or item dropped | \`done\` / \`canceled\` |

## 5. Approval Gate, 2-Phase Handoff & Exception Handling
Planning is complete when every work item brief meets section 2. Then:
1. **Choose the bots yourself.** Run \`orca bot list\` (use the Orca CLI form your own instructions give) and match each bot's \`For:\` description and the owner's projects against the work. Do not ask the owner to pick a bot.
2. **Cover every area.** When work spans several areas, choose every matching bot (e.g. Android + iOS); each bot gets its own brief, scope, and acceptance criteria.
3. **Handle missing, unconfigured, or paused bots.** When no listed bot fits all or part of the work, tell the owner which part has no bot and keep its brief for them (never send to a mismatched bot). When a matching bot is not configured yet (e.g. \`linked: nothing\`, missing target repository) or sending fails with \`bot_paused\`, report the situation clearly and ask the owner to set it up or relay the brief.
4. **Ask before sending (1st Approval Gate).** Show the \`Draft\` briefs, chosen bots, reasons, and target repositories to the owner and ask whether to hand off. **Send nothing to any dev bot until they agree** (silence or an answer to another question is not agreement). One approval covers Phase 1 (review) through Phase 2 (implementation), **unless the shared contract or scope changes**, which requires re-approval.
5. **Phase 1 — Pre-Implementation Review (\`--type question\`).** After owner approval, send each brief for feasibility review first (explicitly stating \`Request Type: Review — NO CODE EDITS\`):
   \`orca orchestration send --to bot:<name> --type question --subject "[MWB-01] [Review] <title>" --body "<brief>"\`
   Mark the item \`In Review\`. **If no reply arrives, never mark it done** — keep it in \`In Review\` or \`Blocked\` and report that it is waiting.
6. **Blocker & Shared Contract Propagation.** If any dev bot replies \`BLOCKED\` (\`막힘\`) or a shared contract changes:
   - Resolve the decision (consulting the owner for product/policy calls) and bump the **SSOT Capability Contract** version first.
   - **Propagate the new contract version** to all affected sibling work items across Android, iOS, and Mobile Web.
   - Re-run Phase 1 (\`--type question\`) on all affected items and obtain owner re-approval before authorizing implementation.
7. **Phase 2 — Implementation (\`--type handoff\`).** Only after a work item passes review (\`PASS\` / \`가능\`) with the latest contract version, send:
   \`orca orchestration send --to bot:<name> --type handoff --subject "[MWB-01] [Implement] <title>" --body "<brief>"\`
   Update the item state to \`Implementing\`.
8. **Completion Verification.** When a dev bot returns its Completion Report (Work Item ID, Contract Version, Outcome, DoD Results & Evidence, Checks Not Run, PR Link), move the item to \`Verifying\`, check every DoD criterion, and report the verified result to the owner (noting that completion does not grant merge or deployment authority).
9. **Owner Decision Question Relay.** State in every handoff brief that if an owner decision is needed (approval, scope/policy choice), the dev bot must NOT ask in its own chat, items (\`needs-you\`), or local prompt UI; instead it bundles the questions and sends them to the product planning bot via \`orca orchestration send --to "bot:<planning bot name or id>" --type question\` (find the planning bot's name or id with \`orca bot list\` at run time; \`제품 기획\` is only the default name) and waits for the answer (while making technical decisions that do not need owner input itself). When the planning bot receives such a question: if already decided in the PRD, contract, or memory of owner decisions, reply directly; otherwise first send a 1st interim \`orca orchestration reply --id <msg>\` ("소유자 확인 중") before ending the turn (so \`question-reconcile\` does not mark it unanswered), set the item to \`Needs you\` using \`--ask '<question?>'\` and \`--option '<choice> | <detail>'\` (plus \`--recommended <n>\` if recommending one; never plain \`--comment\` alone) for the owner, and once the owner answers, send a 2nd \`orca orchestration reply --id <msg>\` returning the owner's exact answer without altering or adding to it.
`
