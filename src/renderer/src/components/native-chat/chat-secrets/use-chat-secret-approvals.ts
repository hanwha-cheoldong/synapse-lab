import { useEffect, useState } from 'react'
import { subscribeRuntimeRpc } from '@/runtime/rpc/subscriptions/runtime-rpc-subscribe'
import type { ChatSecretApprovalRequest } from '../../../../../shared/chat-secrets/chat-secret'
import { isRecord } from '../../../../../shared/validation/record'
import { chatSecretTarget, type ChatSecretScope } from './chat-secret-client'

const RETRY_MS = 5_000
const NONE: readonly ChatSecretApprovalRequest[] = []

function isRequestsFrame(
  value: unknown
): value is { type: 'requests'; requests: ChatSecretApprovalRequest[] } {
  return isRecord(value) && value.type === 'requests' && Array.isArray(value.requests)
}

/** Follows the host's list, reopening a dropped stream; returns the stop. */
function observe(
  scope: ChatSecretScope,
  publish: (requests: ChatSecretApprovalRequest[]) => void
): () => void {
  let close: (() => void) | undefined
  let retry: ReturnType<typeof setTimeout> | undefined
  let generation = 0
  const open = (): void => {
    const attempt = ++generation
    const current = () => generation === attempt
    const lose = (): void => {
      if (current()) {
        generation += 1
        close?.()
        close = undefined
        retry = setTimeout(open, RETRY_MS)
      }
    }
    void subscribeRuntimeRpc(
      chatSecretTarget(scope),
      'chatSecrets.approvalsSubscribe',
      { sessionId: scope.sessionId },
      {
        onEvent: (value) => {
          if (!current()) {
            return
          }
          if (isRequestsFrame(value)) {
            publish(value.requests)
          } else {
            lose()
          }
        },
        onError: lose,
        onClose: lose
      }
    ).then((handle) => {
      if (current()) {
        close = handle.unsubscribe
      } else {
        handle.unsubscribe()
      }
    }, lose)
  }
  open()
  return () => {
    generation += 1
    clearTimeout(retry)
    close?.()
  }
}

/** The chat's uses waiting for an answer, pushed by its host. */
export function useChatSecretApprovals(
  scope: ChatSecretScope | null
): readonly ChatSecretApprovalRequest[] {
  const sessionId = scope?.sessionId ?? null
  const environmentId = scope?.environmentId ?? null
  const [requests, setRequests] = useState(NONE)
  useEffect(() => {
    setRequests(NONE)
    if (sessionId === null) {
      return
    }
    return observe({ sessionId, environmentId }, setRequests)
  }, [sessionId, environmentId])
  return requests
}
