import { isOpenBotItemStatus, type BotItem } from './items/bot-items'

/** `done`: every item ended done with its linked issues closed; `canceled`: every item was canceled. */
export type BotChatCompletion = 'done' | 'canceled'

type CompletionItem = Pick<BotItem, 'status' | 'links' | 'chat'>

function hasOpenIssue(item: Pick<BotItem, 'links'>): boolean {
  return item.links.some((link) => link.kind === 'url' && link.issue?.state === 'open')
}

/** A chat ended only when it has items and every one is closed (a done item also needs its linked
 *  GitHub issues closed); a chat with no items, or any still in progress, shows nothing. */
export function botChatCompletion(items: readonly CompletionItem[]): BotChatCompletion | null {
  if (items.length === 0) {
    return null
  }
  let done = false
  for (const item of items) {
    if (isOpenBotItemStatus(item.status)) {
      return null
    }
    if (item.status === 'done') {
      if (hasOpenIssue(item)) {
        return null
      }
      done = true
    }
  }
  return done ? 'done' : 'canceled'
}

/** Each chat's ending, from every item of the list, for the chats that ended. */
export function botChatCompletions(
  items: readonly CompletionItem[]
): ReadonlyMap<string, BotChatCompletion> {
  const byChat = new Map<string, CompletionItem[]>()
  for (const item of items) {
    const list = byChat.get(item.chat.id)
    if (list) {
      list.push(item)
    } else {
      byChat.set(item.chat.id, [item])
    }
  }
  const ended = new Map<string, BotChatCompletion>()
  for (const [chatId, chatItems] of byChat) {
    const completion = botChatCompletion(chatItems)
    if (completion) {
      ended.set(chatId, completion)
    }
  }
  return ended
}
