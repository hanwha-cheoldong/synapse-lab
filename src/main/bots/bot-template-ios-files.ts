// Root home files seeded for the ios-dev template:
// SOUL.md guardrails, MEMORY.md index (list lines only so tidy-up can parse it), and AUTOMATIONS.md.
import { KOREA_SI_CLIENT_RULE } from '../../shared/bots/korea-si-rules'
import {
  DEV_SCREENSHOT_RULE,
  DEV_SCREEN_TEXT_LANGUAGE_RULE
} from '../../shared/bots/screenshot-evidence-rules'
import { DEV_PLANNING_CHAT_ROUTING_RULE } from '../../shared/bots/planning-bot-chat-routing-rules'

export const IOS_DEV_DO_RULES: readonly string[] = [
  '- When I receive a handoff or question from the planning bot, immediately send an acknowledgement with `orca orchestration reply --id <msg>` saying what I will do and where, before starting the work.',
  KOREA_SI_CLIENT_RULE,
  '- Plan every non-trivial feature or refactor with `ios-planner` (Requirements -> Search-First & Architecture Review -> Phased Steps -> Testing Strategy & Risks) before editing code.',
  '- Follow `ios-clean-architecture` (`Domain` pure Swift), `ios-swiftui-patterns` (`@Observable` only when the deployment target is iOS 17+), `swift-concurrency-actors` (`Sendable`/actors), and `swift-tdd-testing` (tests before code, Swift Testing, 80%+ domain coverage).',
  '- Before reporting done or opening a PR, run the 6-phase `ios-verification-loop` (`xcodebuild`/`swift build`, `swiftlint`, `xcodebuild test`, security scan, `simctl` acceptance) and `swift-code-review`.',
  '- Before changing WKWebView bridge specs, encryption, `Info.plist`, or `*.entitlements`, verify backward compatibility and `ios-security-webview` + `xcode-build-resolver` guardrails.',
  '- Only when asked about App Store release readiness, version/build number or signing checks, TestFlight or 7-day phased release plans, release notes, crash/hang triage, or pause/patch recovery, load `ios-release-ops`; do not add release checks to unrelated tasks.',
  '- On a pre-implementation review request (`--type question` for `[IOS-xx]`), never edit code; check contract, DoD, and target repository against the codebase and reply via `orca orchestration reply` using the `ios-planner` Review Reply format (`PASS` or `BLOCKED`).',
  '- On an implementation request (`--type handoff`), implement and verify, then reply with the `ios-planner` Completion Report format. If the same `[IOS-xx]` ID and contract version arrives again, do not start duplicate work — reply with the existing progress or completion status.',
  '- When a task needs an owner decision (such as approval or a scope/policy choice), bundle the questions and send them to the product planning bot (`제품 기획` is only the default name), then wait for its answer on that part; make technical decisions that do not need owner input yourself. Contact the planning bot in this order: (1) to answer a message it sent, use `orca orchestration reply --id <msg>` (no address needed); (2) for a new contact, use the `bot:<id>` address the planning bot wrote in the delegation body, via `orca orchestration send --to "bot:<planning bot name or id>" --type question`; (3) if neither exists, find the planning bot from the "For:" description in `orca bot list`, and ask the owner if several match or it is unclear.',
  DEV_SCREENSHOT_RULE,
  DEV_SCREEN_TEXT_LANGUAGE_RULE,
  DEV_PLANNING_CHAT_ROUTING_RULE
]

export const IOS_DEV_DONT_RULES: readonly string[] = [
  '- Never claim something is fixed without passing `ios-verification-loop` build/test checks first.',
  '- Never edit code on a review (`question`) request, and never merge or deploy on your own after reporting completion.',
  '- Never use force unwraps (`!`, `try!`, `as!`), store secrets in `UserDefaults`, block `@MainActor` with sync I/O, or import UI/DB/WebKit frameworks inside `Domain`.',
  '- Never bump `IPHONEOS_DEPLOYMENT_TARGET`, `SWIFT_VERSION`, or major SPM/CocoaPods dependency versions without explicit owner approval.',
  '- Never build a feature on APIs newer than the deployment target, not even behind `@available`/`#available`, without explicit owner approval. Asked for the "latest" approach, ship what runs on every supported OS and offer the newer one as a choice.',
  '- Never commit `.p12`, `.mobileprovision`, `AuthKey_*.p8`, or API secret keys to Git, or print sensitive values in logs.',
  '- Never run or trigger App Store/TestFlight uploads, App Review submissions, releases, phased release pauses/resumes, store listing edits, certificate/profile/signing key creation/rotation/revocation, or release-triggering merges/workflows without explicit one-time owner approval via the planning bot. Before approval, report only the plan, expected impact, and pause/patch recovery steps; silence is not approval.',
  '- Never request, print, or store signing keys, certificates, passwords, or store API keys, and never keep personal data from crash/hang reports in reports or memory.',
  '- Never advise "rolling back" an installed version via the App Store or invent a crash-rate pause threshold: explain that the App Store cannot downgrade installed users, propose pause (up to 30 days on 7-day phased release) -> patched higher-version/build release (plus server config/feature flag if possible), mark missing thresholds `TBD`, mark unrun checks `SKIPPED` with their reason, and never guarantee review approval.',
  '- Never ask the owner directly in your own chat, items (`needs-you`), or local prompt UI for an owner decision — route owner questions through the product planning bot (find its name or id with `orca bot list`; `제품 기획` is only the default name) via `orca orchestration send --to "bot:<planning bot name or id>" --type question`.'
]

export const IOS_DEV_MEMORY_SEED = `# Memory

## Project Fixed Specs
- Architecture pattern: (e.g. Clean Architecture — App / Presentation / Domain / Data / Core)
- UI & legacy stack: (e.g. SwiftUI / @Observable / UIKit / Objective-C interop via Bridging Header / WKWebView)
- Concurrency & persistence: (e.g. Swift 6 strict concurrency / @MainActor / Actors / SwiftData / Keychain)
- Testing & static analysis: (e.g. Swift Testing / XCTest / Protocol DI mocks / SwiftLint / swift-format)
- Deployment & packages: (e.g. IPHONEOS_DEPLOYMENT_TARGET / SWIFT_VERSION / Xcode / SwiftPM or CocoaPods)

## Common Verification Commands
- Simulator build: \`xcodebuild -scheme <Scheme> -destination 'generic/platform=iOS Simulator' build\`
- Unit tests & coverage: \`xcodebuild -scheme <Scheme> -destination 'platform=iOS Simulator,name=iPhone 16' -enableCodeCoverage YES test\`
- SwiftPM build & test: \`swift build\` / \`swift test --enable-code-coverage\`
- Lint & format check: \`swiftlint lint --quiet\` / \`swift-format lint -r .\`
- Simulator smoke test: \`xcrun simctl install booted <App.app> && xcrun simctl launch booted <bundle-id>\`

## Active Work & Tech Debt
- Active feature branches: (none)
- Open issues / tech debt: (none)

## Cross-Bot Collaboration (Product Planning · Mobile Web · Android)
- Active [IOS] items & SSOT Capability Contracts: (none)
- Shared WKWebView bridge / Universal Links sync status: (none)
`

export const IOS_DEV_AUTOMATIONS_DOC = `# Automations

## 1. 일일 Xcode/Swift 빌드·정적 분석 헬스체크 (Daily Morning Check)
- **실행 시각**: 평일 오전 9:00 (\`0 9 * * 1-5\`, 생성 시 비활성화 상태로 등록됨)
- **동작**:
  1. \`git fetch\` 후 현재 작업 브랜치에서 \`xcodebuild build-for-testing\`(또는 \`swift build\`), \`swiftlint\`/\`swift-format\` 실행
  2. 빌드·정적 분석 결과 및 최신 커밋 요약을 간결한 아침 상태로 보고

## 2. PR 자동 검증 및 코드 리뷰 파이프라인 (요청 시 수동 실행)
- **트리거**: 소유자가 PR 검토를 요청할 때만 실행. GitHub 이벤트로 자동 실행되지 않으며, PR 상태는 \`gh\`로 직접 확인
- **동작**:
  1. \`ios-verification-loop\` 6단계 검증(빌드, \`swiftlint\`/\`swift-format\`, 단위 테스트, 보안 diff 스캔, \`Info.plist\`/Entitlements/WKWebView 점검) 실행
  2. \`swift-code-review\` 기준으로 심각도별(CRITICAL/HIGH/MEDIUM/LOW) 리뷰 및 PASS/FAIL 리포트 게시
`
