/** A chat's stored keys. The person at this computer manages and allows them; only this host's own
 *  CLI, run by the chat's agent, is handed values. */
import {
  ChatSecretDecideParams,
  ChatSecretDeleteParams,
  ChatSecretResolveParams,
  ChatSecretSessionParams,
  ChatSecretStoreParams,
  ChatSecretUnsubscribeParams
} from '../../../../shared/rpc-contract/chat-secrets-params'
import { getChatSecretService } from '../../../chat-secrets/chat-secret-registry'
import { chatSecretFailure } from '../../../chat-secrets/chat-secret-failures'
import type { ChatSecretService } from '../../../chat-secrets/chat-secret-service'
import { isPersonRpcCaller } from '../callers/rpc-caller-identity'
import { defineMethod, defineStreamingMethod, notShared, type RpcContext } from '../core'
import { streamUntilClosed } from './orchestration/crew-methods'

async function service(ctx: RpcContext): Promise<ChatSecretService> {
  await ctx.runtime.ensureStructuredAgentSessionHost()
  const installed = getChatSecretService()
  if (!installed) {
    throw new Error('chat_secrets_unavailable')
  }
  return installed
}

/** An agent must not store, read about or allow keys for itself. */
function assertPerson(ctx: RpcContext): void {
  if (!isPersonRpcCaller(ctx) || ctx.clientKind === 'mobile') {
    throw new Error('forbidden')
  }
}

/** Changing or allowing keys takes the app's own window: a pairing can be made from a shell. */
function isDesktop(ctx: RpcContext): boolean {
  return ctx.caller?.kind === 'desktop' && ctx.plugin === undefined
}

function assertDesktop(ctx: RpcContext): void {
  if (!isDesktop(ctx)) {
    throw new Error('forbidden')
  }
}

export const CHAT_SECRET_METHODS = [
  defineMethod({
    name: 'chatSecrets.support',
    ...notShared('workspace'),
    callers: { phone: 'refused', teammate: 'refused' },
    params: ChatSecretSessionParams,
    handler: async (params, ctx) => {
      assertPerson(ctx)
      // Never offer what `store` would refuse.
      return isDesktop(ctx)
        ? (await service(ctx)).support(params.sessionId)
        : chatSecretFailure('unsupported_remote')
    }
  }),
  defineMethod({
    name: 'chatSecrets.store',
    ...notShared('workspace'),
    callers: { phone: 'refused', teammate: 'refused' },
    params: ChatSecretStoreParams,
    handler: async (params, ctx) => {
      assertDesktop(ctx)
      return (await service(ctx)).store(params)
    }
  }),
  defineMethod({
    name: 'chatSecrets.list',
    ...notShared('workspace'),
    callers: { phone: 'refused', teammate: 'refused' },
    params: ChatSecretSessionParams,
    handler: async (params, ctx) => {
      assertPerson(ctx)
      return { secrets: await (await service(ctx)).list(params.sessionId) }
    }
  }),
  defineMethod({
    name: 'chatSecrets.delete',
    ...notShared('workspace'),
    callers: { phone: 'refused', teammate: 'refused' },
    params: ChatSecretDeleteParams,
    handler: async (params, ctx) => {
      assertDesktop(ctx)
      return { deleted: await (await service(ctx)).delete(params.sessionId, params.name) }
    }
  }),
  defineMethod({
    name: 'chatSecrets.approvals',
    ...notShared('workspace'),
    callers: { phone: 'refused', teammate: 'refused' },
    params: ChatSecretSessionParams,
    handler: async (params, ctx) => {
      assertPerson(ctx)
      return { requests: (await service(ctx)).approvalRequests(params.sessionId) }
    }
  }),
  defineStreamingMethod({
    name: 'chatSecrets.approvalsSubscribe',
    ...notShared('workspace'),
    callers: { phone: 'refused', teammate: 'refused' },
    params: ChatSecretSessionParams,
    handler: async (params, ctx, emit) => {
      assertPerson(ctx)
      const secrets = await service(ctx)
      const send = (): void =>
        emit({ type: 'requests', requests: secrets.approvalRequests(params.sessionId) })
      await streamUntilClosed(
        'chat-secret-approvals',
        ctx,
        () => emit({ type: 'end' }),
        () => {
          const stop = secrets.onApprovalsChange(send)
          send()
          return stop
        }
      )
    }
  }),
  defineMethod({
    name: 'chatSecrets.approvalsUnsubscribe',
    ...notShared('workspace'),
    callers: { phone: 'refused', teammate: 'refused' },
    params: ChatSecretUnsubscribeParams,
    handler: (params, ctx) => {
      assertPerson(ctx)
      ctx.runtime.releaseSubscriptionByRequest(ctx.connectionId, params.subscriptionId)
      return { unsubscribed: true }
    }
  }),
  defineMethod({
    name: 'chatSecrets.decide',
    ...notShared('workspace'),
    callers: { phone: 'refused', teammate: 'refused' },
    params: ChatSecretDecideParams,
    handler: async (params, ctx) => {
      assertDesktop(ctx)
      const decided = (await service(ctx)).decide(params.sessionId, params.requestId, params.allow)
      return { decided }
    }
  }),
  defineMethod({
    name: 'chatSecrets.resolve',
    ...notShared('workspace'),
    callers: { phone: 'refused', teammate: 'refused' },
    params: ChatSecretResolveParams,
    handler: async (params, ctx) => {
      // Values never leave this computer: not over pairing, not through the plugin bridge.
      if (ctx.caller?.kind !== 'local-cli' || ctx.plugin !== undefined) {
        return chatSecretFailure('access_denied')
      }
      return (await service(ctx)).resolve({
        ...params,
        ...(ctx.localSocketFd ? { callerSocket: ctx.localSocketFd } : {}),
        ...(ctx.signal ? { signal: ctx.signal } : {})
      })
    }
  })
]
