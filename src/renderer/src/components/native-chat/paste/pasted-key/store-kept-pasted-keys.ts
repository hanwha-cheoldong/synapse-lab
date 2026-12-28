/** Stores a message's kept keys right before it goes out; it goes only when all are stored. */
import { isValidChatSecretName } from '../../../../../../shared/chat-secrets/chat-secret'
import {
  listChatSecrets,
  storeChatSecrets,
  type ChatSecretScope
} from '../../chat-secrets/chat-secret-client'
import { chatSecretNotice } from '../../chat-secrets/chat-secret-notices'
import type { KeptKeysInText } from './kept-pasted-keys'

export async function storeKeptPastedKeys(
  scope: ChatSecretScope,
  keys: KeptKeysInText,
  messageId: string
): Promise<{ ok: true } | { ok: false; notice: string }> {
  const refused = (code: Parameters<typeof chatSecretNotice>[0]) =>
    ({ ok: false, notice: chatSecretNotice(code) }) as const
  if (!keys.secrets.every((secret) => isValidChatSecretName(secret.name))) {
    return refused('invalid_name')
  }
  if (keys.duplicateName) {
    return refused('name_taken')
  }
  try {
    // `replace` covers the whole store, so a key not marked to replace must still be free.
    if (keys.replace) {
      const held = new Set((await listChatSecrets(scope)).map((secret) => secret.name))
      if (keys.unreplaced.some((name) => held.has(name))) {
        return refused('name_taken')
      }
    }
    const result = await storeChatSecrets(scope, {
      messageId,
      secrets: keys.secrets,
      replace: keys.replace
    })
    return result.ok ? { ok: true } : refused(result.code)
  } catch {
    return refused('unreachable')
  }
}
