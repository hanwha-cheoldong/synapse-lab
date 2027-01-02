import { useMemo } from 'react'
import type { BotRef } from '@/lib/bot-hosts'
import type { BotChatTreeChat } from '../../../../shared/bots/chat-tree/bot-chat-tree'
import { LOCAL_EXECUTION_HOST_ID } from '../../../../shared/execution-host/execution-host'
import { botHomeOfSession, isOwnBotHome } from '../../../../shared/bots/chats/bot-home-of'
import type { Bot } from '../../../../shared/bot-types'
import {
  botChatCompletion,
  botChatCompletions,
  type BotChatCompletion
} from '../../../../shared/bots/bot-chat-completion'
import { useBotChatItems, useBotItems } from './items/list/use-bot-items'

const NO_ENDED: ReadonlyMap<string, BotChatCompletion> = new Map()

/** Which of the bot's chats ended, from the list its Items tab shares; null bot reads nothing. */
export function useBotChatCompletions(bot: Bot | null): ReadonlyMap<string, BotChatCompletion> {
  const { read } = useBotItems(bot)
  return useMemo(() => (read ? botChatCompletions(read.items) : NO_ENDED), [read])
}

const NO_BOT: BotRef = { hostId: LOCAL_EXECUTION_HOST_ID, id: '' }

/** One chat's ending, read for that chat alone so older closed items still count; null chat reads nothing. */
export function useBotChatCompletion(
  bot: Bot | null,
  chatId: string | null
): BotChatCompletion | null {
  // A Home is a standing chat, never ended.
  const scoped =
    bot !== null && chatId !== null && !isOwnBotHome(bot, chatId) && !botHomeOfSession(bot, chatId)
  const { read } = useBotChatItems(
    bot ? { hostId: bot.hostId, id: bot.id } : NO_BOT,
    scoped ? [chatId] : null
  )
  return useMemo(() => (scoped && read ? botChatCompletion(read.items) : null), [scoped, read])
}

/** A listed chat's ending; a Home chat never ends, and a chat a /clear moved on keeps its first id's items. */
export function botChatListCompletion(
  completions: ReadonlyMap<string, BotChatCompletion>,
  chat: Pick<BotChatTreeChat, 'chatId' | 'origin' | 'homeOf'>
): BotChatCompletion | null {
  return chat.origin === 'home' || chat.homeOf ? null : (completions.get(chat.chatId) ?? null)
}
