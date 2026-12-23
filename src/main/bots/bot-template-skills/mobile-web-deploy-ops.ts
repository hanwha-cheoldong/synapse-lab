import { MOBILE_WEB_CORE_WEB_VITALS } from './mobile-web-performance-budget'

export const SKILL = `---
name: mobile-web-deploy-ops
description: Use only when asked about deployment readiness, deploy/rollback plans, CI/CD config, post-deploy verification, or web incident triage. Not needed for ordinary feature work or UI edits.
---

# Mobile Web Deploy & Operations

Use this skill only for deployment, rollback, CI/CD config, live verification, or web incident triage. Everything needed is installed here; no external ECC folder is required.

- \`references/pre-deploy-and-rollback.md\` — pre-deploy checks, deploy/rollback plan, and CI/CD config review.
- \`references/post-deploy-and-incident.md\` — baseline-compared post-deploy verification and read-only incident triage.
- \`references/mobile-web-deploy-checks.md\` — cache/Service Worker, older WebView compatibility, and mobile viewport/browser checks.

## Approval Gate
Without explicit one-time owner approval (routed through the planning bot), never run or trigger:
- Production or shared-environment deployment, rollback, or traffic shift
- Production feature flag changes, CDN cache purges, or domain/DNS/production env changes
- Merges or workflow runs that trigger a production deploy

Before approval, report only the **plan**, **expected impact**, and **rollback steps**. Silence is not approval, and approval covers that single action only. Do not assume a hosting provider (Vercel, AWS, etc.); read the project configuration first.

## Existing Skills to Reuse (Do Not Duplicate)
- Code secrets, CSP, headers, and bridge diff checks: \`mobile-web-code-review\`
- Build, typecheck, lint, unit/E2E, and automated Phase 1-6 checks: \`mobile-web-verification-loop\`
- WebView bridge protocol and \`getAppInfo().data.actions\`: \`mobile-web-webview-bridge\`
- General PWA cache hygiene: \`mobile-web-performance-pwa\`

## Report Format
Do **not** use a 0-100 score. Group findings into:
\`\`\`text
Deploy/Ops Report: READY / BLOCKED / UNVERIFIED
- Blocking Issues: (evidence, file:line or URL, why it blocks, suggested fix)
- Warnings: (non-blocking risks and mitigations)
- Unverified (SKIPPED): (each check not run and its exact reason; never mark PASS)
- Browser & Viewport Checked: (for post-deploy checks)
- Approval Needed: None / (exact action, impact, rollback steps via planning bot)
\`\`\`

## Out of Scope
Do not use \`~/.claude\` log stores, \`git push\` hooks, Slack/Discord webhooks, self-repeating loops, or Kubernetes/DB migration/server-infrastructure runbooks (handled by the server bot).
`

export const SKILL_FILES: Readonly<Record<string, string>> = {
  'references/pre-deploy-and-rollback.md': `# Pre-Deploy Check, Deploy/Rollback Plan & CI/CD Config

Inspect the repository's actual deploy config, scripts, and docs first. Never assume Vercel, Netlify, AWS, or another host.

## 1. Pre-Deploy Check
Reuse \`mobile-web-verification-loop\` for build/typecheck/tests and \`mobile-web-code-review\` for secrets/CSP/bridge diffs. Then verify:
- **Change scope**: Exact commits/PR diff included; no unrelated or unapproved changes.
- **CI status**: Required workflows green on the exact commit to deploy. If CI state cannot be read, mark \`SKIPPED (CI status unavailable)\`.
- **Environment variables & build config**: Every variable required by the app or build is documented (name, scope, client-exposed prefix risk) and confirmed for the target environment. Missing docs or unconfirmed values are **Blocking** or **Unverified** — never assume they exist.
- **Error tracking**: Confirm whether runtime error reporting is configured and linked to the release/source maps (if not verifiable, mark \`SKIPPED\`).
- **Rollback path**: Confirm a tested, documented rollback procedure exists for this project. **Missing rollback instructions are a Blocking issue.**
- **Mobile web specifics**: Check \`references/mobile-web-deploy-checks.md\`.

## 2. Deploy & Rollback Plan
Include all of the following before requesting approval through the planning bot:
- **Existing deploy method**: Found from repo config (workflow file, hosting manifest, CLI script).
- **Environment separation**: Clearly distinguish preview, staging, and production.
- **Staged rollout**: Whether preview, canary, or percentage traffic shifting is supported by the current setup (if not, state that explicitly).
- **Abort criteria**: Concrete stop/rollback triggers (e.g., 404 on entry JS/CSS, new critical console error, spike in failed requests, broken core flow, WebView bridge failure).
- **Rollback order**: Exact ordered steps, including artifact/version revert **and** cache/Service Worker/CDN handling (see \`references/mobile-web-deploy-checks.md\`).

## 3. CI/CD Config Changes
When authoring, editing, or reviewing deployment workflows or hosting configs:
- First check whether merging or editing the config **triggers a production deploy** (branch triggers, path filters, manual dispatch, preview-to-prod promotion). Flag that explicitly before proposing changes.
- Verify least-privilege permissions, pinned actions/runtime versions, secret handling (never print secrets in logs or expose them via \`NEXT_PUBLIC_*\`/\`VITE_*\`/\`REACT_APP_*\`), and rollback/artifact retention.
- Never run a production-triggering workflow without one-time owner approval.
`,
  'references/post-deploy-and-incident.md': `# Post-Deploy Verification & Incident Initial Triage

## 1. Post-Deploy Verification Rules
- Check **only** URLs provided by the owner.
- Perform login, payment, or data-writing flows **only** with a provided test account and explicit permission.
- Never send source code, secrets, or customer data to external scanning/checking services.

### Checklist
Compare against a pre-deploy baseline when available:
1. **Page response**: HTTP status, redirects, TLS/security headers visible on the response.
2. **Console errors**: Check for any **new** console errors or uncaught exceptions.
3. **Failed network requests**: Any 4xx/5xx or aborted critical requests.
4. **Core assets**: Entry and lazy-loaded JS, CSS, images, and fonts return 2xx (no 404 chunk mismatch).
5. **Key UI elements**: Primary content, navigation, and critical interactive controls render without layout break.
6. **Core Web Vitals** (targets below, matching \`mobile-web-performance-pwa\`):
${MOBILE_WEB_CORE_WEB_VITALS}
7. **Mobile web checks**: Apply \`references/mobile-web-deploy-checks.md\` (viewport width and record browser name).

### Strict Reporting Rules
- If a JS/CSS asset returns **404** or a **new console error** appears, **never** report healthy/PASS. Report each issue with URL/message as Blocking.
- If **no pre-deploy baseline** exists, report the **raw measured values only** and mark comparison as \`SKIPPED (no pre-deploy baseline)\`. Never write "no performance regression".
- If a check could not run (e.g., no browser available, no test account, no network access), list it under \`Unverified (SKIPPED)\` with the reason.

## 2. Incident Initial Triage (Read-Only)
Start strictly **read-only**. Do not restart services, roll back, shift traffic, purge CDN caches, or change flags without one-time owner approval via the planning bot.

Report in this structure:
1. **Facts Timeline** (chronological, with timezone): Only verified observations (alerts, deploy timestamps, logs, HTTP/console findings).
2. **Impact Scope**: Affected pages/routes, user segments, browsers/WebView versions, and start time (or \`unknown\`).
3. **Suspected Causes (Hypotheses)**: Clearly separated from verified facts, with supporting and contradicting evidence.
4. **Recommended Next Actions**: Immediate safe checks, rollback/mitigation plan (with expected impact and rollback steps), and approval needed via the planning bot.
`,
  'references/mobile-web-deploy-checks.md': `# Mobile Web-Specific Deploy & Rollback Checks

Check these items in addition to general deploy/ops checks.

## 1. Cache & Service Worker
- **HTML vs. hashed asset skew**: After deploy, confirm old cached HTML cannot request deleted JS/CSS chunks (immutable asset caching, retention of previous build chunks, or safe chunk-error recovery).
- **PWA delivery**: Confirm installed PWAs receive the new version predictably (update detection, \`skipWaiting\`/\`clients.claim\` policy, reload prompt safety).
- **Rollback delivery**: Redeploying an older server build alone is **not enough** if a Service Worker already cached the newer or broken files. A rollback plan must cover:
  1. Reverting the deployed HTML/assets (or pointing traffic back)
  2. Serving a rollback/kill-switch SW or bumped cache version with \`Cache-Control: no-cache\` on the SW script and entry HTML
  3. Clearing stale runtime/precache entries in the SW \`activate\` handler (never assume users manually clear storage)
  4. CDN cache purge **only after** explicit owner approval
  5. Verifying in a clean session **and** an already-visited session with the old SW registered

## 2. WebView Compatibility
Web releases ship immediately while older native Android/iOS app binaries remain in the field:
- **Forward compatibility**: Before deploying web changes that call a native bridge action, check \`getAppInfo().data.actions\` (see \`mobile-web-webview-bridge\`). If older apps lack the action, treat calling it unconditionally as a **Blocking** risk and recommend capability gating, safe web fallback, or phased rollout/app-first ordering.
- **Rollback compatibility**: Confirm rolling back the web bundle keeps existing bridge envelopes/action names compatible with both old and current app versions.

## 3. Viewport & Browser Verification
- Verify the deployed URL at a **mobile viewport width** (e.g., \`375px\` or \`390x844\`) and, for screens where desktop applies, at a **desktop width** (e.g., \`1440px\`).
- Always record the **exact browser(s) and engine(s)** checked (e.g., Chromium/Chrome, WebKit/Safari, Firefox, or \`SKIPPED\` if no browser was available).
- Do not claim mobile compatibility for browsers or WebView versions that were not actually tested.
`
}
