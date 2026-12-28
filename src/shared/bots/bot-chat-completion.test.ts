import { expect, it } from 'vitest'
import type { BotItemLinkView, BotItemStatus } from './items/bot-items'
import { botChatCompletion, botChatCompletions } from './bot-chat-completion'

const issue = (state: 'open' | 'closed'): BotItemLinkView => ({
  kind: 'url',
  ref: 'https://github.com/o/r/issues/1',
  issue: { title: 'Issue', state }
})
const item = (status: BotItemStatus, links: BotItemLinkView[] = [], chatId = 'c1') => ({
  status,
  links,
  chat: { id: chatId, kind: 'chat' as const, title: null }
})

it('marks a chat ended only when every item is closed and done items have closed issues', () => {
  expect(botChatCompletion([item('done', [issue('closed')])])).toBe('done')
  expect(botChatCompletion([item('done')])).toBe('done')
  expect(botChatCompletion([item('done', [issue('open')])])).toBeNull()
  expect(botChatCompletion([item('canceled', [issue('open')])])).toBe('canceled')
  expect(botChatCompletion([item('done'), item('canceled')])).toBe('done')
  expect(botChatCompletion([item('done'), item('working')])).toBeNull()
  expect(botChatCompletion([])).toBeNull()
})

it('lists the ended chats among the items of several', () => {
  const ended = botChatCompletions([
    item('done', [], 'a'),
    item('needs_you', [], 'b'),
    item('canceled', [], 'c'),
    item('done', [], 'b')
  ])
  expect([...ended]).toEqual([
    ['a', 'done'],
    ['c', 'canceled']
  ])
})
