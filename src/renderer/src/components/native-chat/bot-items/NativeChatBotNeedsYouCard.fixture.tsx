import { defineFixture } from '../../../component-fixtures/component-fixture'
import { NeedsYouCardView } from './NativeChatBotNeedsYouCard'
import type { BotItemLiveStatus } from './bot-item-live-status'

const QUESTION = 'Share links: view-only by default? Reply with merge to ship it.'
const STATES: readonly BotItemLiveStatus[] = [
  'needs_you',
  'working',
  'waiting',
  'done',
  'canceled',
  'gone'
]

export const statuses = defineFixture({
  width: 560,
  render: () => (
    <div className="flex flex-col gap-1.5 bg-chat-pane p-4">
      {STATES.map((status) => (
        <NeedsYouCardView key={status} status={status} question={QUESTION} onOpen={() => {}} />
      ))}
    </div>
  )
})
