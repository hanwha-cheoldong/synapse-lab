import React, { useCallback, useMemo, useState } from 'react'
import { Columns2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/i18n/use-translate'
import { useBotChatOwner } from '../use-bot-chat-identity'
import type { NativeChatStructuredViewProps } from '../../native-chat/native-chat-view-types'
import { multiAnswerPending } from '../../../../../shared/bots/bot-multi-answer'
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
  const pending = isHome ? groups.find(multiAnswerPending) : undefined
  const history = useCallback(() => buildAgentSessionHandoffContext(messages), [messages])

  const run = useCallback(
    async (work: () => Promise<unknown>): Promise<void> => {
      setBusy(true)
      await work().catch((error: unknown) => {
        toast.error(
          error instanceof Error && error.message
            ? error.message
            : t('bots.multiAnswer.failed', 'Could not do that. Try again.')
        )
      })
      setBusy(false)
      await refresh()
    },
    [refresh, t]
  )

  if (!bot || !state?.eligible) {
    return <>{children}</>
  }
  const act = (action: 'stop' | 'retry' | 'pick', groupId: string, agent: string): Promise<void> =>
    run(() => actOnMultiAnswer(bot, action, { groupId, agent, history: history() }))
  const showInput = isHome && (asking || pending !== undefined)
  return (
    <>
      {groups.length > 0 ? (
        <div className="scrollbar-sleek flex max-h-[55vh] flex-col gap-2 overflow-y-auto px-3 pb-2">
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
          onSend={(question, agents) =>
            void run(async () => {
              await startMultiAnswer(bot, {
                chatSessionId: sessionId,
                question,
                history: history(),
                agents
              })
              setAsking(false)
            })
          }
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
