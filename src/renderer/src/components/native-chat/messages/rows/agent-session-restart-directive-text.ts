import type { Translate } from '@/i18n/use-translate'
import {
  AGENT_SESSION_RESTART_CONTINUATION_MESSAGE as DIRECTIVE_CUT,
  AGENT_SESSION_RESTART_WORK_CONTINUATION_MESSAGE as DIRECTIVE_WORK
} from '../../../../../../shared/agent-session/lifecycle/stopping/agent-session-restart-continuation'

const DIRECTIVES = new Map<string, (t: Translate) => string>([
  [
    DIRECTIVE_CUT,
    (t) => t('components.native-chat.restartContinuation.directiveCut', DIRECTIVE_CUT)
  ],
  [
    DIRECTIVE_WORK,
    (t) => t('components.native-chat.restartContinuation.directiveWork', DIRECTIVE_WORK)
  ]
])

/** Localized restart continuation directive for host-sent messages, or undefined for other text. */
export function agentSessionRestartDirectiveText(text: string, t: Translate): string | undefined {
  return DIRECTIVES.get(text)?.(t)
}
