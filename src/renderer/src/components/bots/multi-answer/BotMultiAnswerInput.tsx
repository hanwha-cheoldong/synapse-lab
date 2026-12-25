import React, { useRef, useState } from 'react'
import { Send, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { NativeChatPastedKeyChoices } from '@/components/native-chat/paste/pasted-key/NativeChatPastedKeyChoices'
import { pastedKeyFieldHandlers } from '@/components/native-chat/paste/pasted-key/pasted-key-field'
import { holdSendForPastedKey } from '@/components/native-chat/paste/pasted-key/pasted-key-tokens'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import {
  MULTI_ANSWER_MAX_AGENTS,
  MULTI_ANSWER_MIN_AGENTS,
  type MultiAnswerAgentChoice
} from '../../../../../shared/bots/bot-multi-answer'
import { BotMultiAnswerAgentName, multiAnswerAgentLabel } from './BotMultiAnswerAgentName'

/** The question box while asking several AIs: pick 2-3 AIs, type, send. While an answer is awaiting its
 *  pick it shows why nothing can be sent. */
export function BotMultiAnswerInput({
  agents,
  initialSelection,
  waitingForPick,
  busy,
  onSend,
  onClose
}: {
  agents: readonly MultiAnswerAgentChoice[]
  initialSelection: readonly string[]
  waitingForPick: boolean
  busy: boolean
  onSend: (question: string, agents: readonly string[]) => void
  onClose: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const [text, setText] = useState('')
  const fieldRef = useRef<HTMLTextAreaElement>(null)
  const [selected, setSelected] = useState<readonly string[]>(() =>
    initialSelection.filter((agent) =>
      agents.some((entry) => entry.agent === agent && entry.selectable)
    )
  )
  const toggle = (agent: string): void =>
    setSelected((current) =>
      current.includes(agent)
        ? current.filter((entry) => entry !== agent)
        : current.length < MULTI_ANSWER_MAX_AGENTS
          ? [...current, agent]
          : current
    )
  const ready = selected.length >= MULTI_ANSWER_MIN_AGENTS && text.trim() !== '' && !busy
  const send = (): void => {
    if (ready && !holdSendForPastedKey(text)) {
      onSend(text.trim(), selected)
    }
  }
  const reasonOf = (entry: MultiAnswerAgentChoice): string =>
    entry.reason === 'unsupported'
      ? t(
          'bots.multiAnswer.unsupportedReason',
          'Read-only can’t be guaranteed for this AI, so it can’t be used to compare.'
        )
      : t(
          'bots.multiAnswer.unavailableReason',
          'This AI isn’t ready: it needs to be installed and signed in.'
        )
  const unselectableGroups = (['unsupported', 'unavailable'] as const)
    .map(
      (reason) =>
        [
          reason,
          agents
            .filter((entry) => !entry.selectable && (entry.reason ?? 'unavailable') === reason)
            .map((entry) => multiAnswerAgentLabel(entry.agent))
        ] as const
    )
    .filter(([, names]) => names.length > 0)
  return (
    <div
      data-multi-answer-input
      className="mx-3 mb-3 flex flex-col gap-2 rounded-lg border border-border bg-card p-3"
    >
      <div className="flex items-start gap-2">
        <div className="flex min-w-0 flex-1 flex-wrap gap-1.5" role="group">
          {agents.map((entry) => {
            const on = selected.includes(entry.agent)
            const full = !on && selected.length >= MULTI_ANSWER_MAX_AGENTS
            const disabled = !entry.selectable || full || waitingForPick
            const chip = (
              <button
                key={entry.agent}
                type="button"
                aria-pressed={on}
                aria-disabled={disabled}
                data-multi-answer-chip={entry.agent}
                onClick={() => !disabled && toggle(entry.agent)}
                className={cn(
                  'inline-flex h-7 items-center rounded-md border px-2 text-xs',
                  on ? 'border-ring bg-accent' : 'border-border',
                  disabled ? 'cursor-not-allowed opacity-50' : 'hover:bg-accent'
                )}
              >
                <BotMultiAnswerAgentName agent={entry.agent} />
              </button>
            )
            const tip = !entry.selectable
              ? reasonOf(entry)
              : full
                ? t('bots.multiAnswer.maxReason', 'You can pick up to {{count}} AIs.', {
                    count: MULTI_ANSWER_MAX_AGENTS
                  })
                : null
            return tip ? (
              <Tooltip key={entry.agent}>
                <TooltipTrigger asChild>{chip}</TooltipTrigger>
                <TooltipContent side="top" sideOffset={4}>
                  {tip}
                </TooltipContent>
              </Tooltip>
            ) : (
              chip
            )
          })}
        </div>
        <Button
          size="icon-sm"
          variant="ghost"
          onClick={onClose}
          aria-label={t('bots.multiAnswer.turnOff', 'Turn off asking several AIs')}
        >
          <X className="size-4" />
        </Button>
      </div>
      {unselectableGroups.map(([reason, names]) => (
        <p key={reason} className="text-2xs text-muted-foreground">
          {names.join(', ')}: {reasonOf({ agent: '', selectable: false, reason })}
        </p>
      ))}
      <NativeChatPastedKeyChoices text={text} getField={() => fieldRef.current} />
      <div className="flex items-end gap-2">
        <Textarea
          ref={fieldRef}
          {...pastedKeyFieldHandlers}
          value={text}
          disabled={waitingForPick}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault()
              send()
            }
          }}
          placeholder={
            waitingForPick
              ? t('bots.multiAnswer.pickFirst', 'Pick an answer to continue')
              : t('bots.multiAnswer.placeholder', 'Ask a question to several AIs at once')
          }
          className="min-h-16 flex-1"
        />
        <Button
          size="icon"
          onClick={send}
          disabled={!ready}
          aria-label={t('bots.multiAnswer.send', 'Ask')}
        >
          <Send className="size-4" />
        </Button>
      </div>
      {!waitingForPick && selected.length < MULTI_ANSWER_MIN_AGENTS ? (
        <p className="text-2xs text-muted-foreground">
          {t(
            'bots.multiAnswer.needTwo',
            'Pick at least {{count}} AIs. To ask just one, turn this off and use the usual message box.',
            { count: MULTI_ANSWER_MIN_AGENTS }
          )}
        </p>
      ) : null}
    </div>
  )
}
