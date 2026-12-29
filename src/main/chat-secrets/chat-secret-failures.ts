import {
  chatSecretUnsupportedReason,
  type ChatSecretErrorCode,
  type ChatSecretFailure
} from '../../shared/chat-secrets/chat-secret'
import { ChatSecretStorageError, type ChatSecretVault } from './chat-secret-vault'

const MESSAGES: Record<ChatSecretErrorCode, string> = {
  unsupported_agent: 'Stored keys are not supported for this agent yet.',
  unsupported_platform: 'Stored keys are not supported on this operating system yet.',
  unsupported_ssh: 'Stored keys are not supported in SSH chats yet.',
  unsupported_wsl: 'Stored keys are not supported in WSL chats yet.',
  unsupported_remote: 'Stored keys are not supported in remote server chats yet.',
  secure_storage_unavailable: 'This computer has no secure storage for keys.',
  storage_failed: 'The key could not be saved.',
  invalid_name:
    'Use capital letters, digits and underscores for the name; some names are reserved.',
  invalid_value: 'The key is empty, too long or holds a NUL character.',
  name_taken: 'This chat already has a key with that name.',
  too_many: 'This chat already holds as many keys as it can.',
  access_denied: 'This command is not from a chat that may use stored keys, so nothing ran.',
  secret_not_found: 'This chat has no stored key with that name, so nothing ran.',
  secret_expired: 'The stored key expired, so nothing ran. Ask the user to paste it again.',
  approval_denied: 'The user did not allow using this key, so nothing ran.',
  approval_timeout:
    'The user has not allowed this key yet, so nothing ran. Ask them to allow it in this chat, then run the same command again.'
}

export function chatSecretFailure(code: ChatSecretErrorCode, message?: string): ChatSecretFailure {
  return { ok: false, code, message: message ?? MESSAGES[code] }
}

/** The store's own reason, never the value: seal and write errors name no input. */
export function storageFailure(error: unknown): ChatSecretFailure {
  return error instanceof ChatSecretStorageError
    ? chatSecretFailure(error.code, error.message)
    : chatSecretFailure('storage_failed')
}

export function unsupportedFailure(
  chat: { agent: string; executionHostId: string; wslDistro: string | null },
  platform: NodeJS.Platform
): ChatSecretFailure | null {
  const reason = chatSecretUnsupportedReason({ ...chat, platform })
  return reason ? chatSecretFailure(`unsupported_${reason}`) : null
}

export function sealingSupport(
  vault: ChatSecretVault
): { ok: true; weakerProtection: boolean } | ChatSecretFailure {
  try {
    return { ok: true, weakerProtection: vault.sealing().kind === 'host-key' }
  } catch (error) {
    return storageFailure(error)
  }
}

export function logWarning(message: string, error: unknown): void {
  console.warn(`[chat-secrets] ${message}`, error)
}
