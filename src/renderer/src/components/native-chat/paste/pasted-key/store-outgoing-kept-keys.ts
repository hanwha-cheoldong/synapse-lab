/** Stores a message's kept keys on its way out. Both answer null when it holds none, so a send
 *  without keys gains no await. */
import { toast } from 'sonner'
import { createStructuredAgentSessionOperationId } from '../../../../../../shared/agent-session/lifecycle/operations/structured-agent-session-mutation'
import { createNonSecureContextUuid } from '../../../../../../shared/identifiers/non-secure-context-uuid'
import type { RuntimeClientTarget } from '../../../../../../shared/remote-runtime/host-catalog/runtime-client-target'
import type { ChatSecretScope } from '../../chat-secrets/chat-secret-client'
import { chatSecretNotice } from '../../chat-secrets/chat-secret-notices'
import { keptKeysIn, type KeptKeysInText } from './kept-pasted-keys'
import { storeKeptPastedKeys } from './store-kept-pasted-keys'

// A second press while the first stores must not store or send twice.
const storing = new Set<string>()

/** Null once stored, else why not. */
async function storeOnce(
  scope: ChatSecretScope,
  keys: KeptKeysInText,
  messageId: string
): Promise<string | null> {
  if (storing.has(scope.sessionId)) {
    return chatSecretNotice('storage_failed')
  }
  storing.add(scope.sessionId)
  try {
    const stored = await storeKeptPastedKeys(scope, keys, messageId)
    return stored.ok ? null : stored.notice
  } finally {
    storing.delete(scope.sessionId)
  }
}

/** A new message: the text to send and the id its keys were stored under, or why it must not go. */
export function storeSentKeptKeys(
  text: string,
  chat: { sessionId: string; runtimeEnvironmentId: string | null }
): Promise<{ text: string; intent: { clientMessageId: string } } | { notice: string }> | null {
  const keys = keptKeysIn(text)
  if (!keys) {
    return null
  }
  const clientMessageId = createStructuredAgentSessionOperationId(createNonSecureContextUuid)
  const scope = { sessionId: chat.sessionId, environmentId: chat.runtimeEnvironmentId }
  return storeOnce(scope, keys, clientMessageId).then((notice) =>
    notice === null ? { text: keys.text, intent: { clientMessageId } } : { notice }
  )
}

/** A queued message's edit. Resolves to null when not stored, else to what names the stored keys in
 *  the text as it reads after the wait; that answers null for a key chosen meanwhile. */
export function storeQueuedEditKeptKeys(
  text: string,
  target: RuntimeClientTarget,
  chat: { sessionId: string; messageId: string }
): Promise<((latest: string) => string | null) | null> | null {
  const keys = keptKeysIn(text)
  if (!keys) {
    return null
  }
  const environmentId = target.kind === 'local' ? null : target.environmentId
  const scope = { sessionId: chat.sessionId, environmentId }
  return storeOnce(scope, keys, chat.messageId).then((notice) => {
    if (notice !== null) {
      toast.error(notice)
      return null
    }
    return (latest) => {
      const now = keptKeysIn(latest)
      if (!now) {
        return latest
      }
      const stored = now.secrets.every((secret) =>
        keys.secrets.some((key) => key.name === secret.name && key.value === secret.value)
      )
      return stored ? now.text : null
    }
  })
}
