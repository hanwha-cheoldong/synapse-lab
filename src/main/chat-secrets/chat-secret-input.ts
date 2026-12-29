import {
  CHAT_SECRET_VALUE_MAX_LENGTH,
  CHAT_SECRETS_PER_CHAT_MAX,
  isValidChatSecretName
} from '../../shared/chat-secrets/chat-secret'

export function invalidSecretsCode(
  secrets: readonly { name: string; value: string }[]
): 'invalid_name' | 'invalid_value' | null {
  const names = secrets.map((secret) => secret.name)
  if (new Set(names).size !== names.length || !names.every(isValidChatSecretName)) {
    return 'invalid_name'
  }
  const unusable = (value: string): boolean =>
    value.length === 0 || value.length > CHAT_SECRET_VALUE_MAX_LENGTH || value.includes('\0')
  return secrets.some((secret) => unusable(secret.value)) ? 'invalid_value' : null
}

/** A name already held is replaced only when asked, or by a resend of the message that stored it. */
export function secretConflict(
  held: readonly { name: string; messageId?: string }[],
  names: readonly string[],
  request: { messageId?: string; replace?: boolean }
): { code: 'name_taken' | 'too_many'; names?: string[] } | null {
  const taken = held
    .filter((entry) => names.includes(entry.name))
    .filter((entry) => !request.messageId || entry.messageId !== request.messageId)
    .map((entry) => entry.name)
  if (taken.length > 0 && !request.replace) {
    return { code: 'name_taken', names: taken }
  }
  const total = new Set([...held.map((entry) => entry.name), ...names]).size
  return total > CHAT_SECRETS_PER_CHAT_MAX ? { code: 'too_many' } : null
}
