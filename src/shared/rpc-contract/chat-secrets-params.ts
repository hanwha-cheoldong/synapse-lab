import * as z from 'zod'
import {
  CHAT_SECRET_VALUE_MAX_LENGTH,
  CHAT_SECRETS_PER_CHAT_MAX
} from '../chat-secrets/chat-secret'
import { lazyZodSchema } from '../schema/lazy-zod-schema'
import {
  Identifier,
  SessionId
} from './structured-agent-session/structured-agent-session-identifiers'

const Name = lazyZodSchema(() => z.string().min(1).max(64))

export const ChatSecretSessionParams = lazyZodSchema(() => z.strictObject({ sessionId: SessionId }))

export const ChatSecretStoreParams = lazyZodSchema(() =>
  z.strictObject({
    sessionId: SessionId,
    messageId: Identifier('Missing messageId').optional(),
    secrets: z
      .array(z.strictObject({ name: Name, value: z.string().max(CHAT_SECRET_VALUE_MAX_LENGTH) }))
      .min(1)
      .max(CHAT_SECRETS_PER_CHAT_MAX),
    replace: z.boolean().optional()
  })
)

export const ChatSecretDeleteParams = lazyZodSchema(() =>
  z.strictObject({ sessionId: SessionId, name: Name })
)

export const ChatSecretDecideParams = lazyZodSchema(() =>
  z.strictObject({
    sessionId: SessionId,
    requestId: Identifier('Missing requestId'),
    allow: z.boolean()
  })
)

export const ChatSecretResolveParams = lazyZodSchema(() =>
  z.strictObject({
    token: z.string().min(1).max(200),
    names: z.array(Name).min(1).max(CHAT_SECRETS_PER_CHAT_MAX),
    command: z.string().max(4000)
  })
)

export const ChatSecretUnsubscribeParams = lazyZodSchema(() =>
  z.strictObject({ subscriptionId: Identifier('Missing subscriptionId') })
)
