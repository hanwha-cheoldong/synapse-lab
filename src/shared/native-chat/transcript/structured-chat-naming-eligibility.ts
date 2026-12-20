import { agentSessionCurrentContextRows } from '../../agent-session/conversation-context/agent-session-context-clear'
import type { AgentJournalSnapshot } from '../../agent-session/journal/agent-session-journal-types'
import { agentJournalSubmissionKey } from '../../agent-session/journal/agent-session-journal-item-key'
import { isRootAgentJournalItem } from '../../agent-session/journal/agent-session-journal-producer'
import { isStructuredAgentSessionCommandEntry } from '../../agent-session/requests/structured-agent-session-command-entry'
import { firstStructuredAgentSessionPrompt } from '../../agent-session/requests/structured-agent-session-first-prompt'

export function firstStructuredChatNamingPrompt(
  snapshot: AgentJournalSnapshot,
  hostStartedAt: number
): string {
  const context = agentSessionCurrentContextRows(snapshot.items, snapshot.submissions)
  const messages = context.items.filter(
    (item) =>
      item.body.kind === 'message' &&
      item.body.role === 'user' &&
      isRootAgentJournalItem(item) &&
      !isStructuredAgentSessionCommandEntry(item.body)
  )
  for (const message of messages) {
    // A note-only message carries no ask; the next one names the chat.
    if (!firstStructuredAgentSessionPrompt([message])) {
      continue
    }
    const submission = context.submissions.find(
      (send) =>
        send.providerItemId === message.itemId ||
        agentJournalSubmissionKey(send.clientMessageId) === message.itemId
    )
    if (
      !submission ||
      submission.submittedAt < hostStartedAt ||
      submission.recovered ||
      (submission.dispatchState !== 'accepted' && submission.dispatchState !== 'pending')
    ) {
      return ''
    }
    return firstStructuredAgentSessionPrompt([message])
  }
  return ''
}
