/** Uses waiting for the person's answer. A request outlives the command that gave up on it, so a
 *  late allow still counts for the next run. */
import { randomUUID } from 'node:crypto'
import type { ChatSecretApprovalRequest } from '../../shared/chat-secrets/chat-secret'
import type { ChatSecretEntry } from './chat-secret-vault'

export type ChatSecretDecision = 'allowed' | 'denied' | 'timeout' | 'withdrawn'

type Pending = Omit<ChatSecretApprovalRequest, 'waiting' | 'moreCommands'> & {
  unlisted: Set<string>
  chatId: string
  entryIds: string[]
  waiters: Set<(decision: ChatSecretDecision) => void>
}

// The CLI sends no more than this; a looping agent must not grow a request without bound.
const COMMAND_MAX = 4000
const COMMANDS_LISTED_MAX = 50

export class ChatSecretApprovals {
  private readonly pending = new Map<string, Pending>()
  private readonly listeners = new Set<() => void>()

  onChange(listener: () => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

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
        commands: [],
        unlisted: new Set(),
        createdAt: input.now,
        allowedUntil: Math.min(...input.entries.map((entry) => entry.expiresAt)),
        waiters: new Set()
      }
      this.pending.set(request.requestId, request)
    }
    const { waiters, commands, unlisted } = request
    const command = input.command.slice(0, COMMAND_MAX)
    if (!commands.includes(command)) {
      if (commands.length < COMMANDS_LISTED_MAX) {
        commands.push(command)
      } else {
        unlisted.add(command)
      }
    }
    return new Promise((resolve) => {
      const settle = (decision: ChatSecretDecision): void => {
        clearTimeout(timer)
        input.signal?.removeEventListener('abort', abort)
        if (waiters.delete(settle) && waiters.size === 0) {
          this.notify()
        }
        resolve(decision)
      }
      const abort = (): void => settle('timeout')
      const timer = setTimeout(abort, input.waitMs)
      waiters.add(settle)
      this.notify()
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
      .map((request) => ({
        requestId: request.requestId,
        names: request.names,
        commands: [...request.commands],
        moreCommands: request.unlisted.size,
        createdAt: request.createdAt,
        allowedUntil: request.allowedUntil,
        waiting: request.waiters.size > 0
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
    this.notify()
  }

  private notify(): void {
    for (const listener of this.listeners) {
      listener()
    }
  }
}
