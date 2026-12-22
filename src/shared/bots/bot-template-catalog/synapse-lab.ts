import type { BotTemplate } from '../bot-templates'
import { BOT_TEMPLATES_SYNAPSE_LAB_CODING } from './electron-coding'
import { BOT_TEMPLATES_MOBILE_CODING } from './mobile-coding'
import { BOT_TEMPLATES_SERVER_CODING } from './server-coding'

const BOT_TEMPLATE_PRODUCT_PLANNING: BotTemplate = {
  id: 'product-planning',
  category: 'synapse-lab',
  name: 'Mobile product planning',
  line: 'Plans across Android, iOS, and Mobile Web: validates the why, writes PRDs & shared contracts, and slices dev-ready items.',
  firstChat:
    'Share a product idea, doc, or initiative. It validates the problem, drafts a 3-platform PRD and shared capability contract (Android, iOS, Mobile Web), and slices work into self-contained briefs for dev CoBots to review and build.',
  mascot: 'PLN',
  watches: 'Product ideas, docs, Linear issues, and Android/iOS/Mobile Web CoBot feedback',
  does: 'Validates product direction, locks 3-platform PRDs and shared bridge/API contracts, and slices verifiable work for Android, iOS, and Mobile Web CoBots.',
  reports: 'Here, when you ask and Mondays at 9:30 AM',
  connectors: ['linear'],
  schedules: [
    {
      id: 'weekly-planning-sync',
      when: 'Mondays at 9:30 AM',
      what: 'Planning & open decisions sync',
      rrule: '30 9 * * 1',
      prompt:
        'Review active PRDs, 3-platform capability contracts, and delegated [AND]/[IOS]/[MWB] work items, then post a concise summary of progress, dev-bot review blockers, and open product decisions.'
    }
  ],
  events: [],
  skills: ['product-lens', 'prd-authoring', 'product-capability', 'work-breakdown'],
  example: [
    'Drafted 3-platform PRD + WebView bridge contract for PIN Lock; sliced [AND], [IOS], and [MWB] work items with DoD.',
    'Synced 2 blocking bridge/UX decisions from Android, iOS, and Mobile Web feasibility reviews before coding started.'
  ]
}

export const BOT_TEMPLATES_SYNAPSE_LAB: readonly BotTemplate[] = [
  BOT_TEMPLATE_PRODUCT_PLANNING,
  ...BOT_TEMPLATES_MOBILE_CODING,
  ...BOT_TEMPLATES_SERVER_CODING,
  ...BOT_TEMPLATES_SYNAPSE_LAB_CODING
]
