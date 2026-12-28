import { callRuntimeRpc } from '@/runtime/rpc/calls/runtime-rpc-call'
import { runtimeEnvironmentSupportsCapability } from '@/runtime/rpc/compatibility/runtime-capability-proof'
import type {
  ChatSecretFailure,
  ChatSecretStoreResult,
  ChatSecretSummary
} from '../../../../../shared/chat-secrets/chat-secret'
import { CHAT_SECRETS_RUNTIME_CAPABILITY } from '../../../../../shared/chat-secrets/chat-secret-capability'
import type { RuntimeClientTarget } from '../../../../../shared/remote-runtime/host-catalog/runtime-client-target'

/** The chat and the computer that runs its agent, which is where its keys are kept. */
export type ChatSecretScope = { sessionId: string; environmentId: string | null }

export type ChatSecretSupport =
  | { ok: true; weakerProtection: boolean }
  | ChatSecretFailure
  | { ok: false; code: 'server' }

export function chatSecretTarget(scope: ChatSecretScope): RuntimeClientTarget {
  return scope.environmentId === null
    ? { kind: 'local' }
    : { kind: 'environment', environmentId: scope.environmentId }
}

export async function readChatSecretSupport(scope: ChatSecretScope): Promise<ChatSecretSupport> {
  if (
    scope.environmentId !== null &&
    !(await runtimeEnvironmentSupportsCapability(
      scope.environmentId,
      CHAT_SECRETS_RUNTIME_CAPABILITY
    ))
  ) {
    return { ok: false, code: 'server' }
  }
  return callRuntimeRpc<ChatSecretSupport>(chatSecretTarget(scope), 'chatSecrets.support', {
    sessionId: scope.sessionId
  })
}

const listeners = new Set<() => void>()

/** Called after this window stores or deletes a key, so open lists read again. */
export function onChatSecretsChanged(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

const changed = (): void => listeners.forEach((listener) => listener())

export async function listChatSecrets(scope: ChatSecretScope): Promise<ChatSecretSummary[]> {
  const result = await callRuntimeRpc<{ secrets: ChatSecretSummary[] }>(
    chatSecretTarget(scope),
    'chatSecrets.list',
    { sessionId: scope.sessionId }
  )
  return result.secrets
}

export async function storeChatSecrets(
  scope: ChatSecretScope,
  input: { messageId: string; secrets: { name: string; value: string }[]; replace: boolean }
): Promise<ChatSecretStoreResult> {
  const result = await callRuntimeRpc<ChatSecretStoreResult>(
    chatSecretTarget(scope),
    'chatSecrets.store',
    { sessionId: scope.sessionId, ...input }
  )
  changed()
  return result
}

export async function deleteChatSecret(scope: ChatSecretScope, name: string): Promise<void> {
  await callRuntimeRpc(chatSecretTarget(scope), 'chatSecrets.delete', {
    sessionId: scope.sessionId,
    name
  })
  changed()
}

export async function decideChatSecretUse(
  scope: ChatSecretScope,
  requestId: string,
  allow: boolean
): Promise<void> {
  await callRuntimeRpc(chatSecretTarget(scope), 'chatSecrets.decide', {
    sessionId: scope.sessionId,
    requestId,
    allow
  })
  changed()
}
