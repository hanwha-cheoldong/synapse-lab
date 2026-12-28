import type { BotItemAsk } from '../../../../shared/bots/items/bot-item-ask'
import type { botItemAskAdvice } from '../../../../shared/bots/items/bot-item-ask-advice'

/** A hint when a needs-you ask lacks the options that make quick-reply buttons. */
export function botItemAskNote(
  needsAnswer: boolean,
  advice: ReturnType<typeof botItemAskAdvice>,
  ask: BotItemAsk | undefined
): string | undefined {
  if (!needsAnswer || advice?.codes[0] === 'prose_choices' || advice?.codes[0] === 'no_question') {
    return undefined
  }
  if (!ask) {
    return "Note: --status needs-you was set without --ask or --option. If you are asking your owner for a decision, re-run with --ask '<question?>' --option '<choice> | <detail>' [--recommended <n>] so quick-reply buttons appear."
  }
  return ask.questions.some((question) => question.options.length === 0)
    ? "Note: --ask was set without --option. If your owner should choose from options, re-run with --option '<choice> | <detail>' [--recommended <n>] so quick-reply buttons appear."
    : undefined
}
