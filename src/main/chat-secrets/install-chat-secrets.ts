/** Wires the key vault to the chat records of an installed session host. */
import { join } from 'node:path'
import type { AgentSessionRecord } from '../../shared/agent-session/lifecycle/agent-session-record'
import { isOrcaSessionId } from '../../shared/agent-session/identity/orca-session-address'
import { getSecretStore } from '../../shared/secure-storage/secret-store'
import { createCanonicalOrcaSessionResolver } from '../runtime/orchestration/addressing/session-lineage/canonical-orca-session-id'
import { ChatSecretCancellations } from './chat-secret-cancellations'
import type { ChatSecretCallerProof } from './chat-secret-caller-proof'
import { getChatSecretService, setChatSecretService } from './chat-secret-registry'
import { ChatSecretService } from './chat-secret-service'
import { ChatSecretVault } from './chat-secret-vault'

// Lineage is read from this store itself: the published one is still unset at install.
type ChatRecords = {
  latestClearedFrom: (sessionId: string) => string | null
  listRecords: () => readonly AgentSessionRecord[]
  readonly readOnly: boolean
  getRecord: (sessionId: string) => AgentSessionRecord | null | undefined
  listHeldSessionIds: () => readonly string[] | null
}

export function chatSecretVaultPath(stateDirectory: string): string {
  return join(stateDirectory, 'chat-secrets', 'vault.json')
}

/** Purges before returning, so no agent reconnects to a key that should be gone. */
export async function installChatSecrets(
  stateDirectory: string,
  records: ChatRecords,
  overrides: { platform?: NodeJS.Platform; callerProof?: ChatSecretCallerProof } = {}
): Promise<void> {
  getChatSecretService()?.stop()
  const rootOf = (): ((sessionId: string) => string) => {
    // With `latestClearedFrom` the resolver never lists records.
    const resolve = createCanonicalOrcaSessionResolver({
      latestClearedFrom: records.latestClearedFrom,
      listRecords: () => []
    })
    return (sessionId) => (isOrcaSessionId(sessionId) ? resolve(sessionId) : sessionId)
  }
  const service = new ChatSecretService({
    ...overrides,
    vault: new ChatSecretVault(chatSecretVaultPath(stateDirectory), getSecretStore),
    cancellations: new ChatSecretCancellations(
      join(stateDirectory, 'chat-secrets', 'cancelled.json')
    ),
    agentProcesses: (chatId) => {
      const root = rootOf()
      return records.listRecords().flatMap((record) => {
        const { ownerProcess, claimStatus } = record.lease
        return ownerProcess && claimStatus !== 'released' && root(record.sessionId) === chatId
          ? [ownerProcess]
          : []
      })
    },
    chatOf: (sessionId) => {
      const record = records.getRecord(sessionId)
      return record
        ? {
            chatId: rootOf()(sessionId),
            agent: record.provider,
            executionHostId: record.location.executionHostId,
            wslDistro: record.location.wslDistro
          }
        : null
    },
    liveChats: () => {
      const held = records.readOnly ? null : records.listHeldSessionIds()
      if (!held) {
        return null
      }
      // Held ids include chats whose record can't be read just now; those are not gone.
      const sessionIds = new Set([...held, ...records.listRecords().map((r) => r.sessionId)])
      const root = rootOf()
      return { sessionIds, chatIds: new Set([...sessionIds].map(root)) }
    }
  })
  await service.sweep()
  setChatSecretService(service)
}
