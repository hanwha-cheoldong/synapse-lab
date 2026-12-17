import React, { useEffect, useState } from 'react'
import { installWindowVisibilityInterval } from '@/lib/window-activity/window-visibility-interval'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { useTranslate } from '@/i18n/use-translate'
import { NativeChatMarkdown } from '@/components/native-chat/markdown/NativeChatMarkdown'
import type { MultiAnswer } from '../../../../../shared/bots/bot-multi-answer'
import { describeMultiAnswerFailure } from '../../../../../shared/bots/bot-multi-answer-failure'
import { BotMultiAnswerAgentName } from './BotMultiAnswerAgentName'

export function multiAnswerStatusKey(answer: MultiAnswer): string {
  if (answer.status !== 'failed') {
    return answer.status
  }
  const code = describeMultiAnswerFailure(answer).code
  return code === 'notLoggedIn'
    ? 'loginNeeded'
    : code === 'usageLimited'
      ? 'usageLimited'
      : 'failed'
}

function useElapsed(answer: MultiAnswer): number {
  const [now, setNow] = useState(() => Date.now())
  const running = answer.status === 'running'
  useEffect(() => {
    if (!running) {
      return
    }
    return installWindowVisibilityInterval({ run: () => setNow(Date.now()), intervalMs: 1000 })
  }, [running])
  return Math.max(0, Math.round(((answer.endedAt ?? now) - answer.startedAt) / 1000))
}

function seconds(total: number): string {
  return total >= 60
    ? `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
    : `${total}s`
}

/** One AI's answer: its name and model, its state and time, the text so far, and what the owner can do. */
export function BotMultiAnswerCard({
  answer,
  canAct,
  onStop,
  onRetry,
  onPick,
  picked = false
}: {
  answer: MultiAnswer
  canAct: boolean
  onStop?: () => void
  onRetry?: () => void
  onPick?: () => void
  picked?: boolean
}): React.JSX.Element {
  const t = useTranslate()
  const elapsed = useElapsed(answer)
  const statusKey = multiAnswerStatusKey(answer)
  const labels: Record<string, string> = {
    running: t('bots.multiAnswer.status.running', 'Answering'),
    done: t('bots.multiAnswer.status.done', 'Done'),
    failed: t('bots.multiAnswer.status.failed', 'Failed'),
    stopped: t('bots.multiAnswer.status.stopped', 'Stopped'),
    interrupted: t('bots.multiAnswer.status.interrupted', 'Interrupted'),
    loginNeeded: t('bots.multiAnswer.status.loginNeeded', 'Sign-in needed'),
    usageLimited: t('bots.multiAnswer.status.usageLimited', 'Usage limit reached')
  }
  const reasons: Record<string, string> = {
    notLoggedIn: t(
      'bots.multiAnswer.reason.notLoggedIn',
      'This AI is not signed in. Sign in from its CLI, then try again.'
    ),
    usageLimited: t(
      'bots.multiAnswer.reason.usageLimited',
      'This AI has run out of credit or hit its usage limit. Try again later or use another AI.'
    ),
    timedOut: t(
      'bots.multiAnswer.reason.timedOut',
      'This AI took too long to answer, so it was stopped.'
    ),
    unavailable: t(
      'bots.multiAnswer.reason.unavailable',
      'This AI could not be started. Check that it is installed and signed in.'
    ),
    unknown: t('bots.multiAnswer.reason.unknown', 'This AI failed with an unexpected error.')
  }
  const failure = answer.status === 'failed' ? describeMultiAnswerFailure(answer) : undefined
  const canPick =
    canAct && onPick && (answer.status === 'done' || answer.status === 'stopped') && answer.text
  return (
    <div
      data-multi-answer-agent={answer.agent}
      data-multi-answer-status={answer.status}
      className="flex min-h-0 min-w-0 flex-col rounded-md border border-border bg-card"
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-border px-3 py-2 text-sm">
        <span className="shrink-0">
          <BotMultiAnswerAgentName agent={answer.agent} />
        </span>
        <span
          title={answer.model}
          className="min-w-0 flex-1 basis-16 break-words text-2xs text-muted-foreground"
        >
          {answer.model ?? t('bots.multiAnswer.defaultModel', 'Default model')}
        </span>
        <span className="ml-auto flex shrink-0 items-center gap-1.5">
          <Badge variant={answer.status === 'failed' ? 'destructive' : 'secondary'}>
            {answer.status === 'running' ? <Loader2 className="size-3 animate-spin" /> : null}
            {labels[statusKey]}
          </Badge>
          <span className="text-2xs tabular-nums text-muted-foreground">{seconds(elapsed)}</span>
        </span>
      </div>
      <div className="scrollbar-sleek max-h-64 min-h-16 overflow-y-auto px-3 py-2 text-sm">
        {answer.text && (failure?.showText ?? true) ? (
          <NativeChatMarkdown content={answer.text} streaming={answer.status === 'running'} />
        ) : answer.status === 'running' ? (
          <span className="text-muted-foreground">
            {t('bots.multiAnswer.waiting', 'Waiting for the first words…')}
          </span>
        ) : null}
        {failure ? (
          <div
            className="flex flex-col gap-1.5 [&:not(:first-child)]:mt-2"
            data-multi-answer-failure
          >
            <p className="break-words text-destructive">{reasons[failure.code]}</p>
            {failure.detail ? (
              <details className="text-2xs text-muted-foreground">
                <summary className="cursor-pointer select-none">
                  {t('bots.multiAnswer.reason.details', 'Technical details')}
                </summary>
                <p className="mt-1 whitespace-pre-wrap break-words font-mono">{failure.detail}</p>
              </details>
            ) : null}
          </div>
        ) : null}
      </div>
      {answer.blocked > 0 ? (
        <p className="border-t border-border px-3 py-1.5 text-2xs text-muted-foreground">
          {t(
            'bots.multiAnswer.blocked',
            'Read-only: {{count}} attempt to change something was blocked.',
            { count: answer.blocked }
          )}
        </p>
      ) : null}
      {canAct || picked ? (
        <div className="flex items-center justify-end gap-2 border-t border-border px-3 py-2">
          {picked ? (
            <span className="mr-auto text-2xs text-muted-foreground">
              {t('bots.multiAnswer.picked', 'Continuing with this answer')}
            </span>
          ) : null}
          {answer.status === 'running' && onStop ? (
            <Button size="sm" variant="ghost" onClick={onStop}>
              {t('bots.multiAnswer.stop', 'Stop')}
            </Button>
          ) : null}
          {answer.status !== 'running' && answer.status !== 'done' && onRetry && canAct ? (
            <Button size="sm" variant="outline" onClick={onRetry}>
              {t('bots.multiAnswer.retry', 'Try again')}
            </Button>
          ) : null}
          {canPick ? (
            <Button size="sm" onClick={onPick}>
              {t('bots.multiAnswer.pick', 'Continue with this answer')}
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
