import { Ban, CircleCheck } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import type { BotChatCompletion } from '../../../../shared/bots/bot-chat-completion'

export function useBotChatCompletionLabel(completion: BotChatCompletion): string {
  const t = useTranslate()
  return completion === 'done'
    ? t('bots.chats.completionDone', 'Done')
    : t('bots.chats.completionCanceled', 'Canceled')
}

/** A chat whose items and issues all ended: `badge` names it (row, header); `icon` is the tab's glyph. */
export function BotChatCompletionMark({
  completion,
  variant = 'badge',
  className
}: {
  completion: BotChatCompletion
  variant?: 'badge' | 'icon'
  className?: string
}): React.JSX.Element {
  const label = useBotChatCompletionLabel(completion)
  const Icon = completion === 'done' ? CircleCheck : Ban
  const tone = completion === 'done' ? 'text-status-success' : 'text-muted-foreground'
  if (variant === 'icon') {
    return (
      <span
        role="img"
        aria-label={label}
        title={label}
        data-bot-chat-completion={completion}
        className={cn('inline-flex shrink-0', tone, className)}
      >
        <Icon className="size-3" />
      </span>
    )
  }
  return (
    <span
      data-bot-chat-completion={completion}
      className={cn(
        'inline-flex shrink-0 items-center gap-1 rounded-full border px-1.5 text-[10px] leading-[16px] font-semibold',
        completion === 'done'
          ? 'border-status-success-border bg-status-success-background text-status-success'
          : 'border-input bg-muted text-muted-foreground',
        className
      )}
    >
      <Icon className="size-2.5" />
      {label}
    </span>
  )
}
