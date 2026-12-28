import type { BotOfferAgentCheck } from '../../../../../../src/shared/bots/create/bot-create-offer-view'
import type { BotAgent } from '../../../../../../src/shared/bot-types'
import type { NewBotAgentChoices } from '../../../../bots/create/new-bot-host-reads'
import type { Translate } from '../../../../i18n/mobile-i18n'

/** Whether `host` can run the agent a card asks for, from its New bot answer; a failed read is
 *  never able, and the host's own reason is said in the phone's words. */
export function offerAgentCheck(
  asked: BotAgent | undefined,
  choices: NewBotAgentChoices | null,
  t: Translate,
  computer: string
): BotOfferAgentCheck {
  if (!asked) {
    return { kind: 'ready' }
  }
  if (!choices) {
    return { kind: 'checking' }
  }
  const said = choices.unavailable?.[asked]
  if (!choices.failed && choices.agents.includes(asked) && said === undefined) {
    return { kind: 'ready' }
  }
  const reason =
    choices.failed || said === 'check-failed'
      ? t('chat.botCards.offer.checkFailed', 'Couldn’t check {{computer}}', { computer })
      : said === 'off'
        ? t('chat.botCards.offer.agentOff', 'Off in Agent settings on {{computer}}', { computer })
        : said === undefined || said === 'not-installed' || said === 'not-on-host'
          ? t('chat.botCards.offer.notOnComputer', 'Not on {{computer}}', { computer })
          : t('chat.botCards.offer.cantRunOn', 'Can’t run on {{computer}}', { computer })
  return { kind: 'unavailable', reason }
}
