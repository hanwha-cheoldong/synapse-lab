/** Uses waiting for the person's answer. A request outlives the command that gave up on it, so a
 *  late allow still counts for the next run. */
import { randomUUID } from 'node:crypto'
import type { ChatSecretApprovalRequest } from '../../shared/chat-secrets/chat-secret'
import type { ChatSecretEntry } from './chat-secret-vault'

export type ChatSecretDecision = 'allowed' | 'denied' | 'timeout' | 'withdrawn'

type Pending = ChatSecretApprovalRequest & {
  chatId: string
  entryIds: string[]
  waiters: Set<(decision: ChatSecretDecision) => void>
}

const COMMAND_PREVIEW_MAX = 500

export class ChatSecretApprovals {
  private readonly pending = new Map<string, Pending>()

  /** Joins the open request for the same values, or opens one. */
  wait(input: {
    chatId: string
    entries: readonly ChatSecretEntry[]
    command: string
    now: number
    waitMs: number
    signal?: AbortSignal
  }): Promise<ChatSecretDecision> {
    const entryIds = input.entries.map((entry) => entry.id).sort()
    let request = [...this.pending.values()].find(
      (other) => other.entryIds.join() === entryIds.join()
    )
    if (!request) {
      request = {
        requestId: randomUUID(),
        chatId: input.chatId,
        entryIds,
        names: input.entries.map((entry) => entry.name),
        command: input.command.slice(0, COMMAND_PREVIEW_MAX),
        createdAt: input.now,
        allowedUntil: Math.min(...input.entries.map((entry) => entry.expiresAt)),
        waiters: new Set()
      }
      this.pending.set(request.requestId, request)
    }
    const { waiters } = request
    return new Promise((resolve) => {
      const settle = (decision: ChatSecretDecision): void => {
        clearTimeout(timer)
        input.signal?.removeEventListener('abort', abort)
        waiters.delete(settle)
        resolve(decision)
      }
      const abort = (): void => settle('timeout')
      const timer = setTimeout(abort, input.waitMs)
      waiters.add(settle)
      if (input.signal?.aborted) {
        abort()
      } else {
        input.signal?.addEventListener('abort', abort, { once: true })
      }
    })
  }

  list(chatId: string): ChatSecretApprovalRequest[] {
    return [...this.pending.values()]
      .filter((request) => request.chatId === chatId)
      .map(({ requestId, names, command, createdAt, allowedUntil }) => ({
        requestId,
        names,
        command,
        createdAt,
        allowedUntil
      }))
  }

  /** The values the answered request asked for; null when it is not open in this chat. */
  decide(chatId: string, requestId: string, allow: boolean): string[] | null {
    const request = this.pending.get(requestId)
    if (!request || request.chatId !== chatId) {
      return null
    }
    this.settle(request, allow ? 'allowed' : 'denied')
    return request.entryIds
  }

  /** Withdraws requests whose values are gone. */
  retain(entryIds: ReadonlySet<string>): void {
    for (const request of this.pending.values()) {
      if (!request.entryIds.every((id) => entryIds.has(id))) {
        this.settle(request, 'withdrawn')
      }
    }
  }

  private settle(request: Pending, decision: ChatSecretDecision): void {
    this.pending.delete(request.requestId)
    for (const waiter of request.waiters) {
      waiter(decision)
    }
  }
}
