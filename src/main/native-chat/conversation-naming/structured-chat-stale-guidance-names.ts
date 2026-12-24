import type { AgentSessionRecord } from '../../../shared/agent-session/lifecycle/agent-session-record'
import { hasStructuredChatPromptText } from '../../../shared/agent-session/requests/structured-agent-session-first-prompt'
import { startsWithKnownOrcaContextLabel } from '../../../shared/agent-session/view/messages/antigravity-orca-context-prefix'
import { ownRetainedString } from '../../../shared/text/own-retained-string'
import {
  clampConversationNameFirstPrompt,
  conversationNameSeed
} from '../../../shared/source-control/ai/generation/conversation-name-generation'
import type { StructuredChatNamingDeps } from './structured-chat-naming-types'

/** An automatic title that an Orca note had become. */
export const hasStaleGuidanceName = (record: AgentSessionRecord): boolean =>
  record.conversationName !== undefined &&
  record.conversationNameSource !== 'user' &&
  startsWithKnownOrcaContextLabel(record.conversationName)

const hasStaleGuidanceProviderTitle = (record: AgentSessionRecord): boolean =>
  record.providerConversationTitle !== undefined &&
  startsWithKnownOrcaContextLabel(record.providerConversationTitle.title)

/** Re-seeds automatic titles that an Orca note had become; user-chosen titles are never touched. */
export async function retitleStaleGuidanceChatNames(
  naming: Pick<StructuredChatNamingDeps, 'getStore' | 'getSettings' | 'readJournalFirstPrompt'>,
  contextId: (record: AgentSessionRecord) => string | null,
  warn: (sessionId: string, error: unknown) => void,
  renamedChat: (record: AgentSessionRecord) => void
): Promise<number> {
  const store = naming.getStore()
  if (!store?.listRecords || naming.getSettings().nativeChatAutoName === false) {
    return 0
  }
  let renamed = 0
  for (const record of store.listRecords()) {
    const staleName = hasStaleGuidanceName(record) && record.conversationName !== undefined
    const staleProviderTitle = hasStaleGuidanceProviderTitle(record)
    if (!staleName && !staleProviderTitle) {
      continue
    }
    try {
      if (staleProviderTitle && store.updateRecord) {
        await store.updateRecord(record.sessionId, {
          kind: 'provider-title',
          title: null,
          provider: record.provider,
          now: Date.now()
        })
      }
      if (!staleName || record.conversationName === undefined) {
        continue
      }
      const prompt = ownRetainedString(
        clampConversationNameFirstPrompt(await naming.readJournalFirstPrompt(record.sessionId))
      )
      if (!hasStructuredChatPromptText(prompt)) {
        continue
      }
      const named = await store.compareAndSetConversationName(
        record.sessionId,
        conversationNameSeed(prompt),
        record.conversationName,
        contextId(record)
      )
      if (named) {
        renamedChat(named)
        renamed += 1
      }
    } catch (error) {
      warn(record.sessionId, error)
    }
  }
  return renamed
}
