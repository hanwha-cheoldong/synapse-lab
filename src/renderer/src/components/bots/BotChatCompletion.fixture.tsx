import { defineFixture } from '../../component-fixtures/component-fixture'
import { BotPanelFrame } from '../../component-fixtures/BotPanelFrame'
import {
  botPanelPage,
  fixtureChat,
  fixtureCos,
  stubBotPanel
} from '../../component-fixtures/fixture-bot-panel'
import type { BotActivity } from '../../../../shared/bots/work/bot-activity-model'
import type {
  BotItem,
  BotItemLinkView,
  BotItemStatus
} from '../../../../shared/bots/items/bot-items'

const now = Date.now()
const bot = { ...fixtureCos, name: 'Bot builder' }
const ACTIVITY: BotActivity = {
  workers: [],
  inProgress: [],
  completed: [],
  automations: [],
  waits: [],
  upNext: { state: { running: false, seenAt: 1 }, items: [] }
}
const CHATS = [
  fixtureChat('slack', 'Why ux-designer didn’t reply', {
    origin: 'slack',
    originLabel: '#ui-ux-design'
  }),
  fixtureChat('rollout', 'Paired bots rollout'),
  fixtureChat('draft', 'Draft the release notes'),
  fixtureChat('linear', 'ENG-9312 Duplicate rows', { origin: 'linear' }),
  fixtureChat('layout', 'Feedback on HTML layout')
]

const completionItem = (
  number: number,
  chatId: string,
  status: BotItemStatus,
  links: BotItemLinkView[] = []
): BotItem => ({
  uid: `item-${number}`,
  number,
  owner: { botId: bot.id, name: bot.name },
  title: `Item ${number}`,
  description: null,
  doneMeans: null,
  status,
  chat: { id: chatId, kind: 'chat', title: null },
  madeBy: null,
  question: null,
  closeNote: null,
  wait: null,
  links,
  version: 1,
  lastEventId: 'e1',
  othersLastEventId: 'e1',
  snoozedUntil: null,
  lastActivityAt: now,
  createdAt: now,
  updatedAt: now,
  closedAt: status === 'done' || status === 'canceled' ? now : null
})
const issue = (state: 'open' | 'closed'): BotItemLinkView => ({
  kind: 'url',
  ref: 'https://github.com/acme/app/issues/231',
  issue: { title: 'Issue', state }
})

/** Done (item done, issue closed), canceled, a done item whose issue is open, and a chat with one item still working. */
export const completion = defineFixture({
  width: 350,
  store: { ...botPanelPage(true, 'working'), rightSidebarTab: 'bot-chats' as const },
  setup: stubBotPanel(ACTIVITY, bot, CHATS, [
    completionItem(1, 'slack', 'done', [issue('closed')]),
    completionItem(2, 'rollout', 'canceled'),
    completionItem(3, 'draft', 'done', [issue('open')]),
    completionItem(4, 'linear', 'done'),
    completionItem(5, 'linear', 'working'),
    completionItem(6, 'layout', 'done')
  ]),
  render: () => <BotPanelFrame />
})
