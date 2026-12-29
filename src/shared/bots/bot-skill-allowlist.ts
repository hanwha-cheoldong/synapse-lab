import { resolveBotTemplateId } from './create/bot-templates'
import { isDevBotTemplateId } from './dev-bot-token-quota-rules'

export const COMMON_ALLOWED_GLOBAL_SKILLS: readonly string[] = [
  'orca-cli',
  'orchestration',
  'orca-per-workspace-env',
  'orca-computer-use'
]

export const DEV_ALLOWED_CLAUDE_BUILTIN_SKILLS: readonly string[] = [
  'code-review',
  'simplify',
  'security-review',
  'run'
]

const REVIEW_SECURITY_CLAUDE_BUILTIN_SKILLS: readonly string[] = ['code-review', 'security-review']

const EXECUTION_CLAUDE_BUILTIN_SKILLS: readonly string[] = ['run']

const TEMPLATE_ORCA_SKILLS: Readonly<Record<string, readonly string[]>> = {
  'product-planning': ['orca-jira', 'jira-tickets'],
  'synapse-lab-dev': ['orca-plugin-authoring'],
  'android-dev': ['orca-emulator-android'],
  'ios-dev': ['orca-emulator'],
  'mobile-web-dev': ['orca-emulator', 'orca-emulator-android']
}

const TEMPLATE_CLAUDE_BUILTIN_SKILLS: Readonly<Record<string, readonly string[]>> = {
  'pr-review': REVIEW_SECURITY_CLAUDE_BUILTIN_SKILLS,
  'unreviewed-work': REVIEW_SECURITY_CLAUDE_BUILTIN_SKILLS,
  'security-check': REVIEW_SECURITY_CLAUDE_BUILTIN_SKILLS,
  'bug-investigation': EXECUTION_CLAUDE_BUILTIN_SKILLS,
  'dependency-updates': EXECUTION_CLAUDE_BUILTIN_SKILLS,
  'workspace-cleanup': EXECUTION_CLAUDE_BUILTIN_SKILLS,
  'ci-failures': EXECUTION_CLAUDE_BUILTIN_SKILLS,
  release: EXECUTION_CLAUDE_BUILTIN_SKILLS
}

/** Default global/built-in skills allowed for a newly created bot when user skill isolation is enabled. */
export function defaultAllowedGlobalSkills(templateId?: string): string[] {
  const resolvedId = resolveBotTemplateId(templateId)
  const extraOrcaSkills = resolvedId ? (TEMPLATE_ORCA_SKILLS[resolvedId] ?? []) : []
  const claudeBuiltinSkills = isDevBotTemplateId(resolvedId)
    ? DEV_ALLOWED_CLAUDE_BUILTIN_SKILLS
    : resolvedId
      ? (TEMPLATE_CLAUDE_BUILTIN_SKILLS[resolvedId] ?? [])
      : []
  return [...COMMON_ALLOWED_GLOBAL_SKILLS, ...extraOrcaSkills, ...claudeBuiltinSkills]
}
