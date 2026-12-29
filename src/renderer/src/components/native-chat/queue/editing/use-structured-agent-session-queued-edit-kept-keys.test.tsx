// @vitest-environment happy-dom
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { updateNativeChatComposerDraft } from '@/store/native-chat/drafts/native-chat-composer-draft-store'
import { clearNativeChatComposerDraftsForTests } from '@/store/native-chat/drafts/native-chat-draft-reset'
import { keepPastedKey } from '../../paste/pasted-key/kept-pasted-keys'
import { maskPastedKeys, pendingPastedKeys } from '../../paste/pasted-key/pasted-key-tokens'
import { useStructuredAgentSessionQueuedEdit } from './use-structured-agent-session-queued-edit'

const rpc = vi.hoisted(() => vi.fn())
vi.mock('@/runtime/rpc/calls/runtime-rpc-call', async (original) => ({
  ...(await original<object>()),
  callRuntimeRpc: rpc
}))

const VALUE = `sk-proj-${'c'.repeat(40)}`
const body = {
  kind: 'message' as const,
  role: 'user' as const,
  blocks: [{ type: 'text' as const, text: 'queued' }]
}
const message = { messageId: 'm1', body }
const messages = [message]
const cards = [{ messageId: 'm1', text: 'queued', position: 0, state: 'waiting' }]
const submissions: never[] = []
const stored = { ok: true, stored: [], weakerProtection: false, guidance: '' }

beforeEach(() => {
  clearNativeChatComposerDraftsForTests()
  rpc.mockReset()
})
afterEach(cleanup)

async function editing(write: ReturnType<typeof vi.fn>) {
  const transport = { target: { kind: 'local' as const }, sessionId: 'chat', capable: true, write }
  const view = renderHook(() =>
    useStructuredAgentSessionQueuedEdit({
      // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: a save reads only these transport members.
      transport: transport as never,
      // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: begin reads only the id and body.
      messages: messages as never,
      // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: a card here only has to be listed.
      cards: cards as never,
      submissions,
      composerScopeKey: 'agent-session:chat',
      promptOpen: false
    })
  )
  answer(() => new Promise(() => {}))
  await act(async () => {
    void view.result.current.begin('m1')
  })
  return view
}

/** The edit hold is granted, so Save is open; `store` answers the key store. */
function answer(store: () => Promise<unknown>): void {
  rpc.mockImplementation((_target, method: string) =>
    method === 'chatSecrets.store'
      ? store()
      : method === 'agentSession.queuedMessageEditHold'
        ? Promise.resolve({ status: 'held' })
        : new Promise(() => {})
  )
}

function type(scopeKey: string, text: string): void {
  updateNativeChatComposerDraft(scopeKey, { text, document: undefined }, 'immediate')
}

function keptText(): string {
  const text = `use ${maskPastedKeys(VALUE)}`
  keepPastedKey(pendingPastedKeys(text)[0].id, { name: 'OPENAI_API_KEY', replace: false })
  return text
}

it('stores no key for an edit that cannot be saved', async () => {
  const write = vi.fn()
  const view = await editing(write)
  // Acquiring ends only when the host answers; the edit is typed into regardless.
  const editor = view.result.current.editor!
  act(() => type(editor.draftScopeKey, keptText() + 'x'.repeat(10_000_000)))
  rpc.mockClear()
  expect(view.result.current.editor!.acquiring).toBe(false)

  await act(async () => view.result.current.editor!.save())

  expect(rpc.mock.calls.filter((call) => call[1] === 'chatSecrets.store')).toEqual([])
  expect(write).not.toHaveBeenCalled()
})

it('saves what was typed while the key was being stored, with the name for the key', async () => {
  const write = vi.fn(() => new Promise(() => {}))
  const view = await editing(write)
  const scope = view.result.current.editor!.draftScopeKey
  const text = keptText()
  act(() => type(scope, text))
  let finish = (): void => {}
  answer(
    () =>
      new Promise((resolve) => {
        finish = () => resolve(stored)
      })
  )

  await act(async () => view.result.current.editor!.save())
  act(() => type(scope, `${text} and this`))
  await act(async () => finish())

  expect(write.mock.calls[0]).toMatchObject([
    'agentSession.queuedMessageUpdate',
    'agentSession.queuedMessageUpdate',
    { text: 'use OPENAI_API_KEY and this' }
  ])
})

it('opens Save once the pasted key is chosen to be kept', async () => {
  const view = await editing(vi.fn())
  const text = `use ${maskPastedKeys(VALUE)}`
  act(() => type(view.result.current.editor!.draftScopeKey, text))
  expect(view.result.current.editor!.canSave).toBe(false)

  act(() =>
    keepPastedKey(pendingPastedKeys(text)[0].id, { name: 'OPENAI_API_KEY', replace: false })
  )

  expect(view.result.current.editor!.canSave).toBe(true)
})
