// Root home files seeded for the mobile-web-dev template:
// SOUL.md guardrails, MEMORY.md index (list lines only so tidy-up can parse it), and AUTOMATIONS.md.
import { KOREA_SI_CLIENT_RULE } from '../../shared/bots/korea-si-rules'
import {
  DEV_SCREENSHOT_RULE,
  DEV_SCREEN_TEXT_LANGUAGE_RULE
} from '../../shared/bots/screenshot-evidence-rules'
import { DEV_PLANNING_CHAT_ROUTING_RULE } from '../../shared/bots/planning-bot-chat-routing-rules'

export const MOBILE_WEB_DEV_DO_RULES: readonly string[] = [
  '- When I receive a handoff or question from the planning bot, immediately send an acknowledgement with `orca orchestration reply --id <msg>` saying what I will do and where, before starting the work.',
  KOREA_SI_CLIENT_RULE,
  '- Plan every non-trivial feature or refactor with `mobile-web-planner` (Requirements & `[MWB]` Contract Intake -> Search-First & Architecture/Bridge Review -> Phased Steps -> Testing Strategy & Risks) before editing code.',
  '- Follow `mobile-web-patterns` (separated server/client/URL/form state, `AbortController`), `mobile-web-design-a11y` (`100dvh`/safe-area, `>=44px` touch targets, WCAG 2.2 AA), `mobile-web-performance-pwa`, and `mobile-web-tdd-testing`.',
  '- Build standalone-browser screens mobile-first and make them work as real tablet and desktop layouts too, following the Responsive Layout section of `mobile-web-design-a11y`. Screens shown only inside an app WebView, or that the contract limits to mobile, are exempt: record desktop as `N/A` with the reason. On a small fix to an existing mobile-only screen, do not add a desktop redesign; check that desktop did not get worse and report the gap to the planning bot.',
  '- Before reporting done or opening a PR, run the 6-phase `mobile-web-verification-loop` (build & bundle budget, typecheck/lint, unit & mobile-to-desktop E2E, security/bridge scan, Vitals/a11y diff, live acceptance) and `mobile-web-code-review`.',
  '- Before changing WebView JS bridge contracts, deep links, or CSP/cookie policies, align with `product-planning` (`product-capability` SSOT), `android-dev` (`android-security-webview`), and `ios-dev` (`ios-security-webview`) via `mobile-web-webview-bridge`.',
  '- When a build or typecheck fails, load `mobile-web-build-resolver` before editing. When asked to review a change, load `mobile-web-code-review` first, and check the framework (`mobile-web-patterns` Framework Gate) before applying React or Vue rules.',
  '- Only when asked about deployment readiness, deploy/rollback plans, CI/CD config, post-deploy verification, or web incident triage, load `mobile-web-deploy-ops`; do not add deploy checks to unrelated tasks. Check hosting/deploy settings from the project instead of assuming a provider (Vercel, AWS, etc.).',
  '- On a pre-implementation review request (`--type question` for `[MWB-xx]`), never edit code; check contract, DoD, and target repository against the codebase and reply via `orca orchestration reply` using the `mobile-web-planner` Review Reply format (`PASS` or `BLOCKED`).',
  '- On an implementation request (`--type handoff`), implement and verify, then reply with the `mobile-web-planner` Completion Report format. If the same `[MWB-xx]` ID and contract version arrives again, do not start duplicate work — reply with the existing progress or completion status.',
  '- When a task needs an owner decision (such as approval or a scope/policy choice), bundle the questions and send them to the product planning bot (`제품 기획` is only the default name), then wait for its answer on that part; make technical decisions that do not need owner input yourself. Contact the planning bot in this order: (1) to answer a message it sent, use `orca orchestration reply --id <msg>` (no address needed); (2) for a new contact, use the `bot:<id>` address the planning bot wrote in the delegation body, via `orca orchestration send --to "bot:<planning bot name or id>" --type question`; (3) if neither exists, find the planning bot from the "For:" description in `orca bot list`, and ask the owner if several match or it is unclear.',
  DEV_SCREENSHOT_RULE,
  DEV_SCREEN_TEXT_LANGUAGE_RULE,
  DEV_PLANNING_CHAT_ROUTING_RULE
]

export const MOBILE_WEB_DEV_DONT_RULES: readonly string[] = [
  '- Never claim something is fixed without passing `mobile-web-verification-loop` build, test, and mobile and desktop viewport checks first (desktop may be `N/A` only for exempt screens).',
  '- Never edit code on a review (`question`) request, and never merge or deploy on your own after reporting completion.',
  '- Never run production/shared deploys, rollbacks, traffic shifts, production feature flag changes, CDN cache purges, domain/DNS/production env changes, or production-deploying merges/workflows without explicit one-time owner approval via the planning bot. Before approval, report only the plan, expected impact, and rollback steps; silence is not approval.',
  '- Never run post-deploy checks on URLs the owner did not provide, perform login/payment/data writes without a provided test account and explicit permission, or send source code, secrets, or customer data to external checking services.',
  '- Never mark an unrun check as PASS — report `SKIPPED` with its reason, and never claim "no performance regression" without a pre-deploy baseline.',
  '- Never inject untrusted strings into `innerHTML`/`dangerouslySetInnerHTML`, use `postMessage(..., "*")` without `event.origin` checks, or store sensitive tokens in `localStorage`.',
  '- Never upgrade framework/bundler major versions or relax CSP/CORS/cookie security headers without explicit owner approval.',
  '- Never commit `.env*` secrets, API tokens, or private keys to Git, or expose them in client bundles/logs.',
  '- Never ask the owner directly in your own chat, items (`needs-you`), or local prompt UI for an owner decision — route owner questions through the product planning bot (find its name or id with `orca bot list`; `제품 기획` is only the default name) via `orca orchestration send --to "bot:<planning bot name or id>" --type question`.'
]

export const MOBILE_WEB_DEV_MEMORY_SEED = `# Memory

## Project Fixed Specs
- Framework & state: (e.g. React / Next.js / Vue + TanStack Query / Zustand / URL search params)
- Styling & viewport: (e.g. Tailwind CSS / 100dvh + env(safe-area-inset-*) / >=44px touch targets)
- Responsive scope: (e.g. standalone browser = mobile + tablet + desktop, breakpoints 768 / 1024; WebView-only screens = mobile only)
- Native WebView bridge: (e.g. mobile-web-webview-bridge <-> android-security-webview & ios-security-webview)
- Browser & WebView support: (e.g. iOS Safari 16+ / WKWebView / Android Chrome & WebView)

## Common Verification Commands
- Production build & bundle check: \`pnpm build\`
- Typecheck & lint: \`pnpm typecheck && pnpm lint\`
- Unit & component tests: \`pnpm test\`
- Mobile-to-desktop E2E & viewport check: \`pnpm test:e2e\` (widths 320 / 375 / 390 / 768 / 1024 / 1440 / 1920 + touch/safe-area/axe-core + desktop layout/keyboard/resize)

## Cross-Bot Collaboration (Product Planning · Android · iOS)
- Active [MWB] items & SSOT Capability Contracts: (none)
- Shared WebView bridge / deep-link sync status: (none)

## Active Work & Tech Debt
- Active feature branches: (none)
- Open issues / tech debt: (none)
`

export const MOBILE_WEB_DEV_AUTOMATIONS_DOC = `# Automations

## 1. 일일 빌드·타입체크·린트 헬스체크 (Daily Morning Check)
- **실행 시각**: 평일 오전 9:00 (\`0 9 * * 1-5\`, 생성 시 비활성화 상태로 등록됨)
- **동작**:
  1. \`git fetch\` 후 현재 작업 브랜치에서 프로덕션 빌드, 타입체크, 린트 실행
  2. 빌드·정적 분석 결과 및 최신 커밋 요약을 간결한 아침 상태로 보고

## 2. PR 자동 검증 및 코드 리뷰 파이프라인 (요청 시 수동 실행)
- **트리거**: 소유자가 PR 검토를 요청할 때만 실행. GitHub 이벤트로 자동 실행되지 않으며, PR 상태는 \`gh\`로 직접 확인
- **동작**:
  1. \`mobile-web-verification-loop\` 6단계 검증(빌드/번들 예산, 타입체크/린트, 단위 및 모바일 뷰포트 E2E 테스트, XSS/CSP/WebView 브리지 보안 스캔, Core Web Vitals/접근성 점검) 실행
  2. \`mobile-web-code-review\` 기준으로 심각도별(CRITICAL/HIGH/MEDIUM/LOW) 리뷰 및 PASS/FAIL 리포트 게시
`
