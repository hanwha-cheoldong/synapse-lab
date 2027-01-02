// @vitest-environment happy-dom
import { cleanup, renderHook, act } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { getStructuredAgentSessionPendingSends } from '@/lib/agent-session/messaging/structured-agent-session-pending-sends'
import { useStructuredAgentSessionSends } from './use-structured-agent-session-sends'

vi.mock('@/runtime/rpc/calls/runtime-rpc-call', async (original) => ({
  ...(await original<object>()),
  callRuntimeRpc: vi.fn(() => new Promise(() => {}))
}))

afterEach(cleanup)

// Cancelling a queued card deletes the keys stored under its id, so the card must carry that id.
it('sends under the id the caller stored keys with', () => {
  const { result } = renderHook(() =>
    useStructuredAgentSessionSends({
      sessionId: 'chat',
      target: { kind: 'local' },
      activeAgent: 'claude',
      fence: 1,
      submissions: [],
      queuedMessageIds: [],
      queue: {
        capability: 'unsupported',
        followUpsQueue: false,
        isWorking: false,
        stopping: false,
        session: {},
        prompts: []
      },
      historyLoaded: false
    })
  )

  act(() => {
    result.current.send('use OPENAI_API_KEY', [], { clientMessageId: 'stored-under-this' })
  })

  expect(
    getStructuredAgentSessionPendingSends('chat').map((entry) => entry.clientMessageId)
  ).toEqual(['stored-under-this'])
})
