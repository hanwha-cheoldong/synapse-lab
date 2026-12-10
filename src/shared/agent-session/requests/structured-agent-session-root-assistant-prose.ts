import type { AgentJournalRenderItem } from '../journal/agent-session-journal-types'
import { codexBrowserCompletionTitle } from '../journal/codex-browser-completion'
import { isRootAgentJournalItem } from '../journal/agent-session-journal-producer'
import { withoutNativeChatVisualDirectiveLines } from '../../native-chat/visuals/native-chat-visual-directive'
import { assistantProse } from './structured-agent-session-assistant-prose'
import { antigravityMailEchoDisplayText } from '../view/messages/antigravity-mail-echo-display-text'

/** A root agent message's prose, without visual directives, which belong only in the transcript;
 *  empty for any other row. */
export function rootAssistantProse(item: AgentJournalRenderItem): string {
  const { body } = item
  if (
    !isRootAgentJournalItem(item) ||
    body.kind !== 'message' ||
    body.role !== 'assistant' ||
    codexBrowserCompletionTitle(item) !== null
  ) {
    return ''
  }
  const mailEcho = antigravityMailEchoDisplayText(item)
  return withoutNativeChatVisualDirectiveLines(
    mailEcho !== undefined ? (mailEcho ?? '') : assistantProse(body.blocks)
  )
}
