// Our own SKILL.md and optional extra files (e.g. references/) for each template skill.
import type { BotTemplateSkill } from '../../shared/bots/bot-templates'
import * as electronBuildResolver from './bot-template-skills/electron-build-resolver'
import * as electronCodeReview from './bot-template-skills/electron-code-review'
import * as electronArchitecture from './bot-template-skills/electron-architecture'
import * as electronSecurity from './bot-template-skills/electron-security'
import * as electronPlanner from './bot-template-skills/electron-planner'
import * as electronReactUi from './bot-template-skills/electron-react-ui'
import * as electronTestingProof from './bot-template-skills/electron-testing-proof'
import * as electronVerificationLoop from './bot-template-skills/electron-verification-loop'
import * as androidCleanArchitecture from './bot-template-skills/android-clean-architecture'
import * as androidComposePatterns from './bot-template-skills/android-compose-patterns'
import * as androidComposePerformance from './bot-template-skills/android-compose-performance'
import * as androidMaterial3 from './bot-template-skills/android-material3'
import * as androidJavaLegacy from './bot-template-skills/android-java-legacy'
import * as androidPlanner from './bot-template-skills/android-planner'
import * as androidReleaseOps from './bot-template-skills/android-release-ops'
import * as androidSecurityWebview from './bot-template-skills/android-security-webview'
import * as androidVerificationLoop from './bot-template-skills/android-verification-loop'
import * as bugReproduction from './bot-template-skills/bug-reproduction'
import * as ciFailureTriage from './bot-template-skills/ci-failure-triage'
import * as dependencyUpgrade from './bot-template-skills/dependency-upgrade'
import * as feedbackThemes from './bot-template-skills/feedback-themes'
import * as gradleBuildResolver from './bot-template-skills/gradle-build-resolver'
import * as incidentTimeline from './bot-template-skills/incident-timeline'
import * as iosCleanArchitecture from './bot-template-skills/ios-clean-architecture'
import * as iosPlanner from './bot-template-skills/ios-planner'
import * as iosReleaseOps from './bot-template-skills/ios-release-ops'
import * as iosSecurityWebview from './bot-template-skills/ios-security-webview'
import * as iosSwiftuiPatterns from './bot-template-skills/ios-swiftui-patterns'
import * as iosVerificationLoop from './bot-template-skills/ios-verification-loop'
import * as issueTriage from './bot-template-skills/issue-triage'
import * as kotlinCodeReview from './bot-template-skills/kotlin-code-review'
import * as kotlinCoroutinesFlows from './bot-template-skills/kotlin-coroutines-flows'
import * as kotlinTddTesting from './bot-template-skills/kotlin-tdd-testing'
import * as mobileWebBuildResolver from './bot-template-skills/mobile-web-build-resolver'
import * as mobileWebCodeReview from './bot-template-skills/mobile-web-code-review'
import * as mobileWebDeployOps from './bot-template-skills/mobile-web-deploy-ops'
import * as mobileWebDesignA11y from './bot-template-skills/mobile-web-design-a11y'
import * as mobileWebPatterns from './bot-template-skills/mobile-web-patterns'
import * as mobileWebPerformancePwa from './bot-template-skills/mobile-web-performance-pwa'
import * as mobileWebPlanner from './bot-template-skills/mobile-web-planner'
import * as mobileWebTddTesting from './bot-template-skills/mobile-web-tdd-testing'
import * as mobileWebVerificationLoop from './bot-template-skills/mobile-web-verification-loop'
import * as mobileWebWebviewBridge from './bot-template-skills/mobile-web-webview-bridge'
import * as serverBuildResolver from './bot-template-skills/server-build-resolver'
import * as serverCodeReviewSecurity from './bot-template-skills/server-code-review-security'
import * as serverDbJpa from './bot-template-skills/server-db-jpa'
import * as serverDeployInfra from './bot-template-skills/server-deploy-infra'
import * as serverOpsMonitoring from './bot-template-skills/server-ops-monitoring'
import * as designWorkflow from './bot-template-skills/design-workflow'
import * as sampleDesign from './bot-template-skills/sample-design'
import * as webDesignCraft from './bot-template-skills/web-design-craft'
import * as productResearch from './bot-template-skills/product-research'
import * as generateIcons from './bot-template-skills/generate-icons'
import * as serverLegacySystems from './bot-template-skills/server-legacy-systems'
import * as serverMybatis from './bot-template-skills/server-mybatis'
import * as serverKoreaSi from './bot-template-skills/server-korea-si'
import * as koreaSi from './bot-template-skills/korea-si'
import * as koreaSiPlanning from './bot-template-skills/korea-si-planning'
import * as serverPlanner from './bot-template-skills/server-planner'
import * as serverSpringPatterns from './bot-template-skills/server-spring-patterns'
import * as serverTddTesting from './bot-template-skills/server-tdd-testing'
import * as serverVerificationLoop from './bot-template-skills/server-verification-loop'
import * as prReviewChecklist from './bot-template-skills/pr-review-checklist'
import * as prdAuthoring from './bot-template-skills/prd-authoring'
import * as productCapability from './bot-template-skills/product-capability'
import * as productLens from './bot-template-skills/product-lens'
import * as releaseNotesStyle from './bot-template-skills/release-notes-style'
import * as releaseReadiness from './bot-template-skills/release-readiness'
import * as securityChecklist from './bot-template-skills/security-checklist'
import * as specFormat from './bot-template-skills/spec-format'
import * as statusBrief from './bot-template-skills/status-brief'
import * as swiftCodeReview from './bot-template-skills/swift-code-review'
import * as swiftConcurrencyActors from './bot-template-skills/swift-concurrency-actors'
import * as swiftTddTesting from './bot-template-skills/swift-tdd-testing'
import * as workBreakdown from './bot-template-skills/work-breakdown'
import * as workspaceHygiene from './bot-template-skills/workspace-hygiene'
import * as xcodeBuildResolver from './bot-template-skills/xcode-build-resolver'

export type BotTemplateSkillFile = { path: string; text: string }

type SkillModule = {
  SKILL: string
  SKILL_FILES?: Readonly<Record<string, string>>
}

const BOT_TEMPLATE_SKILL_MODULES: Record<BotTemplateSkill, SkillModule> = {
  'android-planner': androidPlanner,
  'android-clean-architecture': androidCleanArchitecture,
  'android-compose-patterns': androidComposePatterns,
  'android-compose-performance': androidComposePerformance,
  'android-material3': androidMaterial3,
  'kotlin-coroutines-flows': kotlinCoroutinesFlows,
  'kotlin-tdd-testing': kotlinTddTesting,
  'kotlin-code-review': kotlinCodeReview,
  'gradle-build-resolver': gradleBuildResolver,
  'android-verification-loop': androidVerificationLoop,
  'android-security-webview': androidSecurityWebview,
  'android-java-legacy': androidJavaLegacy,
  'android-release-ops': androidReleaseOps,
  'bug-reproduction': bugReproduction,
  'ci-failure-triage': ciFailureTriage,
  'dependency-upgrade': dependencyUpgrade,
  'feedback-themes': feedbackThemes,
  'incident-timeline': incidentTimeline,
  'issue-triage': issueTriage,
  'pr-review-checklist': prReviewChecklist,
  'release-notes-style': releaseNotesStyle,
  'release-readiness': releaseReadiness,
  'security-checklist': securityChecklist,
  'spec-format': specFormat,
  'status-brief': statusBrief,
  'workspace-hygiene': workspaceHygiene,
  'ios-planner': iosPlanner,
  'ios-clean-architecture': iosCleanArchitecture,
  'ios-swiftui-patterns': iosSwiftuiPatterns,
  'swift-concurrency-actors': swiftConcurrencyActors,
  'swift-tdd-testing': swiftTddTesting,
  'swift-code-review': swiftCodeReview,
  'xcode-build-resolver': xcodeBuildResolver,
  'ios-verification-loop': iosVerificationLoop,
  'ios-security-webview': iosSecurityWebview,
  'ios-release-ops': iosReleaseOps,
  'mobile-web-planner': mobileWebPlanner,
  'mobile-web-patterns': mobileWebPatterns,
  'mobile-web-design-a11y': mobileWebDesignA11y,
  'mobile-web-tdd-testing': mobileWebTddTesting,
  'mobile-web-code-review': mobileWebCodeReview,
  'mobile-web-build-resolver': mobileWebBuildResolver,
  'mobile-web-verification-loop': mobileWebVerificationLoop,
  'mobile-web-webview-bridge': mobileWebWebviewBridge,
  'mobile-web-performance-pwa': mobileWebPerformancePwa,
  'mobile-web-deploy-ops': mobileWebDeployOps,
  'design-workflow': designWorkflow,
  'sample-design': sampleDesign,
  'web-design-craft': webDesignCraft,
  'generate-icons': generateIcons,
  'korea-si': koreaSi,
  'korea-si-planning': koreaSiPlanning,
  'server-planner': serverPlanner,
  'server-legacy-systems': serverLegacySystems,
  'server-spring-patterns': serverSpringPatterns,
  'server-db-jpa': serverDbJpa,
  'server-mybatis': serverMybatis,
  'server-korea-si': serverKoreaSi,
  'server-tdd-testing': serverTddTesting,
  'server-code-review-security': serverCodeReviewSecurity,
  'server-build-resolver': serverBuildResolver,
  'server-deploy-infra': serverDeployInfra,
  'server-ops-monitoring': serverOpsMonitoring,
  'server-verification-loop': serverVerificationLoop,
  'electron-planner': electronPlanner,
  'electron-architecture': electronArchitecture,
  'electron-security': electronSecurity,
  'electron-react-ui': electronReactUi,
  'electron-testing-proof': electronTestingProof,
  'electron-build-resolver': electronBuildResolver,
  'electron-code-review': electronCodeReview,
  'electron-verification-loop': electronVerificationLoop,
  'product-lens': productLens,
  'product-research': productResearch,
  'prd-authoring': prdAuthoring,
  'product-capability': productCapability,
  'work-breakdown': workBreakdown
}

function normalizeSkillRelativePath(skill: BotTemplateSkill, rawPath: string): string {
  const normalized = rawPath
    .replace(/\\/g, '/')
    .replace(/^(\.\/)+/, '')
    .replace(/^\/+/, '')
  const segments = normalized.split('/')
  if (
    !normalized ||
    normalized === 'SKILL.md' ||
    segments.some((segment) => segment === '' || segment === '.' || segment === '..')
  ) {
    throw new Error(`Invalid template skill file path "${rawPath}" in "${skill}"`)
  }
  return normalized
}

/** Returns SKILL.md followed by any extra files (e.g. references/*.md) for a template skill. */
export function botTemplateSkillFiles(skill: BotTemplateSkill): readonly BotTemplateSkillFile[] {
  const mod = BOT_TEMPLATE_SKILL_MODULES[skill]
  const extras = Object.entries(mod.SKILL_FILES ?? {}).map(([rawPath, text]) => ({
    path: normalizeSkillRelativePath(skill, rawPath),
    text
  }))
  return [{ path: 'SKILL.md', text: mod.SKILL }, ...extras]
}
