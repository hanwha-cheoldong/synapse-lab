import { useId, useMemo } from 'react'
import { AgentLaunchPicker } from '@/components/agent/AgentLaunchPicker'
import { useAgentLaunchPickerInventory } from '@/components/agent/use-agent-launch-picker-inventory'
import { BotAvatar } from '@/components/bots/avatars/BotAvatar'
import { BotTemplateMascot } from '@/components/bots/templates/BotTemplateMascot'
import {
  isUnusableMobileBot,
  useMobileBotInstall
} from '@/components/feature-wall/setup/mobile-bots/mobile-bot-setup-install'
import { Checkbox } from '@/components/ui/checkbox'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { useTranslate } from '@/i18n/use-translate'
import { useHostBots } from '@/lib/bot-catalog'
import { cn } from '@/lib/class-names'
import { isBotAgent, type Bot, type BotAgent } from '../../../../shared/bot-types'
import { botTemplate } from '../../../../shared/bots/create/bot-templates'
import { MOBILE_BOT_KINDS } from '../../../../shared/bots/mobile-bot-setup'
import { LOCAL_EXECUTION_HOST_ID } from '../../../../shared/execution-host/execution-host'
import type { BotAgentMenu } from '../bots/settings-view/use-bot-agent-choices'
import {
  isMobileBotKind,
  PRODUCT_PLANNING_TEMPLATE,
  SELECTABLE_STARTER_BOT_TEMPLATES,
  type SelectableStarterBotTemplateId,
  type StarterBotAgents,
  type StarterBotTemplateId
} from './onboarding-starter-bots'

function botCopy(
  templateId: StarterBotTemplateId,
  t: ReturnType<typeof useTranslate>
): { title: string; description: string } {
  switch (templateId) {
    case 'product-planning':
      return {
        title: t(
          'components.onboarding.starterBots.productPlanning.title',
          'Mobile product planning'
        ),
        description: t(
          'components.onboarding.starterBots.productPlanning.description',
          'Plans Android, iOS, and mobile web products and slices the work for development CoBots.'
        )
      }
    case 'ui-ux-design':
      return {
        title: t('components.onboarding.starterBots.uiUxDesign.title', 'UI/UX design'),
        description: t(
          'components.onboarding.starterBots.uiUxDesign.description',
          'Designs user flows and reviews screens against an approved contract.'
        )
      }
    case 'android-dev':
      return {
        title: t('components.onboarding.starterBots.android.title', 'Android'),
        description: t(
          'components.onboarding.starterBots.android.description',
          'Plans and builds Android apps.'
        )
      }
    case 'ios-dev':
      return {
        title: t('components.onboarding.starterBots.ios.title', 'iOS'),
        description: t(
          'components.onboarding.starterBots.ios.description',
          'Plans and builds iOS apps.'
        )
      }
    case 'mobile-web-dev':
      return {
        title: t('components.onboarding.starterBots.mobileWeb.title', 'Mobile web'),
        description: t(
          'components.onboarding.starterBots.mobileWeb.description',
          'Plans and builds mobile web apps.'
        )
      }
    case 'server-dev':
      return {
        title: t('components.onboarding.starterBots.serverDev.title', 'Server development'),
        description: t(
          'components.onboarding.starterBots.serverDev.description',
          'Builds and operates Kotlin/Java Spring Boot servers, DB migrations, and infra.'
        )
      }
  }
}

function StarterBotIcon({
  templateId,
  existingBot
}: {
  templateId: StarterBotTemplateId
  existingBot: Bot | undefined
}): React.JSX.Element | null {
  if (existingBot) {
    return (
      <BotAvatar
        bot={{ ...existingBot, hostId: LOCAL_EXECUTION_HOST_ID }}
        className="size-9 shrink-0 rounded-lg"
      />
    )
  }
  const template = botTemplate(templateId)
  return template ? (
    <BotTemplateMascot template={template} className="size-9 shrink-0 rounded-lg" />
  ) : null
}

function StarterBotRow({
  templateId,
  checked,
  checkboxDisabled,
  existingBot,
  selectedAgent,
  agentMenu,
  entries,
  checkingLabel,
  portalContainer,
  onCheckedChange,
  onAgentChange
}: {
  templateId: StarterBotTemplateId
  checked: boolean
  checkboxDisabled: boolean
  existingBot: Bot | undefined
  selectedAgent: BotAgent
  agentMenu: BotAgentMenu
  entries: ReturnType<typeof useAgentLaunchPickerInventory>
  checkingLabel: string
  portalContainer?: HTMLElement | null
  onCheckedChange?: (checked: boolean) => void
  onAgentChange: (agent: BotAgent) => void
}): React.JSX.Element {
  const t = useTranslate()
  const checkboxId = useId()
  const copy = botCopy(templateId, t)
  const isLoading = agentMenu.model.state === 'loading'
  const noAvailableAgents = agentMenu.model.state === 'settled' && agentMenu.choices.length === 0
  const displayedAgent = existingBot
    ? existingBot.agent
    : noAvailableAgents
      ? 'claude'
      : selectedAgent
  const pickerDisabled = Boolean(existingBot) || !checked || isLoading || noAvailableAgents

  return (
    <div
      className={cn(
        'flex flex-col gap-3 rounded-lg border border-border px-4 py-3 transition-colors sm:flex-row sm:items-center sm:justify-between',
        templateId === PRODUCT_PLANNING_TEMPLATE || existingBot
          ? 'bg-accent/50'
          : checked && 'hover:bg-accent/40'
      )}
    >
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <Checkbox
          id={checkboxId}
          checked={checked}
          disabled={checkboxDisabled}
          onCheckedChange={onCheckedChange ? (next) => onCheckedChange(next === true) : undefined}
          aria-hidden={templateId === PRODUCT_PLANNING_TEMPLATE || undefined}
          aria-label={templateId === PRODUCT_PLANNING_TEMPLATE ? undefined : copy.title}
          className="mt-2.5 shrink-0"
        />
        <StarterBotIcon templateId={templateId} existingBot={existingBot} />
        <label
          htmlFor={checkboxId}
          className={cn('min-w-0 flex-1', checkboxDisabled ? 'cursor-default' : 'cursor-pointer')}
        >
          <span className="block text-sm font-medium text-foreground">{copy.title}</span>
          <span className="block text-xs text-muted-foreground">{copy.description}</span>
        </label>
      </div>
      <div
        role="group"
        aria-label={t('components.onboarding.starterBots.agentFor', 'Agent for {{name}}', {
          name: copy.title
        })}
        className="pl-7 sm:w-48 sm:shrink-0 sm:pl-0"
      >
        <AgentLaunchPicker
          model={agentMenu.model}
          entries={entries}
          agent={isLoading && !existingBot ? null : displayedAgent}
          triggerLabel={isLoading && !existingBot ? checkingLabel : undefined}
          triggerIcon={
            isLoading && !existingBot ? <LoadingSpinner className="size-3.5" /> : undefined
          }
          portalContainer={portalContainer}
          setupDisabled
          disabled={pickerDisabled}
          onPick={(agent) => {
            if (isBotAgent(agent)) {
              onAgentChange(agent)
            }
          }}
        />
      </div>
    </div>
  )
}

export function OnboardingStarterBots({
  kinds,
  onKindsChange,
  createGroup,
  onCreateGroupChange,
  agents,
  onAgentChange,
  agentMenu,
  portalContainer
}: {
  kinds: readonly SelectableStarterBotTemplateId[]
  onKindsChange: (kinds: readonly SelectableStarterBotTemplateId[]) => void
  createGroup: boolean
  onCreateGroupChange: (create: boolean) => void
  agents: StarterBotAgents
  onAgentChange: (templateId: StarterBotTemplateId, agent: BotAgent) => void
  agentMenu: BotAgentMenu
  portalContainer?: HTMLElement | null
}): React.JSX.Element {
  const t = useTranslate()
  const hostBots = useHostBots(LOCAL_EXECUTION_HOST_ID)
  useMobileBotInstall()
  const observed = useAgentLaunchPickerInventory(undefined, agentMenu.model, false)
  const entries = useMemo(
    () =>
      observed.filter(
        (entry) =>
          entry.surfaces.includes('chat') &&
          isBotAgent(entry.agent) &&
          agentMenu.choices.includes(entry.agent)
      ),
    [observed, agentMenu.choices]
  )

  const findExistingBot = (templateId: StarterBotTemplateId): Bot | undefined =>
    hostBots.find(
      (bot) =>
        bot.templateId === templateId && !isUnusableMobileBot(LOCAL_EXECUTION_HOST_ID, bot.id)
    )

  const toggle = (kind: SelectableStarterBotTemplateId, checked: boolean): void => {
    onKindsChange(
      SELECTABLE_STARTER_BOT_TEMPLATES.filter((entry) =>
        entry === kind ? checked : kinds.includes(entry)
      )
    )
  }

  const selectedMobileCount = MOBILE_BOT_KINDS.filter((entry) => kinds.includes(entry)).length
  const isLoading = agentMenu.model.state === 'loading'
  const noAvailableAgents = agentMenu.model.state === 'settled' && agentMenu.choices.length === 0
  const checkingLabel = t('components.onboarding.starterBots.checkingAgents', 'Checking agents…')

  return (
    <div className="space-y-2">
      <StarterBotRow
        templateId={PRODUCT_PLANNING_TEMPLATE}
        checked
        checkboxDisabled
        existingBot={findExistingBot(PRODUCT_PLANNING_TEMPLATE)}
        selectedAgent={agents[PRODUCT_PLANNING_TEMPLATE]}
        agentMenu={agentMenu}
        entries={entries}
        checkingLabel={checkingLabel}
        portalContainer={portalContainer}
        onAgentChange={(agent) => onAgentChange(PRODUCT_PLANNING_TEMPLATE, agent)}
      />
      {SELECTABLE_STARTER_BOT_TEMPLATES.map((kind) => {
        const existingBot = findExistingBot(kind)
        const checked = existingBot ? true : kinds.includes(kind)
        // Only mobile dev bots share the minimum-one rule; design and server stay independently optional.
        const isLastPicked = isMobileBotKind(kind) && checked && selectedMobileCount === 1
        return (
          <StarterBotRow
            key={kind}
            templateId={kind}
            checked={checked}
            checkboxDisabled={Boolean(existingBot) || isLastPicked}
            existingBot={existingBot}
            selectedAgent={agents[kind]}
            agentMenu={agentMenu}
            entries={entries}
            checkingLabel={checkingLabel}
            portalContainer={portalContainer}
            onCheckedChange={(next) => toggle(kind, next)}
            onAgentChange={(agent) => onAgentChange(kind, agent)}
          />
        )
      })}
      {isLoading ? (
        <p role="status" className="flex items-center gap-1.5 pt-1 text-xs text-muted-foreground">
          <LoadingSpinner className="size-3.5" />
          {checkingLabel}
        </p>
      ) : noAvailableAgents ? (
        <p role="status" className="pt-1 text-xs text-muted-foreground">
          {t(
            'components.onboarding.starterBots.noAgentsFallback',
            'No ready agents were found on this computer, so Claude Code is selected by default.'
          )}
        </p>
      ) : (
        <p className="pt-1 text-xs text-muted-foreground">
          {t(
            'components.onboarding.starterBots.minimumOne',
            'Keep at least one mobile development CoBot selected.'
          )}
        </p>
      )}
      <div className="flex items-start gap-3 pt-2">
        <Checkbox
          id="onboarding-create-starter-group"
          checked={createGroup}
          onCheckedChange={(next) => onCreateGroupChange(next === true)}
          className="mt-0.5"
        />
        <label htmlFor="onboarding-create-starter-group" className="cursor-pointer">
          <span className="block text-sm font-medium text-foreground">
            {t('components.onboarding.starterBots.groupTogether', 'Group these CoBots together')}
          </span>
          <span className="block text-xs text-muted-foreground">
            {t(
              'components.onboarding.starterBots.groupTogetherDescription',
              'Create a Mobile Team group in the sidebar.'
            )}
          </span>
        </label>
      </div>
    </div>
  )
}
