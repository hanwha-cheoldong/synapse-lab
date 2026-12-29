// @vitest-environment happy-dom
import { cleanup, render, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { ConfirmationDialogContext } from '@/components/dismiss/confirmation/confirmation-dialog-context'
import { chatSecretUnsupportedReason } from '../../../../../shared/chat-secrets/chat-secret'
import { NativeChatPastedKeyChoices } from '../paste/pasted-key/NativeChatPastedKeyChoices'
import { maskPastedKeys } from '../paste/pasted-key/pasted-key-tokens'
import { ChatSecretKeepContext } from './chat-secret-keep-context'
import { NativeChatChatSecretsDock } from './NativeChatChatSecretsDock'

const MAC = 'Mozilla/5.0 (Macintosh)'
const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0)'
const LINUX = 'Mozilla/5.0 (X11; Linux x86_64)'
const local: Parameters<typeof chatSecretUnsupportedReason>[0] = {
  agent: 'claude',
  platform: 'darwin',
  executionHostId: 'local',
  wslDistro: null
}
let host = local
const call = vi.fn(async ({ method }: { method: string }) => {
  const reason = chatSecretUnsupportedReason(host)
  const result =
    method === 'chatSecrets.support'
      ? reason
        ? { ok: false, code: `unsupported_${reason}`, message: '' }
        : { ok: true, weakerProtection: false }
      : { secrets: [{ name: 'API_KEY', expiresAt: 4_000_000_000_000, allowed: false }] }
  return { id: method, ok: true, result, _meta: { runtimeId: 'test' } }
})

beforeEach(() => {
  host = local
  call.mockClear()
  Object.assign(window, {
    api: {
      runtime: { call, subscribe: async () => ({ unsubscribe: () => {}, sendBinary: () => {} }) }
    }
  })
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

type Context = React.ContextType<typeof ChatSecretKeepContext>
const confirm = async (): Promise<boolean> => true
const choices = (context: Context) => {
  const text = maskPastedKeys(['ghp', 'Ab3'.repeat(12)].join('_'))
  return render(
    <ConfirmationDialogContext.Provider value={confirm}>
      <ChatSecretKeepContext.Provider value={context}>
        <NativeChatPastedKeyChoices text={text} getField={() => null} />
      </ChatSecretKeepContext.Provider>
    </ConfirmationDialogContext.Provider>
  )
}
const open = { sessionId: 'chat', environmentId: null }

it.each(['claude', 'antigravity'])('offers keeping in a macOS %s chat', async (agent) => {
  host = { ...local, agent }
  const view = choices(open)
  await waitFor(() => expect(view.queryByText('Keep safely')).not.toBeNull())
})

it.each([
  ['Windows', { platform: 'win32' as const }, /on Windows or Linux yet/],
  ['Linux', { platform: 'linux' as const }, /on Windows or Linux yet/],
  ['SSH', { executionHostId: 'ssh:box' }, /SSH/],
  ['WSL', { wslDistro: 'Ubuntu' }, /WSL/],
  ['another AI', { agent: 'codex' }, /only with Claude and Antigravity/]
])('gives only the reason on %s', async (_label, over, reason) => {
  host = { ...local, ...over }
  const view = choices(open)
  await waitFor(() => expect(view.queryByText(reason)).not.toBeNull())
  expect(view.queryByText('Keep safely')).toBeNull()
})

it('gives only the reason on a remote server, without asking it', async () => {
  const view = choices({ sessionId: 'chat', environmentId: 'server' })
  await waitFor(() => expect(view.queryByText(/remote server/)).not.toBeNull())
  expect(view.queryByText('Keep safely')).toBeNull()
  expect(call).not.toHaveBeenCalled()
})

it.each([
  [MAC, 'claude', /after the chat opens/],
  [WINDOWS, 'claude', /on Windows or Linux yet/],
  [LINUX, 'antigravity', /on Windows or Linux yet/],
  [MAC, 'codex', /only with Claude and Antigravity/]
])('before the chat opens gives only a reason (%s, %s)', (userAgent, agent, reason) => {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(userAgent)
  const view = choices({ unopenedAgent: agent, environmentId: null })
  expect(view.queryByText(reason)).not.toBeNull()
  expect(view.queryByText('Keep safely')).toBeNull()
})

it('lists kept keys for a chat on this computer only', async () => {
  const remote = render(
    <NativeChatChatSecretsDock
      sessionId="chat"
      target={{ kind: 'environment', environmentId: 'server' }}
    />
  )
  expect(remote.container.textContent).toBe('')
  expect(call).not.toHaveBeenCalled()
  const view = render(<NativeChatChatSecretsDock sessionId="chat" target={{ kind: 'local' }} />)
  await waitFor(() => expect(view.queryByText('Kept keys (1)')).not.toBeNull())
})
