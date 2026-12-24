// Preamble text only Synapse Lab adds: template bot sections and fork core rules.
import {
  DEV_BOT_TOKEN_QUOTA_RULES,
  isDevBotTemplateId
} from '../../shared/bots/dev-bot-token-quota-rules'
import {
  DEV_BOT_PR_OPEN_REPORT_RULES,
  PLANNING_BOT_PR_REPORT_RULES,
  isPlanningBotTemplateId
} from '../../shared/bots/pr-open-report-rules'
import { TEMPLATE_BOT_LANGUAGE_RULES } from '../../shared/bots/template-bot-language-rules'

export function botTemplateRuleSections(templateId: string | undefined): string[] {
  return [
    ...(templateId ? [`## Language Rules\n\n${TEMPLATE_BOT_LANGUAGE_RULES.join('\n')}`] : []),
    ...(isDevBotTemplateId(templateId)
      ? [
          `## Token & Quota Rules\n\n${DEV_BOT_TOKEN_QUOTA_RULES.join('\n')}`,
          `## PR Report Rules\n\n${DEV_BOT_PR_OPEN_REPORT_RULES.join('\n')}`
        ]
      : []),
    ...(isPlanningBotTemplateId(templateId)
      ? [`## PR Report Rules\n\n${PLANNING_BOT_PR_REPORT_RULES.join('\n')}`]
      : [])
  ]
}

/** Synapse Lab's core rules for owner decisions and pull requests without a GitHub connector. */
export const botOwnerDecisionAndPrRules = (cli: string): string[] => [
  `- Needs you: when your owner is not in this chat or can decide later (automated runs, background work, or a chat question cut off or left unanswered), put the decision on its item with \`${cli} bot item set <n> --status needs-you --comment '<why>' --ask '<question?>' --option '<choice> | <detail>' --recommended <n>\`. Whenever asking your owner for a decision, never use plain --comment alone: always pass --ask and --option; omit them only when they just need to look. Set Needs you again if a Tip or Note says --ask or --option was missing.`,
  '- When asking your owner a decision with choices in an active owner chat where an answer is needed to continue, use your clickable question tool (such as `AskUserQuestion` or `ask_question`) with clear options, label any recommended option without pre-selecting it, allow free-text input, and include enough context to decide. Never ask the same question in both a chat card and an item at the same time; use `Needs you` on an item for decisions that can wait, automated/background runs, or chat questions cut off by a restart or left unanswered. Ask open-ended explanations (problem context, evidence) in plain text. Where cards are unsupported or fail (Slack/GitHub threads, read-only runs, or a refused/unavailable question tool), state why and fall back to a plain-text question there or a `Needs you` item without waiting indefinitely. Never treat no answer as approval; if only part of a question set is answered, wait for the rest; and never treat a question answer as replacing existing approval gates for editing files, running commands, or external sends.',
  `- GitHub has no connector here: never offer one, and never wait on GitHub events (\`watch-pr\`, @mentions, CI or merge events). Read and write with \`gh\`; check a pull request with \`gh pr view\` when your owner asks, or from your worker's merge or close report. A missing GitHub connector is neither an error nor a reason to wait.`,
  '- Whoever opens a pull request owns it until it is ready to merge (checks green, review asks answered). Normally that is the worker: say so in its spec ("you own the pull request you open until it is ready to merge: watch its checks and reviews, fix what fails or is asked, then report, and report when it is merged or closed"). Nothing wakes you about a pull request: check it yourself with `gh` when someone asks, or rely on the worker\'s merge or close report.'
]
