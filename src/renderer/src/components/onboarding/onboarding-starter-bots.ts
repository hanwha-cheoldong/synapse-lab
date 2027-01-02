import {
  createBot,
  readBotsEnabled,
  readHostBots,
  refreshBotHost,
  updateBot
} from '@/lib/bot-catalog'
import { useAppStore } from '@/store'
import { proposalCreateParams, templateProposal } from '../../../../shared/bots/create/bot-proposal'
import { botTemplate } from '../../../../shared/bots/create/bot-templates'
import {
  botTemplateBotName,
  botTemplateWord
} from '../../../../shared/bots/create/bot-template-text'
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
import { newBotAgent } from '../../../../shared/bots/settings/bot-agent-choices'
import type { TuiAgent } from '../../../../shared/agent-launch/catalog/tui-agent'
import type { BotAgent } from '../../../../shared/bot-types'
import { toast } from 'sonner'
import { translate } from '@/i18n/i18n'
import { callBotGroupRpc } from '@/lib/bot-group-rpc'
import { readBotGroupsOnHost } from '@/lib/bot-group-catalog-snapshot'
import { refreshBotHostGroups } from '@/lib/bot-group-list'
import { freeBotName } from '../../../../shared/bots/create/bot-template-view'
import { placeStarterEntriesInFolder } from './onboarding-starter-bot-folder'
import { foldNewStarterBots } from './onboarding-starter-bot-folds'

export { ONBOARDING_STARTER_BOT_FOLDER_ID } from './onboarding-starter-bot-folder'

export const PRODUCT_PLANNING_TEMPLATE = 'product-planning'
export const UI_UX_DESIGN_TEMPLATE = 'ui-ux-design'
export const SERVER_DEV_TEMPLATE = 'server-dev'
export const EXTRA_STARTER_BOT_TEMPLATES = [UI_UX_DESIGN_TEMPLATE, SERVER_DEV_TEMPLATE] as const
export type ExtraStarterBotTemplateId = (typeof EXTRA_STARTER_BOT_TEMPLATES)[number]
export type SelectableStarterBotTemplateId = MobileBotKind | ExtraStarterBotTemplateId
export type StarterBotTemplateId = typeof PRODUCT_PLANNING_TEMPLATE | SelectableStarterBotTemplateId
export type StarterBotAgents = Record<StarterBotTemplateId, BotAgent>

export const SELECTABLE_STARTER_BOT_TEMPLATES: readonly SelectableStarterBotTemplateId[] = [
  UI_UX_DESIGN_TEMPLATE,
  ...MOBILE_BOT_KINDS,
  SERVER_DEV_TEMPLATE
]

export const STARTER_BOT_ORDER: readonly StarterBotTemplateId[] = [
  PRODUCT_PLANNING_TEMPLATE,
  ...SELECTABLE_STARTER_BOT_TEMPLATES
]

export function isMobileBotKind(templateId: StarterBotTemplateId): templateId is MobileBotKind {
  return MOBILE_BOT_KINDS.some((kind) => kind === templateId)
}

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
    'ui-ux-design': agent,
    'android-dev': agent,
    'ios-dev': agent,
    'mobile-web-dev': agent,
    'server-dev': agent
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

async function createTemplateStarterBot(
  hostId: ExecutionHostId,
  templateId: StarterBotTemplateId,
  agent: BotAgent,
  listed: { name: string; templateId?: string }[]
): Promise<void> {
  if (listed.some((bot) => bot.templateId === templateId)) {
    return
  }
  const template = botTemplate(templateId)
  if (!template) {
    throw new Error(`The ${templateId} bot template is unavailable.`)
  }
  const name = botTemplateBotName(
    template,
    listed.map((bot) => bot.name),
    translate
  )
  const created = await createBot(hostId, {
    ...proposalCreateParams(templateProposal(template, { name }), agent, {
      templatePackages: true,
      templateNameShown: botTemplateWord(template, 'name', translate)
    })
  })
  listed.push(created ?? { name, templateId })
}

function collectStarterBotIds(
  listed: readonly { id: string; templateId?: string }[],
  kinds: readonly SelectableStarterBotTemplateId[]
): string[] {
  const selectedSet = new Set<StarterBotTemplateId>([PRODUCT_PLANNING_TEMPLATE, ...kinds])
  return STARTER_BOT_ORDER.flatMap((templateId) =>
    selectedSet.has(templateId)
      ? listed.filter((bot) => bot.templateId === templateId).map((bot) => bot.id)
      : []
  )
}

export async function createOnboardingStarterBots(
  kinds: readonly SelectableStarterBotTemplateId[],
  agents: StarterBotAgents,
  options: { createGroup?: boolean } = {}
): Promise<void> {
  const hostId = LOCAL_EXECUTION_HOST_ID
  await refreshBotHost(hostId)
  let listed = [...readHostBots(hostId)]
  const idsBefore = new Set(listed.map((bot) => bot.id))
  const mobileKinds = MOBILE_BOT_KINDS.filter((kind) => kinds.includes(kind))
  const createdNames: { name: string; templateId?: string }[] = [...listed]
  let firstError: Error | null = null
  const recordError = (err: unknown): void => {
    firstError ??= err instanceof Error ? err : new Error(String(err))
  }

  try {
    await createTemplateStarterBot(
      hostId,
      PRODUCT_PLANNING_TEMPLATE,
      agents[PRODUCT_PLANNING_TEMPLATE],
      createdNames
    )
  } catch (err) {
    recordError(err)
  }

  if (kinds.includes(UI_UX_DESIGN_TEMPLATE)) {
    try {
      await createTemplateStarterBot(
        hostId,
        UI_UX_DESIGN_TEMPLATE,
        agents[UI_UX_DESIGN_TEMPLATE],
        createdNames
      )
    } catch (err) {
      recordError(err)
    }
  }

  if (mobileKinds.length > 0) {
    try {
      const agentSetupByKind: Partial<Record<MobileBotKind, { agent: BotAgent }>> = {}
      for (const kind of mobileKinds) {
        agentSetupByKind[kind] = { agent: agents[kind] }
      }
      await installMobileBots({
        hostId,
        kinds: mobileKinds,
        designations: {},
        agentSetup: { agent: agents[PRODUCT_PLANNING_TEMPLATE] },
        agentSetupByKind
      })
      const outcomes = readMobileBotInstall().outcomes[hostId] ?? {}
      const failed = mobileKinds.find((kind) => outcomes[kind]?.status === 'failed')
      if (failed) {
        recordError(new Error(`Could not create the ${failed} starter bot.`))
      }
    } catch (err) {
      recordError(err)
    }
  }

  if (kinds.includes(SERVER_DEV_TEMPLATE)) {
    try {
      await createTemplateStarterBot(
        hostId,
        SERVER_DEV_TEMPLATE,
        agents[SERVER_DEV_TEMPLATE],
        createdNames
      )
    } catch (err) {
      recordError(err)
    }
  }

  if (firstError) {
    try {
      await refreshBotHost(hostId)
      const createdStarterIds = collectStarterBotIds(readHostBots(hostId), kinds)
      foldNewStarterBots(readHostBots(hostId), createdStarterIds, idsBefore)
      await placeStarterEntriesInFolder(hostId, createdStarterIds)
    } catch {
      // Preserve the original bot-creation error for retry handling.
    }
    throw firstError
  }

  await refreshBotHost(hostId)
  // Before the steps that can throw: a retry no longer sees these bots as new.
  const made = readHostBots(hostId)
  foldNewStarterBots(made, collectStarterBotIds(made, kinds), idsBefore)
  await orderStarterBots(hostId, idsBefore)
  listed = [...readHostBots(hostId)]
  const setup = useAppStore.getState().mobileBotSetup
  const designations = Object.fromEntries(
    mobileKinds.flatMap((kind) => {
      const bot = listed.find((entry) => entry.templateId === kind)
      return bot ? [[kind, bot.id]] : []
    })
  )
  useAppStore
    .getState()
    .setMobileBotSetup(withMobileBotSelection(setup, hostId, mobileKinds, designations))

  const starterBotIds = collectStarterBotIds(listed, kinds)
  let starterGroupId: string | undefined

  if (options.createGroup !== false && starterBotIds.length >= 2) {
    try {
      await refreshBotHostGroups(hostId)
      const starterSet = new Set(starterBotIds)
      const matchStarterGroup = (groups: ReturnType<typeof readBotGroupsOnHost>) =>
        (groups ?? []).find((group) => {
          const memberIds = group.members.map((member) => member.botId)
          return memberIds.length === starterSet.size && memberIds.every((id) => starterSet.has(id))
        })
      const groups = readBotGroupsOnHost(hostId) ?? []
      const existingGroup = matchStarterGroup(groups)
      if (existingGroup) {
        starterGroupId = existingGroup.id
      } else {
        const name = freeBotName(
          translate('components.onboarding.starterBots.groupName', 'Mobile Team'),
          groups.map((group) => group.name)
        )
        const created = await callBotGroupRpc<{ group: (typeof groups)[number] }>(
          { hostId },
          'bots.groups.create',
          {
            name,
            botIds: starterBotIds
          }
        )
        await refreshBotHostGroups(hostId)
        starterGroupId = created?.group?.id ?? matchStarterGroup(readBotGroupsOnHost(hostId))?.id
      }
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

  await placeStarterEntriesInFolder(hostId, starterBotIds, starterGroupId)
}

export async function ensureOnboardingStarterBots(
  kinds: readonly SelectableStarterBotTemplateId[],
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
