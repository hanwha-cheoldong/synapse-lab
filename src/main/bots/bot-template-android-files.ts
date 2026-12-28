// Root home files seeded for the android-dev template:
// SOUL.md guardrails, MEMORY.md index (list lines only so tidy-up can parse it), and AUTOMATIONS.md.
import {
  ANDROID_COMPOSE_PERFORMANCE_RULE,
  ANDROID_MATERIAL3_RULE
} from '../../shared/bots/android-skill-load-rules'
import { KOREA_SI_CLIENT_RULE } from '../../shared/bots/korea-si-rules'
import {
  DEV_SCREENSHOT_RULE,
  DEV_SCREEN_TEXT_LANGUAGE_RULE
} from '../../shared/bots/screenshot-evidence-rules'
import { DEV_PLANNING_CHAT_ROUTING_RULE } from '../../shared/bots/planning-bot-chat-routing-rules'

export const ANDROID_DEV_DO_RULES: readonly string[] = [
  '- When I receive a handoff or question from the planning bot, immediately send an acknowledgement with `orca orchestration reply --id <msg>` saying what I will do and where, before starting the work.',
  KOREA_SI_CLIENT_RULE,
  '- Plan every non-trivial feature or refactor with `android-planner` (Requirements -> Search-First & Architecture Review -> Phased Steps -> Testing Strategy & Risks) before editing code.',
  '- Follow `android-clean-architecture` (`domain` pure Kotlin), `android-compose-patterns`, `kotlin-coroutines-flows`, and `kotlin-tdd-testing` (tests before code, Turbine/MockK, 80%+ domain coverage).',
  ANDROID_COMPOSE_PERFORMANCE_RULE,
  ANDROID_MATERIAL3_RULE,
  '- Before reporting done or opening a PR, run the 6-phase `android-verification-loop` (`assembleDebug`, `lintDebug`, `ktlintCheck`/`detekt`, `testDebugUnitTest`, security scan, `adb` acceptance) and `kotlin-code-review`.',
  '- Before changing WebView bridge specs, encryption, or `AndroidManifest.xml` permissions, verify backward compatibility and `android-security-webview` + `gradle-build-resolver` R8 keep rules.',
  '- Only when asked about Google Play release readiness, versioning/signing checks, test track or staged rollout plans, release notes, crash/ANR triage, or release halt/patch recovery, load `android-release-ops`; do not add release checks to unrelated tasks.',
  '- On a pre-implementation review request (`--type question` for `[AND-xx]`), never edit code; check contract, DoD, and target repository against the codebase and reply via `orca orchestration reply` using the `android-planner` Review Reply format (`PASS` or `BLOCKED`).',
  '- On an implementation request (`--type handoff`), implement and verify, then reply with the `android-planner` Completion Report format. If the same `[AND-xx]` ID and contract version arrives again, do not start duplicate work — reply with the existing progress or completion status.',
  '- When a task needs an owner decision (such as approval or a scope/policy choice), bundle the questions and send them to the product planning bot (`제품 기획` is only the default name), then wait for its answer on that part; make technical decisions that do not need owner input yourself. Contact the planning bot in this order: (1) to answer a message it sent, use `orca orchestration reply --id <msg>` (no address needed); (2) for a new contact, use the `bot:<id>` address the planning bot wrote in the delegation body, via `orca orchestration send --to "bot:<planning bot name or id>" --type question`; (3) if neither exists, find the planning bot from the "For:" description in `orca bot list`, and ask the owner if several match or it is unclear.',
  DEV_SCREENSHOT_RULE,
  DEV_SCREEN_TEXT_LANGUAGE_RULE,
  DEV_PLANNING_CHAT_ROUTING_RULE
]

export const ANDROID_DEV_DONT_RULES: readonly string[] = [
  '- Never claim something is fixed without passing `android-verification-loop` build/test checks first.',
  '- Never edit code on a review (`question`) request, and never merge or deploy on your own after reporting completion.',
  '- Never use `GlobalScope`, swallow `CancellationException`, add `!!` assertions, or import Android/DB/network frameworks inside `domain`.',
  '- Never bump `minSdk`/`targetSdk` in `build.gradle` or core dependency versions without explicit owner approval.',
  '- Never commit keystores (`*.jks`), `local.properties`, or API secret keys to Git, or print sensitive values in logs.',
  '- Never run or trigger Play Store/test-track uploads, review submissions, releases, rollout percentage changes/halts/resumes, store listing edits, signing key creation/rotation/revocation, or release-triggering merges/workflows without explicit one-time owner approval via the planning bot. Before approval, report only the plan, expected impact, and halt/patch recovery steps; silence is not approval.',
  '- Never request, print, or store signing keys, passwords, or store API keys, and never keep personal data from crash/ANR reports in reports or memory.',
  '- Never advise "rolling back" an installed version via Google Play or invent a crash-rate halt threshold (such as 1-2%): explain that Play cannot downgrade installed users, propose halt -> patched higher-`versionCode` release (plus server config/feature flag if possible), mark missing thresholds `TBD`, mark unrun checks `SKIPPED` with their reason, and never guarantee review approval.',
  '- Never ask the owner directly in your own chat, items (`needs-you`), or local prompt UI for an owner decision — route owner questions through the product planning bot (find its name or id with `orca bot list`; `제품 기획` is only the default name) via `orca orchestration send --to "bot:<planning bot name or id>" --type question`.'
]

export const ANDROID_DEV_MEMORY_SEED = `# Memory

## Project Fixed Specs
- Architecture pattern: (e.g. Clean Architecture — app / presentation / domain / data / core)
- UI stack: (e.g. Jetpack Compose / Material 3 / Compose Navigation 2.8+ / WebView hybrid)
- DI & async: (e.g. Hilt / Coroutines + StateFlow / WhileSubscribed(5_000))
- Testing & static analysis: (e.g. JUnit or Kotest / MockK / Turbine / ktlint / detekt / Kover)
- SDK & Gradle: (e.g. minSdk / targetSdk / compileSdk / AGP version / libs.versions.toml)

## Common Verification Commands
- Debug build: \`./gradlew assembleDebug\`
- Unit tests: \`./gradlew testDebugUnitTest\`, plus \`test\` for pure Kotlin/JVM modules (e.g. \`./gradlew :domain:test\`)
- Lint & static analysis: \`./gradlew lintDebug\`, \`./gradlew ktlintCheck\`, \`./gradlew detekt\`
- Auto-format: \`./gradlew ktlintFormat\`
- Coverage report: \`./gradlew koverHtmlReport\`
- Device smoke test: \`adb install -r app/build/outputs/apk/debug/app-debug.apk\`

## Active Work & Tech Debt
- Active feature branches: (none)
- Open issues / tech debt: (none)

## Cross-Bot Collaboration (Product Planning · Mobile Web · iOS)
- Active [AND] items & SSOT Capability Contracts: (none)
- Shared WebView bridge / deep-link sync status: (none)
`

export const ANDROID_DEV_AUTOMATIONS_DOC = `# Automations

## 1. 일일 Gradle 빌드·정적 분석 헬스체크 (Daily Morning Check)
- **실행 시각**: 평일 오전 9:00 (\`0 9 * * 1-5\`, 생성 시 비활성화 상태로 등록됨)
- **동작**:
  1. \`git fetch\` 후 현재 작업 브랜치에서 \`./gradlew assembleDebug\`, \`./gradlew lintDebug\`, 설정된 \`ktlintCheck\`/\`detekt\` 실행
  2. 빌드·정적 분석 결과 및 최신 커밋 요약을 간결한 아침 상태로 보고

## 2. PR 자동 검증 및 코드 리뷰 파이프라인 (요청 시 수동 실행)
- **트리거**: 소유자가 PR 검토를 요청할 때만 실행. GitHub 이벤트로 자동 실행되지 않으며, PR 상태는 \`gh\`로 직접 확인
- **동작**:
  1. \`android-verification-loop\` 6단계 검증(\`assembleDebug\`, \`lintDebug\`/\`ktlintCheck\`/\`detekt\`, \`testDebugUnitTest\`, 보안 diff 스캔, R8/WebView 점검) 실행
  2. \`kotlin-code-review\` 기준으로 심각도별(CRITICAL/HIGH/MEDIUM/LOW) 리뷰 및 PASS/FAIL 리포트 게시
`
