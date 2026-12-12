import { isDevBotTemplateId } from './dev-bot-token-quota-rules'

export const COMMON_ALLOWED_GLOBAL_SKILLS: readonly string[] = ['orca-cli', 'orchestration']

export const DEV_ALLOWED_CLAUDE_BUILTIN_SKILLS: readonly string[] = [
  'code-review',
  'simplify',
  'security-review',
  'run'
]

/** Default global/built-in skills allowed for a newly created bot when user skill isolation is enabled. */
export function defaultAllowedGlobalSkills(templateId?: string): string[] {
  return isDevBotTemplateId(templateId)
    ? [...COMMON_ALLOWED_GLOBAL_SKILLS, ...DEV_ALLOWED_CLAUDE_BUILTIN_SKILLS]
    : [...COMMON_ALLOWED_GLOBAL_SKILLS]
}
