import { expect, it } from 'vitest'
import { chatSecretUnsupportedReason, isValidChatSecretName } from './chat-secret'

const claude = { agent: 'claude', executionHostId: 'local', wslDistro: null }

it('is on only for Claude and Antigravity on macOS', () => {
  expect(chatSecretUnsupportedReason({ ...claude, platform: 'darwin' })).toBeNull()
  expect(
    chatSecretUnsupportedReason({ ...claude, agent: 'antigravity', platform: 'darwin' })
  ).toBeNull()
  expect(chatSecretUnsupportedReason({ ...claude, platform: 'win32' })).toBe('platform')
  expect(chatSecretUnsupportedReason({ ...claude, platform: 'linux' })).toBe('platform')
})

it('refuses names that would change how the command runs', () => {
  for (const name of ['PATH', 'NODE_OPTIONS', 'DYLD_INSERT_LIBRARIES', 'ORCA_X', 'a_key', 'A-B']) {
    expect(isValidChatSecretName(name)).toBe(false)
  }
  expect(isValidChatSecretName('OPENAI_API_KEY')).toBe(true)
})
