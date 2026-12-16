import { useCallback, useEffect, useRef, useState } from 'react'
import { installWindowVisibilityInterval } from '@/lib/window-activity/window-visibility-interval'
import type { BotRef } from '@/lib/bot-hosts'
import {
  multiAnswerPending,
  type MultiAnswerState
} from '../../../../../shared/bots/bot-multi-answer'
import { readMultiAnswerState } from './bot-multi-answer-rpc'

const LIVE_POLL_MS = 1000

/** The bot's multi-AI answer state from its host. Null while unread or when the host lacks the feature. */
export function useBotMultiAnswer(
  bot: BotRef | null,
  enabled: boolean
): { state: MultiAnswerState | null; refresh: () => Promise<void> } {
  const [state, setState] = useState<MultiAnswerState | null>(null)
  const alive = useRef(true)
  const botId = bot?.id
  const hostId = bot?.hostId
  const refresh = useCallback(async () => {
    if (!botId || hostId === undefined) {
      return
    }
    try {
      const next = await readMultiAnswerState({ id: botId, hostId })
      if (alive.current) {
        setState(next)
      }
    } catch {
      // A host without the feature, or a bot that is not the owner's: the entry stays hidden.
      if (alive.current) {
        setState(null)
      }
    }
  }, [botId, hostId])
  useEffect(() => {
    alive.current = true
    if (enabled) {
      void refresh()
    }
    return () => {
      alive.current = false
    }
  }, [enabled, refresh])
  const live = state?.groups.some(
    (group) => multiAnswerPending(group) && group.answers.some((a) => a.status === 'running')
  )
  useEffect(() => {
    if (!enabled || !live) {
      return
    }
    return installWindowVisibilityInterval({ run: () => void refresh(), intervalMs: LIVE_POLL_MS })
  }, [enabled, live, refresh])
  return { state, refresh }
}
