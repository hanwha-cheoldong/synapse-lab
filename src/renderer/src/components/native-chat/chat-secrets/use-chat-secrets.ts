import { useEffect, useState } from 'react'
import { installWindowVisibilityInterval } from '@/lib/window-activity/window-visibility-interval'
import type { ChatSecretSummary } from '../../../../../shared/chat-secrets/chat-secret'
import {
  listChatSecrets,
  onChatSecretsChanged,
  readChatSecretSupport,
  type ChatSecretScope,
  type ChatSecretSupport
} from './chat-secret-client'

export function useChatSecretSupport(scope: ChatSecretScope | null): ChatSecretSupport | null {
  const sessionId = scope?.sessionId ?? null
  const environmentId = scope?.environmentId ?? null
  const [support, setSupport] = useState<ChatSecretSupport | null>(null)
  useEffect(() => {
    let live = true
    setSupport(null)
    if (sessionId !== null) {
      // A chat the host doesn't know yet just offers nothing.
      readChatSecretSupport({ sessionId, environmentId }).then(
        (next) => live && setSupport(next),
        () => undefined
      )
    }
    return () => {
      live = false
    }
  }, [sessionId, environmentId])
  return support
}

// Remaining time is shown to the minute.
const REFRESH_MS = 60_000

export function useStoredChatSecrets(scope: ChatSecretScope | null): {
  secrets: readonly ChatSecretSummary[]
  now: number
} {
  const sessionId = scope?.sessionId ?? null
  const environmentId = scope?.environmentId ?? null
  const [state, setState] = useState<{ secrets: readonly ChatSecretSummary[]; now: number }>({
    secrets: [],
    now: 0
  })
  useEffect(() => {
    let live = true
    if (sessionId === null) {
      setState({ secrets: [], now: 0 })
      return
    }
    const read = (): void => {
      listChatSecrets({ sessionId, environmentId }).then(
        (secrets) => live && setState({ secrets, now: Date.now() }),
        () => undefined
      )
    }
    read()
    const stop = onChatSecretsChanged(read)
    const stopTimer = installWindowVisibilityInterval({ run: read, intervalMs: REFRESH_MS })
    return () => {
      live = false
      stop()
      stopTimer()
    }
  }, [sessionId, environmentId])
  return state
}
