/** Stores a message's kept keys right before it goes out; it goes only when all are stored. */
import { translate } from '@/i18n/i18n'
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
  const refused = (code: Parameters<typeof chatSecretNotice>[0]) => {
    const reason = chatSecretNotice(code)
    // This reason also shows before sending, so only here does it say what became of the message.
    const notice =
      code === 'secure_storage_unavailable'
        ? translate(
            'components.native-chat.chatSecrets.notSent',
            '{{reason}} The message wasn’t sent.',
            { reason }
          )
        : reason
    return { ok: false, notice } as const
  }
  // A value chosen in a local chat must not leave this computer through a remote one.
  if (scope.environmentId !== null) {
    return refused('unsupported_remote')
  }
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
