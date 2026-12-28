import { createContext } from 'react'
import type { ChatSecretScope } from './chat-secret-client'

/** Set only where a pasted key may be kept: a chat's composer and its queued-message editor. */
export const ChatSecretKeepContext = createContext<ChatSecretScope | null>(null)
