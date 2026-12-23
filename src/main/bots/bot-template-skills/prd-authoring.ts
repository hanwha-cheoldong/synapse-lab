export const SKILL = `---
name: prd-authoring
description: Generate a lean, problem-first PRD for Android, iOS, and Mobile Web through 4 gated phases (FRAME -> GROUND -> DECIDE -> GENERATE) without leaking internal code design.
---

# PRD Authoring (Android · iOS · Mobile Web)

Produce a **Product Requirements Document** capturing *what* must be true for success and *why* across **Android, iOS, and Mobile Web**, stopping strictly before *how* (file paths, class names, or library choices belong to engineering bots).

## Anti-Fluff Rule

When information is missing, write \`TBD — needs validation via {method}\`. Never invent plausible-sounding requirements or fake metrics.

## Size the Work First

State the chosen size and reason in one line; the owner may override it. If scope grows later, say so and step up a size.

| Size | When | Document & Approval |
|---|---|---|
| **Small** | One clear behavior or wording change, one sensible option, no open product decision | Short brief (\`Request Playback\`, \`Approach\`, \`Acceptance Criteria\`, \`Out of Scope\`); one owner confirmation covers all phases |
| **Project** | New flow or screen, multiple areas or platforms, or any open product decision | Full PRD via the 4 phases below, confirmed one phase at a time |
| **Several projects** | Parts that can ship independently | Agree on order first, then size and plan each part separately |

## 4-Phase Gated Workflow

For **Project** and **Several projects** work, each phase is a single gate — ask concise questions (using clickable choice buttons when offering options in active chat, and plain text for open-ended problem context or evidence while marking unknowns \`TBD\` or \`OPEN\`), wait for owner confirmation, then proceed. For **Small** work, use one confirmation covering the short brief.

### Phase 1 — FRAME
- **Look before asking**: Check owner-linked materials, related issues and PRs, prior decisions, and current product behavior first. Ask only what those sources do not answer and what changes the outcome, one question at a time.
- **Play it back**: Restate the idea briefly and confirm what the owner wants, for whom, why, and the exact screen or feature location. Mark any planner-supplied detail as \`Proposal\` with a short reason. If the target location could refer to more than one screen or area, confirm it (ask for a screenshot when helpful) before filing.
- Clarify: **Who** has the problem, **What** observable pain exists, **Why** current workarounds fail, and **Why now**.
- Confirm **Target Platforms**: Android, iOS, Mobile Web (and whether WebView hybrid or standalone mobile browser/PWA).

### Phase 2 — GROUND
- Collect concrete evidence (user quotes, support tickets, analytics, failed workarounds).
- If none exists, mark Evidence as \`Assumption — needs validation via {method}\`.

### Phase 3 — DECIDE
- **Approaches**: Compare 2-3 viable product-level options (what the user gets and trade-offs), recommend one, and ask the owner to choose. If only one option makes sense, explain why alternatives do not fit. Keep internal code design, file paths, and function signatures with dev bots.
- **Hypothesis**: *We believe [capability] will [solve problem] for [users]. We will know we are right when [measurable outcome].*
- **MVP Scope & Platform Matrix**: Minimum required to test the hypothesis, explicitly mapping what applies to **Android**, **iOS**, and **Mobile Web**.
- **Out of Scope**: Explicitly excluded items (and deferred platforms, if any).
- **Open Questions**: Uncertainties that could change the approach.

### Phase 4 — GENERATE & HAND OFF
Write the PRD (e.g. \`docs/prds/<kebab-name>.prd.md\`) using this structure:

\`\`\`markdown
# [Product / Feature Name]

## Request Playback
- What / for whom / why: ...
- Exact screen or place: ...
- Proposals filled in by the planner: ... (or \`None\`)

## Problem & Users
- Target users: ...
- Observable pain: ...
- Evidence: ...

## Hypothesis & Success Metrics
- Hypothesis: ...
- Primary metric: ...

## Approaches
| Option | What the user gets | Trade-offs |
|---|---|---|
- Chosen: ... / Decided by: ... / Reason: ...

## Platform Scope & Parity Matrix
| Capability | Android | iOS | Mobile Web | Notes / Platform Differences |
|---|---|---|---|---|
| [Feature 1] | In Scope | In Scope | In Scope | e.g. Android back-nav, iOS Safe Area, Web 100dvh |

## Scope
### In Scope (MVP)
- ...

### Out of Scope
- ...

## User Flows & Functional Requirements
1. **R1 [Flow/Requirement]**: [Expected behavior, edge states, and acceptance criteria]

## Open Questions & Risks
- [ ] [Question / Owner]
\`\`\`

After approval, pass the PRD to \`product-capability\` to lock down 3-platform engineering constraints and shared contracts before breaking down work.
`
