// Our own SKILL.md and optional extra files (e.g. references/) for each template skill.
import type { BotTemplateSkill } from '../../../shared/bots/create/bot-templates'
import * as electronBuildResolver from './electron-build-resolver'
import * as electronCodeReview from './electron-code-review'
import * as electronArchitecture from './electron-architecture'
import * as electronSecurity from './electron-security'
import * as electronPlanner from './electron-planner'
import * as electronReactUi from './electron-react-ui'
import * as electronTestingProof from './electron-testing-proof'
import * as electronVerificationLoop from './electron-verification-loop'
import * as androidCleanArchitecture from './android-clean-architecture'
import * as androidComposePatterns from './android-compose-patterns'
import * as androidComposePerformance from './android-compose-performance'
import * as androidMaterial3 from './android-material3'
import * as androidJavaLegacy from './android-java-legacy'
import * as androidPlanner from './android-planner'
import * as androidReleaseOps from './android-release-ops'
import * as androidSecurityWebview from './android-security-webview'
import * as androidVerificationLoop from './android-verification-loop'
import * as bugReproduction from './bug-reproduction'
import * as ciFailureTriage from './ci-failure-triage'
import * as dependencyUpgrade from './dependency-upgrade'
import * as feedbackThemes from './feedback-themes'
import * as gradleBuildResolver from './gradle-build-resolver'
import * as incidentTimeline from './incident-timeline'
import * as iosCleanArchitecture from './ios-clean-architecture'
import * as iosPlanner from './ios-planner'
import * as iosReleaseOps from './ios-release-ops'
import * as iosSecurityWebview from './ios-security-webview'
import * as iosSwiftuiPatterns from './ios-swiftui-patterns'
import * as iosVerificationLoop from './ios-verification-loop'
import * as issueTriage from './issue-triage'
import * as kotlinCodeReview from './kotlin-code-review'
import * as kotlinCoroutinesFlows from './kotlin-coroutines-flows'
import * as kotlinTddTesting from './kotlin-tdd-testing'
import * as mobileWebBuildResolver from './mobile-web-build-resolver'
import * as mobileWebCodeReview from './mobile-web-code-review'
import * as mobileWebDeployOps from './mobile-web-deploy-ops'
import * as mobileWebDesignA11y from './mobile-web-design-a11y'
import * as mobileWebPatterns from './mobile-web-patterns'
import * as mobileWebPerformancePwa from './mobile-web-performance-pwa'
import * as mobileWebPlanner from './mobile-web-planner'
import * as mobileWebTddTesting from './mobile-web-tdd-testing'
import * as mobileWebVerificationLoop from './mobile-web-verification-loop'
import * as mobileWebWebviewBridge from './mobile-web-webview-bridge'
import * as serverBuildResolver from './server-build-resolver'
import * as serverCodeReviewSecurity from './server-code-review-security'
import * as serverDbJpa from './server-db-jpa'
import * as serverDeployInfra from './server-deploy-infra'
import * as serverOpsMonitoring from './server-ops-monitoring'
import * as designWorkflow from './design-workflow'
import * as sampleDesign from './sample-design'
import * as webDesignCraft from './web-design-craft'
import * as productResearch from './product-research'
import * as generateIcons from './generate-icons'
import * as serverLegacySystems from './server-legacy-systems'
import * as serverMybatis from './server-mybatis'
import * as serverKoreaSi from './server-korea-si'
import * as koreaSi from './korea-si'
import * as koreaSiPlanning from './korea-si-planning'
import * as serverPlanner from './server-planner'
import * as serverSpringPatterns from './server-spring-patterns'
import * as serverTddTesting from './server-tdd-testing'
import * as serverVerificationLoop from './server-verification-loop'
import * as prReviewChecklist from './pr-review-checklist'
import * as prdAuthoring from './prd-authoring'
import * as productCapability from './product-capability'
import * as productLens from './product-lens'
import * as releaseNotesStyle from './release-notes-style'
import * as releaseReadiness from './release-readiness'
import * as securityChecklist from './security-checklist'
import * as specFormat from './spec-format'
import * as statusBrief from './status-brief'
import * as swiftCodeReview from './swift-code-review'
import * as swiftConcurrencyActors from './swift-concurrency-actors'
import * as swiftTddTesting from './swift-tdd-testing'
import * as workBreakdown from './work-breakdown'
import * as workspaceHygiene from './workspace-hygiene'
import * as xcodeBuildResolver from './xcode-build-resolver'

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
