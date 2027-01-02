import React, { useCallback, useMemo, useState } from 'react'
import { Columns2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/i18n/use-translate'
import { useBotChatOwner } from '../chats/use-bot-chat-identity'
import type { NativeChatStructuredViewProps } from '../../native-chat/native-chat-view-types'
import { multiAnswerHoldsComposer } from '../../../../../shared/bots/bot-multi-answer'
import { buildAgentSessionHandoffContext } from '../../../../../shared/native-chat/transcript/agent-session-handoff-context'
import type { NativeChatMessage } from '../../../../../shared/native-chat/native-chat-types'
import { BotMultiAnswerGroupView } from './BotMultiAnswerGroupView'
import { BotMultiAnswerInput } from './BotMultiAnswerInput'
import { actOnMultiAnswer, cancelMultiAnswer, startMultiAnswer } from './bot-multi-answer-rpc'
import { useBotMultiAnswer } from './use-bot-multi-answer'

/** Around a bot chat's message box: the "ask several AIs" switch, the answers side by side, and the
 *  folded record of past comparisons. Without the feature on the host, it renders the box alone. */
export function BotMultiAnswerSurface({
  pane,
  messages,
  children
}: {
  pane: Pick<NativeChatStructuredViewProps, 'tabId' | 'sessionId' | 'target'>
  messages: readonly NativeChatMessage[]
  children: React.ReactNode
}): React.JSX.Element {
  const t = useTranslate()
  const { bot } = useBotChatOwner(pane)
  const { sessionId } = pane
  const isHome = bot !== null && bot.chatSessionId === sessionId
  const { state, refresh } = useBotMultiAnswer(bot, bot !== null)
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const groups = useMemo(
    () =>
      (state?.groups ?? []).filter(
        (group) =>
          group.chatSessionId === sessionId || group.picked?.continuedSessionId === sessionId
      ),
    [state, sessionId]
  )
  const pending = isHome ? groups.find(multiAnswerHoldsComposer) : undefined
  const history = useCallback(() => buildAgentSessionHandoffContext(messages), [messages])

  const run = useCallback(
    async (work: () => Promise<unknown>): Promise<boolean> => {
      setBusy(true)
      const ok = await work().then(
        () => true,
        (error: unknown) => {
          toast.error(
            error instanceof Error && error.message
              ? error.message
              : t('bots.multiAnswer.failed', 'Could not do that. Try again.')
          )
          return false
        }
      )
      setBusy(false)
      await refresh()
      return ok
    },
    [refresh, t]
  )

  if (!bot || !state?.eligible) {
    return <>{children}</>
  }
  const act = (
    action: 'stop' | 'retry' | 'pick',
    groupId: string,
    agent: string
  ): Promise<boolean> =>
    run(() => actOnMultiAnswer(bot, action, { groupId, agent, history: history() }))
  const send = async (question: string, agents: readonly string[]): Promise<void> => {
    const ok = await run(() =>
      startMultiAnswer(bot, { chatSessionId: sessionId, question, history: history(), agents })
    )
    if (ok) {
      setAsking(false)
    }
  }
  const showInput = isHome && (asking || pending !== undefined)
  return (
    <>
      {groups.length > 0 ? (
        <div className="scrollbar-sleek flex max-h-[55vh] shrink-0 flex-col gap-2 overflow-y-auto px-3 pb-2">
          {groups.map((group) => (
            <BotMultiAnswerGroupView
              key={group.id}
              group={group}
              onStop={(agent) => void act('stop', group.id, agent)}
              onRetry={(agent) => void act('retry', group.id, agent)}
              onPick={(agent) => void act('pick', group.id, agent)}
              onCancel={() => void run(() => cancelMultiAnswer(bot, group.id))}
            />
          ))}
        </div>
      ) : null}
      {showInput ? (
        <BotMultiAnswerInput
          agents={state.agents}
          initialSelection={state.lastAgents}
          waitingForPick={pending !== undefined}
          busy={busy}
          onClose={() => setAsking(false)}
          onSend={(question, agents) => void send(question, agents)}
        />
      ) : (
        <>
          {isHome ? (
            <div className="flex justify-end px-3 pb-1">
              <Button size="sm" variant="ghost" onClick={() => setAsking(true)}>
                <Columns2 className="size-4" />
                {t('bots.multiAnswer.turnOn', 'Ask several AIs')}
              </Button>
            </div>
          ) : null}
          {children}
        </>
      )}
    </>
  )
}
