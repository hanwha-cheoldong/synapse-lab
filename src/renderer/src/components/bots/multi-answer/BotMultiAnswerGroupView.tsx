import React, { useState } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/i18n/use-translate'
import {
  multiAnswerHoldsComposer,
  multiAnswerPending,
  questionAsksForEdit,
  type MultiAnswerGroup
} from '../../../../../shared/bots/bot-multi-answer'
import { BotMultiAnswerCard } from './BotMultiAnswerCard'
import { multiAnswerAgentLabel } from './BotMultiAnswerAgentName'

/** A group while it is open: every AI's answer side by side, wrapping to a stack when the chat is narrow. */
function OpenGroup({
  group,
  onStop,
  onRetry,
  onPick,
  onCancel
}: {
  group: MultiAnswerGroup
  onStop: (agent: string) => void
  onRetry: (agent: string) => void
  onPick: (agent: string) => void
  onCancel: () => void
}): React.JSX.Element {
  const t = useTranslate()
  return (
    <section
      data-multi-answer-group={group.id}
      className="flex flex-col gap-2 rounded-lg border border-border bg-background p-3"
    >
      <header className="flex items-start gap-2">
        <p className="line-clamp-2 min-w-0 flex-1 text-sm font-medium">{group.question}</p>
        <Button size="sm" variant="ghost" onClick={onCancel}>
          {t('bots.multiAnswer.cancel', 'Cancel comparison')}
        </Button>
      </header>
      <p className="text-2xs text-muted-foreground">
        {t(
          'bots.multiAnswer.readOnlyNote',
          'While comparing, each AI only reads and searches. Nothing in your folder changes.'
        )}
        {questionAsksForEdit(group.question)
          ? ` ${t(
              'bots.multiAnswer.editNote',
              'You can keep going and make changes after you pick an answer.'
            )}`
          : ''}
      </p>
      {multiAnswerHoldsComposer(group) ? null : (
        <p className="text-xs text-destructive" data-multi-answer-all-failed>
          {t(
            'bots.multiAnswer.allFailed',
            'None of the answers could be used. Ask again, or close this comparison to chat as usual.'
          )}
        </p>
      )}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(260px,1fr))] gap-2">
        {group.answers.map((answer) => (
          <BotMultiAnswerCard
            key={answer.sessionId}
            answer={answer}
            canAct
            onStop={() => onStop(answer.agent)}
            onRetry={() => onRetry(answer.agent)}
            onPick={() => onPick(answer.agent)}
          />
        ))}
      </div>
    </section>
  )
}

/** A group after one answer was picked: that choice and the others, folded until opened. */
function FoldedGroup({ group }: { group: MultiAnswerGroup }): React.JSX.Element {
  const t = useTranslate()
  const [open, setOpen] = useState(false)
  const [openAgents, setOpenAgents] = useState<ReadonlySet<string>>(new Set())
  const picked = group.picked?.agent
  return (
    <section
      data-multi-answer-folded={group.id}
      className="flex flex-col rounded-lg border border-border bg-background"
    >
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-accent"
      >
        {open ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
        <span className="min-w-0 flex-1 truncate">{group.question}</span>
        <span className="shrink-0 text-2xs text-muted-foreground">
          {t(
            'bots.multiAnswer.foldedSummary',
            'Compared {{count}} AIs · continued with {{agent}}',
            {
              count: group.answers.length,
              agent: picked ? multiAnswerAgentLabel(picked) : ''
            }
          )}
        </span>
      </button>
      {open ? (
        <div className="flex flex-col gap-2 border-t border-border p-3">
          {group.answers.map((answer) => {
            const isPicked = answer.agent === picked
            const shown = isPicked || openAgents.has(answer.agent)
            return (
              <div key={answer.sessionId} className="flex flex-col gap-1">
                {isPicked ? null : (
                  <button
                    type="button"
                    aria-expanded={shown}
                    onClick={() =>
                      setOpenAgents((current) => {
                        const next = new Set(current)
                        if (!next.delete(answer.agent)) {
                          next.add(answer.agent)
                        }
                        return next
                      })
                    }
                    className="flex items-center gap-2 text-left text-xs text-muted-foreground hover:text-foreground"
                  >
                    {shown ? (
                      <ChevronDown className="size-3" />
                    ) : (
                      <ChevronRight className="size-3" />
                    )}
                    {t('bots.multiAnswer.foldedAnswer', 'Answer from {{agent}} (not used)', {
                      agent: multiAnswerAgentLabel(answer.agent)
                    })}
                  </button>
                )}
                {shown ? (
                  <BotMultiAnswerCard answer={answer} canAct={false} picked={isPicked} />
                ) : null}
              </div>
            )
          })}
        </div>
      ) : null}
    </section>
  )
}

export function BotMultiAnswerGroupView(props: {
  group: MultiAnswerGroup
  onStop: (agent: string) => void
  onRetry: (agent: string) => void
  onPick: (agent: string) => void
  onCancel: () => void
}): React.JSX.Element | null {
  if (props.group.cancelled) {
    return null
  }
  return multiAnswerPending(props.group) ? (
    <OpenGroup {...props} />
  ) : (
    <FoldedGroup group={props.group} />
  )
}
