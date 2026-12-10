import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/class-names'
import { useBotForWorkspace, useBotGroupForWorkspace } from '@/components/bots/bot-workspace'
import { openBotItem } from '@/components/bots/items/bot-item-open'
import { BotItemStatusIcon } from '@/components/bots/items/BotItemStatusIcon'
import { botItemStatusName } from '@/components/bots/items/bot-item-status-name'
import type { Bot } from '../../../../../shared/bot-types'
import { botItemQuestionLine } from '../../../../../shared/bots/bot-item-ask'
import type { NativeChatBotAskedItem } from '../../../../../shared/native-chat/transcript/bot-chat/native-chat-bot-chat-rows'
import { useNativeChatVisualOwner } from '../media/visuals/native-chat-visual-owner'
import { useBotItemLiveStatus, type BotItemLiveStatus } from './bot-item-live-status'

export function NeedsYouCardView({
  status,
  question,
  onOpen
}: {
  status: BotItemLiveStatus
  question: string
  onOpen?: () => void
}): React.JSX.Element {
  const t = useTranslate()
  // Only an item that still needs the owner keeps the orange tag and the filled Open button.
  const asking = status === 'needs_you'
  return (
    <div
      data-bot-needs-you={asking ? '' : undefined}
      data-bot-asked-status={status}
      className="flex items-start gap-2 py-1"
    >
      {asking ? (
        <span className="mt-0.5 shrink-0 rounded-full bg-agent-question/[0.12] px-1.5 py-px text-xs font-medium text-agent-question-text dark:text-agent-question">
          {t('components.native-chat.needsYou.tag', 'Needs you')}
        </span>
      ) : status === 'loading' || status === 'gone' ? null : (
        <span className="mt-0.5 inline-flex shrink-0 items-center gap-1 rounded-full bg-muted px-1.5 py-px text-xs font-medium text-muted-foreground">
          <BotItemStatusIcon status={status} />
          {botItemStatusName(status, t)}
        </span>
      )}
      <p
        className={cn(
          'line-clamp-2 min-w-0 grow whitespace-pre-line text-sm',
          asking ? 'text-chat-foreground-strong' : 'text-muted-foreground'
        )}
      >
        {botItemQuestionLine(question) || question}
      </p>
      {onOpen ? (
        <Button
          type="button"
          size="xs"
          variant={asking ? 'outline' : 'ghost-muted'}
          className="shrink-0"
          onClick={onOpen}
        >
          {asking
            ? t('components.native-chat.needsYou.open', 'Open')
            : t('components.native-chat.needsYou.details', 'View details')}
        </Button>
      ) : null}
    </div>
  )
}

function NeedsYouCard({
  bot,
  item,
  ownerBotId
}: {
  bot: Bot
  item: NativeChatBotAskedItem
  ownerBotId?: string
}): React.JSX.Element {
  const status = useBotItemLiveStatus(bot, item.uid)
  return (
    <NeedsYouCardView
      status={status}
      question={item.question}
      onOpen={() => openBotItem(bot, item.uid, ownerBotId)}
    />
  )
}

export function NativeChatBotNeedsYouCards({
  items,
  ownerBotId
}: {
  items: readonly NativeChatBotAskedItem[]
  ownerBotId?: string
}): React.JSX.Element {
  const worktreeId = useNativeChatVisualOwner()?.worktreeId ?? null
  const bot = useBotForWorkspace(worktreeId)
  const group = useBotGroupForWorkspace(bot ? null : worktreeId)
  const home = bot ?? group
  return (
    <div className="flex flex-col gap-1.5">
      {items.map((item) =>
        bot ? (
          <NeedsYouCard
            key={item.questionId ?? item.uid}
            bot={bot}
            item={item}
            ownerBotId={ownerBotId}
          />
        ) : (
          <NeedsYouCardView
            key={item.questionId ?? item.uid}
            status="needs_you"
            question={item.question}
            onOpen={home ? () => openBotItem(home, item.uid, ownerBotId) : undefined}
          />
        )
      )}
    </div>
  )
}
