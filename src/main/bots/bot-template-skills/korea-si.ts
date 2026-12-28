import {
  KOREA_SI_CHECKLIST_NOTE,
  KOREA_SI_CLOSED_NETWORK_RULES,
  KOREA_SI_DATA_RULES,
  KOREA_SI_DELIVERABLE_RULES,
  KOREA_SI_SOURCE_GATE
} from './korea-si-common'

export const KOREA_SI_CLIENT_FINANCE = `# Finance — App, Web, and Screens

Source: 전자금융감독규정 (in force 2026-12-17), checked on law.go.kr 2026-12-24. Re-check the current text before relying on it.

- **Transport** (제34조): e-finance transactions use encrypted communication. Never relax TLS or certificate checks, even in a test build that could ship.
- **Integrity** (제34조): the institution provides a way to verify that its transaction program was not tampered with. Do not remove or bypass the app-protection module. Root/jailbreak, screen-capture, and overlay policies come from the client's security requirements; ask for them.
- **Authentication** (제34조의2): the method matches the type and risk of the transaction. Never drop a step to shorten a flow without the client's decision.
- **Passwords** (제34조의3): the user enters them directly on a secure device or input; wrong entries are counted across all transactions that share the password, and exceeding the limit stops them until identity is verified; changing a password requires identity verification. Design screens for the error count, the locked state, and recovery. The server decides the count and lock, not the client.
- **Test data** (제13조): user information must not be used in tests; if unavoidable it is transformed first and deleted right after.
- **Network** (제15조): development terminals may be separated from the internet. The institution decides whether AI tools are allowed.
- **Money**: do not calculate final amounts, fees, or limits in the client. Show amount, recipient, and fee before confirming, and make double taps and retries safe.
- New services may need a security review (제36조): flag it to the owner.
`

export const KOREA_SI_CLIENT_PUBLIC = `# Public Sector — App, Web, and Screens

Checked against law.go.kr on 2026-12-24. Re-check the current text before relying on it.

## Which rules apply
- **Websites** (전자정부 웹사이트 품질관리 지침, in force 2025-06-25): equal service across browsers and mobile devices, web standards, accessibility. Institutions follow the 디지털 정부서비스 UI/UX 가이드라인 (KRDS) unless there is a special reason (제7조).
- **Mobile services** (모바일 전자정부 서비스 관리 지침, in force 2026-05-12): 제5조 lists the guidelines to follow, including secure coding, app source-code verification, accessibility, and the app-permission privacy guide. Administrative-use apps are verified by the support center before distribution, and changes are verified again (제7, 11조). Public apps are published in stores under the institution's own name (제20조). Leave time for verification in the plan and ask the client for the current checklist.
- **Secure coding** (정보시스템 구축·운영 지침 제50조): maintenance work covers all changed design deliverables and source. On the client side check at least: hardcoded secrets, weak encryption, certificate validation, insecure local storage, WebView or bridge exposure, unvalidated deep links and redirects, XSS, leftover debug code, and error details shown to users.
- **App permissions**: request only what a feature needs, at the time of use, separate required from optional, and keep the app usable when an optional one is refused.

## Accessibility (KWCAG 2.2)
Check on the real screen; automated tools find only part of it.
- Text alternatives, captions, table structure, reading order; nothing conveyed by color alone; text contrast 4.5:1 or higher
- Everything works by keyboard with visible focus; controls large enough to operate; time limits can be extended; moving content can be stopped
- Skip link, page title, clear link text; drag or multi-finger gestures and motion have a single-pointer alternative; the visible label is part of the accessible name
- Page language set; no unexpected change on focus or input; errors explained with how to fix them; labels on inputs; login does not depend on a memory or puzzle test alone; information already entered is not asked for again
- Native apps: apply the same intent with TalkBack or VoiceOver and large text, and ask the client which mobile accessibility standard is audited.

## KRDS
- For a public client, KRDS and the approved design come before any other style reference, including default design samples. Say so in the design or review result. Use the current tokens, components, and patterns from www.krds.go.kr; do not recall values from memory. If you cannot look one up, write \`확인 필요\`.
- Record each deviation with its reason. Check KRDS terms before copying its code or images.
- Prefer plain Korean in labels and errors, and keep the wording the same across screens.
`

export const SKILL = `---
name: korea-si
description: Korean SI/SM project rules for app, web, desktop, and design work — client source and screen-data permission, customer data, closed networks, audit deliverables, finance and public-sector rules, KWCAG 2.2, KRDS. Load when the client is a Korean financial or public institution, or the work is a contracted SI/SM project.
---

# Korean SI Project Rules (Client and Design)

${KOREA_SI_CHECKLIST_NOTE} Do not apply this to the owner's own products or ordinary projects.

## 1. Before Opening Client Material
${KOREA_SI_SOURCE_GATE}

Then identify the sector and read only what applies:
- Bank, insurer, card, securities, or e-finance company → \`references/finance.md\`
- Government or public institution → \`references/public.md\`

## 2. Data
${KOREA_SI_DATA_RULES}
- Keep personal data, tokens, and account numbers out of logs, URLs, local storage, clipboard, notifications, app-switcher previews, crash reports, and analytics. Show identifiers masked, following the client's masking rule.
- Screens you share with other bots or attach to reports show made-up data and stay within the allowed scope.

## 3. Closed Network and Delivery
${KOREA_SI_CLOSED_NETWORK_RULES}
- No web font, map, or analytics service from outside unless approved: bundle assets locally.
- Client-mandated modules (security keypad, app protection, certificates, SSO, e-signature) follow the vendor manual. Never guess an API, stub one out silently, or disable one to make a build or test pass.
- Never commit signing keys, keystores, or vendor license files. Hand over the change list, checks, and rollback steps; someone else at the client may do the release.

## 4. Deliverables
${KOREA_SI_DELIVERABLE_RULES}
- When a screen or flow changes, include the screen design and user guide in that list.
`

export const SKILL_FILES: Readonly<Record<string, string>> = {
  'references/finance.md': KOREA_SI_CLIENT_FINANCE,
  'references/public.md': KOREA_SI_CLIENT_PUBLIC
}
