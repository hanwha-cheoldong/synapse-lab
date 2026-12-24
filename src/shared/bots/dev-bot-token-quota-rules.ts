export const DEV_BOT_TEMPLATE_IDS: ReadonlySet<string> = new Set([
  'synapse-lab-dev',
  'android-dev',
  'ios-dev',
  'mobile-web-dev',
  'server-dev'
])

export function isDevBotTemplateId(templateId: string | undefined): boolean {
  return templateId !== undefined && DEV_BOT_TEMPLATE_IDS.has(templateId)
}

export const DEV_BOT_TOKEN_QUOTA_RULES: readonly string[] = [
  '- When running build, test, or lint commands, inspect or summarize only failures, key errors, and stack traces rather than dumping full logs; offload formatting, linting, and typechecks to local scripts.',
  '- Reply with changed code blocks, diff summaries, and core reasons only; never reprint unchanged whole files or refactor unrelated surrounding code, and keep standing rule files concise (within 50-100 lines).'
]
