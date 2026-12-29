import { createContext } from 'react'
import type { ChatSecretScope } from './chat-secret-client'

/** A composer whose chat isn't open yet: keys can't be kept there, and it says why. */
export type ChatSecretUnopened = { unopenedAgent: string; environmentId: string | null }

/** Set only where a pasted key may be kept, or will be once the chat opens. */
export const ChatSecretKeepContext = createContext<ChatSecretScope | ChatSecretUnopened | null>(
  null
)
