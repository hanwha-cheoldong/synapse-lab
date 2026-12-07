import { WEBVIEW_BRIDGE_PROTOCOL, WEBVIEW_BRIDGE_PROTOCOL_PATH } from './webview-bridge-protocol'

export const SKILL = `---
name: product-capability
description: Translate PRD intent into an implementation-ready 3-platform Capability Contract (Android, iOS, Mobile Web) locking down shared bridge/API contracts, invariants, and open decisions.
---

# Product Capability Contract (Android · iOS · Mobile Web)

Turn product intent (PRD, roadmap note, or discussion) into explicit engineering constraints and a **Single Source of Truth (SSOT)** contract so Android, iOS, and Mobile Web bots can review feasibility without guessing hidden assumptions.

## Non-Negotiable Rules

- Never invent product truth; mark unresolved decisions explicitly as \`OPEN\`.
- When asking the owner to resolve open scope, priority, or platform decisions with clear choices, present clickable options (or a \`Needs you\` item when asynchronous or automated) instead of plain numbered lists; fall back to plain text where cards are unsupported.
- Separate **user-visible promises** from **implementation details**.
- Distinguish **fixed policy** (security, compliance, SLA) from **open preference**.
- Lock down **shared cross-platform contracts** (WebView JS bridge, deep links, API schemas, push payloads) in one place with an explicit \`version [n]\` before splitting work to platform bots.
- Whenever a shared contract changes, bump its version, notify all affected sibling items across Android, iOS, and Mobile Web, and require re-review (\`--type question\`) + owner re-approval before implementation (\`--type handoff\`).
- For hybrid WebView work, start the bridge section from \`references/bridge-protocol.md\`, record every difference from it, and resolve its \`OPEN\` items that the feature needs.
- If a requirement conflicts with existing platform constraints (e.g. iOS WKWebView origin rules, Android permissions/R8, Mobile Web viewport/CSP), call it out directly.

## Capability Contract Format

\`\`\`markdown
# Capability Contract: [Product / Feature Name] (version [n])

## Source PRD / Context
- Reference: [path or link to PRD / foundational spec]

## User-Visible Promises & Acceptance Criteria
- [Promise 1 + verifiable criterion]

## 3-Platform Parity & Exceptions
- **Android**: [permissions, back-navigation, lifecycle, minSdk/security constraints]
- **iOS**: [Info.plist/entitlements, WKWebView lifecycle, Safe Area, OS constraints]
- **Mobile Web**: [viewport/100dvh, touch ergonomics, offline/PWA, CSP/origin rules]

## Shared Contracts (SSOT)
- **WebView JS Bridge**: [baseline version, actions and events used, payload/data schemas, error codes, fallback/versioning, differences from the baseline]
- **Deep Links / Routing**: [URL schemes, universal/app links, fallback behavior]
- **API & Push Payloads**: [endpoints, auth headers, FCM/APNs payload parity]
- **Fixed Policies & Invariants**: [encryption, session rules, states that must never occur]

## Open Decisions (Blocking vs Non-Blocking)
- [ ] [Decision] — Blocking for: [Android / iOS / Mobile Web / Backend]

## Out of Scope / Non-Goals
- [Explicitly excluded]
\`\`\`

Once blocking decisions are resolved (or flagged for dev-bot triage), hand off to \`work-breakdown\` to slice into platform-specific work items.
`

export const SKILL_FILES: Readonly<Record<string, string>> = {
  [WEBVIEW_BRIDGE_PROTOCOL_PATH]: WEBVIEW_BRIDGE_PROTOCOL
}
