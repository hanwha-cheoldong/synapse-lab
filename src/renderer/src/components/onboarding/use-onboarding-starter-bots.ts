import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useBotAgentMenu } from '../bots/settings-view/use-bot-agent-choices'
import type { TuiAgent } from '../../../../shared/agent-launch/catalog/tui-agent'
import type { BotAgent } from '../../../../shared/bot-types'
import { LOCAL_EXECUTION_HOST_ID } from '../../../../shared/execution-host/execution-host'
import {
  resolveStarterBotDefaultAgent,
  SELECTABLE_STARTER_BOT_TEMPLATES,
  uniformStarterBotAgents,
  type SelectableStarterBotTemplateId,
  type StarterBotAgents,
  type StarterBotTemplateId
} from './onboarding-starter-bots'

export function useOnboardingStarterBots({
  skipStarterBots,
  selectedAgent,
  selectedAgentRef
}: {
  skipStarterBots: boolean
  selectedAgent: TuiAgent | null
  selectedAgentRef: { readonly current: TuiAgent | null }
}) {
  const [starterBotKinds, setStarterBotKinds] = useState<readonly SelectableStarterBotTemplateId[]>(
    SELECTABLE_STARTER_BOT_TEMPLATES
  )
  const [createStarterGroup, setCreateStarterGroup] = useState(true)
  const [starterBotAgentOverrides, setStarterBotAgentOverrides] = useState<
    Partial<Record<StarterBotTemplateId, BotAgent>>
  >({})
  const setStarterBotAgent = useCallback((id: StarterBotTemplateId, agent: BotAgent) => {
    setStarterBotAgentOverrides((prev) => ({ ...prev, [id]: agent }))
  }, [])
  const starterBotMenu = useBotAgentMenu(LOCAL_EXECUTION_HOST_ID, !skipStarterBots, undefined, true)
  const defaultStarterBotAgent = resolveStarterBotDefaultAgent(
    starterBotMenu.choices,
    selectedAgent,
    starterBotMenu.defaultAgent
  )
  const starterBotAgents = useMemo<StarterBotAgents>(() => {
    const pick = (id: StarterBotTemplateId): BotAgent => {
      const override = starterBotAgentOverrides[id]
      if (
        override &&
        (starterBotMenu.model.state === 'loading' || starterBotMenu.choices.includes(override))
      ) {
        return override
      }
      return defaultStarterBotAgent
    }
    return {
      'product-planning': pick('product-planning'),
      'ui-ux-design': pick('ui-ux-design'),
      'android-dev': pick('android-dev'),
      'ios-dev': pick('ios-dev'),
      'mobile-web-dev': pick('mobile-web-dev'),
      'server-dev': pick('server-dev')
    }
  }, [
    starterBotAgentOverrides,
    starterBotMenu.model.state,
    starterBotMenu.choices,
    defaultStarterBotAgent
  ])

  const starterBotMenuRef = useRef(starterBotMenu)
  const starterBotMenuWaitersRef = useRef<((menu: typeof starterBotMenu) => void)[]>([])
  useEffect(() => {
    starterBotMenuRef.current = starterBotMenu
    if (starterBotMenu.model.state === 'settled' || skipStarterBots) {
      const waiters = starterBotMenuWaitersRef.current.splice(0)
      waiters.forEach((resolve) => resolve(starterBotMenu))
    }
  }, [starterBotMenu, skipStarterBots])

  const resolveDefaultStarterBotAgents = useCallback(async (): Promise<StarterBotAgents> => {
    const current = starterBotMenuRef.current
    const settled =
      skipStarterBots || current.model.state === 'settled'
        ? current
        : await new Promise<typeof starterBotMenu>((resolve) => {
            starterBotMenuWaitersRef.current.push(resolve)
          })
    return uniformStarterBotAgents(
      resolveStarterBotDefaultAgent(settled.choices, selectedAgentRef.current, settled.defaultAgent)
    )
  }, [skipStarterBots, selectedAgentRef])

  return {
    starterBotKinds,
    setStarterBotKinds,
    createStarterGroup,
    setCreateStarterGroup,
    starterBotMenu,
    starterBotAgents,
    setStarterBotAgent,
    resolveDefaultStarterBotAgents
  }
}
