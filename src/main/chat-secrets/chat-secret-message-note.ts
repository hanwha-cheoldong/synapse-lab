/** The agent's usage note travels in front of a message naming a key, so the transcript never shows it. */
import type { AgentJournalMessageItem } from '../../shared/agent-session/journal/agent-session-journal-types'
import { messageWords } from '../../shared/agent-session/lifecycle/stopping/agent-session-stopped-history'
import { chatSecretAgentGuidance } from '../../shared/chat-secrets/chat-secret'
import { getChatSecretService } from './chat-secret-registry'
import type { ChatSecretService } from './chat-secret-service'

/** `sent` with the note where `own` names one of the chat's keys. Synchronous without a key
 *  service: delivery ordering is timing-sensitive. */
export function withChatSecretNote(
  sessionId: string,
  own: AgentJournalMessageItem,
  sent: AgentJournalMessageItem
): AgentJournalMessageItem | Promise<AgentJournalMessageItem> {
  const secrets = getChatSecretService()
  return secrets ? noted(secrets, sessionId, messageWords(own), sent) : sent
}

async function noted(
  secrets: ChatSecretService,
  sessionId: string,
  words: string,
  sent: AgentJournalMessageItem
): Promise<AgentJournalMessageItem> {
  // A command keeps its own words.
  if (words.startsWith('/')) {
    return sent
  }
  const held = await secrets.list(sessionId).catch(() => [])
  const names = held
    .map((secret) => secret.name)
    .filter((name) => new RegExp(`(?<![A-Z0-9_])${name}(?![A-Z0-9_])`).test(words))
  if (names.length === 0) {
    return sent
  }
  const note = `${chatSecretAgentGuidance(names)}\n\n`
  const [first] = sent.blocks
  // One text block stays one, so Orca's context is still found ahead of the person's words.
  return sent.blocks.length === 1 && first?.type === 'text'
    ? { ...sent, blocks: [{ ...first, text: note + first.text }] }
    : { ...sent, blocks: [{ type: 'text', text: note }, ...sent.blocks] }
}
