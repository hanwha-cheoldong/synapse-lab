import { translate } from '@/i18n/i18n'
import type { ChatSecretErrorCode } from '../../../../../shared/chat-secrets/chat-secret'

/** Why a key can't be kept, or a message naming one wasn't sent. */
export function chatSecretNotice(
  code: ChatSecretErrorCode | 'server' | 'unreachable',
  onServer = false
): string {
  switch (code) {
    case 'unsupported_agent':
      return translate(
        'components.native-chat.chatSecrets.unsupportedAgent',
        'Keeping keys safely works only with Claude and Antigravity for now.'
      )
    case 'unsupported_platform':
      return translate(
        'components.native-chat.chatSecrets.unsupportedPlatform',
        'Keeping keys safely isn’t supported on Windows or Linux yet.'
      )
    case 'unsupported_ssh':
      return translate(
        'components.native-chat.chatSecrets.unsupportedSsh',
        'Keeping keys safely isn’t supported in SSH chats.'
      )
    case 'unsupported_wsl':
      return translate(
        'components.native-chat.chatSecrets.unsupportedWsl',
        'Keeping keys safely isn’t supported in WSL chats.'
      )
    case 'server':
      return translate(
        'components.native-chat.chatSecrets.unsupportedServer',
        'Update the server to keep keys safely in this chat.'
      )
    case 'secure_storage_unavailable':
      return onServer
        ? translate(
            'components.native-chat.chatSecrets.noSecureStorageServer',
            'This server has no secure storage, so the key can’t be kept safely and a message keeping it isn’t sent.'
          )
        : translate(
            'components.native-chat.chatSecrets.noSecureStorage',
            'This computer has no secure storage, so the key can’t be kept safely and a message keeping it isn’t sent.'
          )
    case 'invalid_name':
      return translate(
        'components.native-chat.chatSecrets.invalidName',
        'Use capital letters, numbers and _ (start with a letter). System names such as PATH can’t be used.'
      )
    case 'name_taken':
      return translate(
        'components.native-chat.chatSecrets.nameTaken',
        'A key with this name is already kept. Rename it or replace the old value.'
      )
    case 'too_many':
      return translate(
        'components.native-chat.chatSecrets.tooMany',
        'This chat already keeps as many keys as it can. Delete one first.'
      )
    case 'storage_failed':
    case 'unreachable':
    case 'invalid_value':
    case 'access_denied':
    case 'secret_not_found':
    case 'secret_expired':
    case 'approval_denied':
    case 'approval_timeout':
      return translate(
        'components.native-chat.chatSecrets.storeFailed',
        'The key couldn’t be saved, so the message wasn’t sent. Try again.'
      )
  }
}
