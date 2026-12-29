/** Who may store and use a chat's keys on this host. */
import {
  CHAT_SECRET_APPROVAL_WAIT_MS,
  chatSecretAgentGuidance,
  type ChatSecretApprovalRequest,
  type ChatSecretFailure,
  type ChatSecretResolveResult,
  type ChatSecretStoreResult,
  type ChatSecretSummary
} from '../../shared/chat-secrets/chat-secret'
import {
  darwinCallerProof,
  isFromAgentProcess,
  type CallerSocket,
  type ChatSecretCallerProof
} from './chat-secret-caller-proof'
import { chatSecretFailure, sealingSupport, storageFailure } from './chat-secret-failures'
import { isChatSecretExpired, type ChatSecretEntry } from './chat-secret-vault'
import { invalidSecretsCode, secretConflict } from './chat-secret-input'
import { ChatSecretLifecycle, type ChatSecretServiceDeps } from './chat-secret-lifecycle'

export type { ChatSecretChat, ChatSecretServiceDeps } from './chat-secret-lifecycle'

export class ChatSecretService extends ChatSecretLifecycle {
  private readonly callerProof: ChatSecretCallerProof

  constructor(deps: ChatSecretServiceDeps) {
    super(deps)
    this.callerProof = deps.callerProof ?? darwinCallerProof
  }

  /** Whether this chat may store keys, and how well this host can keep them. */
  async support(
    sessionId: string
  ): Promise<{ ok: true; weakerProtection: boolean } | ChatSecretFailure> {
    const chat = this.deps.chatOf(sessionId)
    if (!chat) {
      return chatSecretFailure('access_denied')
    }
    const unsupported = this.unsupported(chat)
    if (unsupported) {
      return unsupported
    }
    // A key no command could ever be handed must not be taken.
    return (await this.callerProof.available())
      ? sealingSupport(this.deps.vault)
      : chatSecretFailure('unsupported_platform')
  }

  /** All or nothing: the caller sends its message only after `ok`. */
  async store(input: {
    sessionId: string
    messageId?: string
    secrets: readonly { name: string; value: string }[]
    replace?: boolean
  }): Promise<ChatSecretStoreResult> {
    const chat = this.deps.chatOf(input.sessionId)
    const support = await this.support(input.sessionId)
    if (!chat || !support.ok) {
      return support.ok ? chatSecretFailure('access_denied') : support
    }
    const names = input.secrets.map((secret) => secret.name)
    const invalid = invalidSecretsCode(input.secrets)
    if (invalid) {
      return chatSecretFailure(invalid)
    }
    try {
      const held = (await this.held(chat.chatId)).filter(
        (entry) => !isChatSecretExpired(entry, this.now())
      )
      const conflict = secretConflict(held, names, input)
      if (conflict) {
        return {
          ...chatSecretFailure(conflict.code),
          ...(conflict.names && { names: conflict.names })
        }
      }
      const admit = (): boolean =>
        !this.deleting.has(chat.chatId) && this.deps.chatOf(input.sessionId) !== null
      if (!admit()) {
        return chatSecretFailure('access_denied')
      }
      const added = await this.deps.vault.put(chat.chatId, input.secrets, input.messageId, admit)
      await this.forgetGone()
      await this.armExpiry()
      return {
        ok: true,
        stored: added.map((entry) => this.summary(entry)),
        weakerProtection: support.weakerProtection,
        guidance: chatSecretAgentGuidance(names)
      }
    } catch (error) {
      return storageFailure(error)
    }
  }

  async list(sessionId: string): Promise<ChatSecretSummary[]> {
    const chat = this.deps.chatOf(sessionId)
    if (!chat) {
      return []
    }
    return (await this.held(chat.chatId))
      .filter((entry) => !isChatSecretExpired(entry, this.now()))
      .map((entry) => this.summary(entry))
  }

  async delete(sessionId: string, name: string): Promise<boolean> {
    const chat = this.deps.chatOf(sessionId)
    return chat
      ? this.remove((entry) => entry.chatId === chat.chatId && entry.name === name)
      : false
  }

  async resolve(input: {
    token: string
    names: readonly string[]
    command: string
    callerSocket?: CallerSocket
    signal?: AbortSignal
  }): Promise<ChatSecretResolveResult> {
    try {
      const sessionId = await this.deps.vault.tokenSession(input.token)
      const chat = sessionId ? this.deps.chatOf(sessionId) : null
      if (!chat) {
        return chatSecretFailure('access_denied')
      }
      const unsupported = this.unsupported(chat)
      if (unsupported) {
        return unsupported
      }
      // Before anything is looked up or asked: the token alone proves nothing.
      if (!(await this.isFromAgent(chat.chatId, input.callerSocket))) {
        return chatSecretFailure('access_denied')
      }
      let found = await this.find(chat.chatId, input.names)
      if (!Array.isArray(found)) {
        return found
      }
      const unallowed = found.filter((entry) => !this.grants.has(entry.id))
      if (unallowed.length > 0) {
        const decision = await this.approvals.wait({
          chatId: chat.chatId,
          entries: unallowed,
          command: input.command,
          now: this.now(),
          waitMs: this.deps.approvalWaitMs ?? CHAT_SECRET_APPROVAL_WAIT_MS,
          ...(input.signal ? { signal: input.signal } : {})
        })
        if (decision === 'denied' || decision === 'timeout') {
          return chatSecretFailure(`approval_${decision}`)
        }
        // Time passed: the chat may be gone, or a value expired or replaced.
        if (
          !this.deps.chatOf(sessionId!) ||
          !(await this.isFromAgent(chat.chatId, input.callerSocket))
        ) {
          return chatSecretFailure('access_denied')
        }
        found = await this.find(chat.chatId, input.names)
        if (!Array.isArray(found)) {
          return found
        }
        if (!found.every((entry) => this.grants.has(entry.id))) {
          return chatSecretFailure('approval_timeout')
        }
      }
      const env: Record<string, string> = {}
      for (const entry of found) {
        env[entry.name] = await this.deps.vault.open(entry)
      }
      // Opening takes time: a value deleted or replaced meanwhile is not handed out.
      const still = new Set((await this.held(chat.chatId)).map((entry) => entry.id))
      return found.every((entry) => still.has(entry.id))
        ? { ok: true, env }
        : chatSecretFailure('secret_not_found')
    } catch (error) {
      return storageFailure(error)
    }
  }

  approvalRequests(sessionId: string): ChatSecretApprovalRequest[] {
    const chat = this.deps.chatOf(sessionId)
    return chat ? this.approvals.list(chat.chatId) : []
  }

  onApprovalsChange(listener: () => void): () => void {
    return this.approvals.onChange(listener)
  }

  decide(sessionId: string, requestId: string, allow: boolean): boolean {
    const chat = this.deps.chatOf(sessionId)
    const entryIds = chat ? this.approvals.decide(chat.chatId, requestId, allow) : null
    if (entryIds && allow) {
      // Before the waiting command resumes: its continuation is a later microtask.
      for (const entryId of entryIds) {
        this.grants.add(entryId)
      }
    }
    return entryIds !== null
  }

  /** The token a chat's agent and its subagents present; null where keys can't be used. */
  async tokenFor(sessionId: string): Promise<string | null> {
    const chat = this.deps.chatOf(sessionId)
    if (!chat || this.unsupported(chat)) {
      return null
    }
    return this.deps.vault.issueToken(sessionId, (error) =>
      this.warn('could not save a chat key token', error)
    )
  }

  private async isFromAgent(chatId: string, socket: CallerSocket | undefined): Promise<boolean> {
    const fd = socket?.() ?? null
    if (fd === null) {
      return false
    }
    try {
      const chains = await this.callerProof.chains(fd)
      // Still open on the same descriptor, so the chains are this request's and no later one's.
      return socket?.() === fd && isFromAgentProcess(chains, this.deps.agentProcesses(chatId))
    } catch (error) {
      this.warn('could not tell which process asked for a key', error)
      return false
    }
  }

  private async find(
    chatId: string,
    names: readonly string[]
  ): Promise<ChatSecretEntry[] | ChatSecretFailure> {
    const held = await this.held(chatId)
    const found: ChatSecretEntry[] = []
    for (const name of names) {
      const entry = held.find((candidate) => candidate.name === name)
      if (!entry) {
        return chatSecretFailure('secret_not_found')
      }
      if (isChatSecretExpired(entry, this.now())) {
        void this.sweep()
        return chatSecretFailure('secret_expired')
      }
      found.push(entry)
    }
    return found
  }

  private summary(entry: ChatSecretEntry): ChatSecretSummary {
    return { name: entry.name, expiresAt: entry.expiresAt, allowed: this.grants.has(entry.id) }
  }
}
