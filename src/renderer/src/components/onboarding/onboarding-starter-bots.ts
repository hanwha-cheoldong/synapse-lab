import {
  createBot,
  readBotsEnabled,
  readHostBots,
  refreshBotHost,
  updateBot
} from '@/lib/bot-catalog'
import { useAppStore } from '@/store'
import { proposalCreateParams, templateProposal } from '../../../../shared/bots/bot-proposal'
import { botTemplate } from '../../../../shared/bots/bot-templates'
import { botTemplateBotName, botTemplateWord } from '../../../../shared/bots/bot-template-text'
import {
  installMobileBots,
  readMobileBotInstall
} from '../feature-wall/setup/mobile-bots/mobile-bot-setup-install'
import {
  MOBILE_BOT_KINDS,
  withMobileBotSelection,
  type MobileBotKind
} from '../../../../shared/bots/mobile-bot-setup'
import {
  LOCAL_EXECUTION_HOST_ID,
  type ExecutionHostId
} from '../../../../shared/execution-host/execution-host'
import { newBotAgent } from '../../../../shared/bots/bot-agent-choices'
import type { TuiAgent } from '../../../../shared/agent-launch/catalog/tui-agent'
import type { BotAgent } from '../../../../shared/bot-types'
import { toast } from 'sonner'
import { translate } from '@/i18n/i18n'
import { callBotGroupRpc } from '@/lib/bot-group-rpc'
import { readBotGroupsOnHost } from '@/lib/bot-group-catalog-snapshot'
import { refreshBotHostGroups } from '@/lib/bot-group-list'
import { freeBotName } from '../../../../shared/bots/bot-template-view'

export const PRODUCT_PLANNING_TEMPLATE = 'product-planning'
export type StarterBotTemplateId = typeof PRODUCT_PLANNING_TEMPLATE | MobileBotKind
export type StarterBotAgents = Record<StarterBotTemplateId, BotAgent>

const STARTER_BOT_ORDER: readonly string[] = [PRODUCT_PLANNING_TEMPLATE, ...MOBILE_BOT_KINDS]

/** Picks the starter bot's initial agent from ready choices, falling back to Claude when none are available. */
export function resolveStarterBotDefaultAgent(
  choices: readonly BotAgent[],
  preferredAgent: TuiAgent | null | undefined,
  fallbackDefaultAgent?: BotAgent
): BotAgent {
  return newBotAgent(choices, preferredAgent ?? fallbackDefaultAgent) ?? 'claude'
}

export function uniformStarterBotAgents(agent: BotAgent): StarterBotAgents {
  return {
    'product-planning': agent,
    'android-dev': agent,
    'ios-dev': agent,
    'mobile-web-dev': agent
  }
}

// Why: unplaced bots list newest first, so the starting order has to be saved.
async function orderStarterBots(
  hostId: ExecutionHostId,
  idsBefore: ReadonlySet<string>
): Promise<void> {
  const listed = readHostBots(hostId)
  const starters = STARTER_BOT_ORDER.flatMap(
    (templateId) => listed.find((bot) => bot.templateId === templateId) ?? []
  )
  const madeNone = starters.every((bot) => idsBefore.has(bot.id))
  const ownerArranged = listed.some(
    (bot) => !starters.includes(bot) && bot.sidebarOrder !== undefined
  )
  if (madeNone || ownerArranged) {
    return
  }
  for (const [sidebarOrder, bot] of starters.entries()) {
    await updateBot(bot, { sidebarOrder })
  }
}

export async function createOnboardingStarterBots(
  kinds: readonly MobileBotKind[],
  agents: StarterBotAgents,
  options: { createGroup?: boolean } = {}
): Promise<void> {
  const hostId = LOCAL_EXECUTION_HOST_ID
  await refreshBotHost(hostId)
  let listed = [...readHostBots(hostId)]
  const idsBefore = new Set(listed.map((bot) => bot.id))
  const planning = botTemplate(PRODUCT_PLANNING_TEMPLATE)
  if (!planning) {
    throw new Error('The product planning bot template is unavailable.')
  }

  if (!listed.some((bot) => bot.templateId === PRODUCT_PLANNING_TEMPLATE)) {
    const name = botTemplateBotName(
      planning,
      listed.map((bot) => bot.name),
      translate
    )
    await createBot(hostId, {
      ...proposalCreateParams(
        templateProposal(planning, { name }),
        agents[PRODUCT_PLANNING_TEMPLATE],
        {
          templatePackages: true,
          templateNameShown: botTemplateWord(planning, 'name', translate)
        }
      )
    })
  }

  if (kinds.length > 0) {
    const agentSetupByKind: Partial<Record<MobileBotKind, { agent: BotAgent }>> = {}
    for (const kind of kinds) {
      agentSetupByKind[kind] = { agent: agents[kind] }
    }
    await installMobileBots({
      hostId,
      kinds,
      designations: {},
      agentSetup: { agent: agents[PRODUCT_PLANNING_TEMPLATE] },
      agentSetupByKind
    })
    const outcomes = readMobileBotInstall().outcomes[hostId] ?? {}
    const failed = kinds.find((kind) => outcomes[kind]?.status === 'failed')
    if (failed) {
      throw new Error(`Could not create the ${failed} starter bot.`)
    }
  }

  await refreshBotHost(hostId)
  await orderStarterBots(hostId, idsBefore)
  listed = [...readHostBots(hostId)]
  const setup = useAppStore.getState().mobileBotSetup
  const designations = Object.fromEntries(
    kinds.flatMap((kind) => {
      const bot = listed.find((entry) => entry.templateId === kind)
      return bot ? [[kind, bot.id]] : []
    })
  )
  useAppStore
    .getState()
    .setMobileBotSetup(withMobileBotSelection(setup, hostId, kinds, designations))

  if (options.createGroup === false) {
    return
  }
  const starterBotIds = [
    ...listed.filter((bot) => bot.templateId === PRODUCT_PLANNING_TEMPLATE).map((bot) => bot.id),
    ...kinds.flatMap((kind) => listed.filter((bot) => bot.templateId === kind).map((bot) => bot.id))
  ]
  if (starterBotIds.length < 2) {
    return
  }
  try {
    await refreshBotHostGroups(hostId)
    const starterSet = new Set(starterBotIds)
    const groups = readBotGroupsOnHost(hostId) ?? []
    if (
      groups.some((group) => {
        const memberIds = group.members.map((member) => member.botId)
        return memberIds.length === starterSet.size && memberIds.every((id) => starterSet.has(id))
      })
    ) {
      return
    }
    const name = freeBotName(
      translate('components.onboarding.starterBots.groupName', 'Mobile Team'),
      groups.map((group) => group.name)
    )
    await callBotGroupRpc<{ group: (typeof groups)[number] }>({ hostId }, 'bots.groups.create', {
      name,
      botIds: starterBotIds
    })
    await refreshBotHostGroups(hostId)
  } catch (err) {
    toast.warning(
      translate(
        'components.onboarding.starterBots.groupCreationFailed',
        'Starter CoBots were created, but grouping them failed. You can create the group later.'
      ),
      { description: err instanceof Error ? err.message : String(err) }
    )
  }
}

export async function ensureOnboardingStarterBots(
  kinds: readonly MobileBotKind[],
  agents: StarterBotAgents,
  setError: (message: string | null) => void,
  options?: { createGroup?: boolean }
): Promise<boolean> {
  if (!readBotsEnabled()) {
    return true
  }
  try {
    await createOnboardingStarterBots(kinds, agents, options)
    return true
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    setError(message)
    toast.error(
      translate(
        'components.onboarding.flow.actions.starterBotsFailed',
        'Could not finish setting up starter CoBots'
      ),
      { description: message }
    )
    return false
  }
}
