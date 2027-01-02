import React from 'react'
import { Package, Sparkles } from 'lucide-react'
import { Switch } from '@/components/ui/switch'
import { useIntlLocale, useTranslate } from '@/i18n/use-translate'
import type { Bot } from '../../../../../shared/bot-types'
import type { BotContextBreakdown } from '../../../../../shared/bots/bot-context-breakdown'
import type { BotGlobalSkillsView } from '../../../../../shared/bots/skills/bot-skill-projects'

export type BotSkillPolicyUpdate = {
  isolateUserSkills?: boolean
  allowedGlobalSkills?: string[]
  allowedPlugins?: string[]
}

function toggleListItem(list: readonly string[], item: string, enabled: boolean): string[] {
  const next = new Set(list)
  if (enabled) {
    next.add(item)
  } else {
    next.delete(item)
  }
  return [...next]
}

export function GlobalSkillsCard({
  bot,
  global,
  onUpdate
}: {
  bot: Bot
  global: BotGlobalSkillsView
  onUpdate?: (updates: BotSkillPolicyUpdate) => void
}): React.JSX.Element {
  const t = useTranslate()
  const isolated = bot.isolateUserSkills === true
  const allowedSkills = bot.allowedGlobalSkills ?? []
  const allowedPlugins = bot.allowedPlugins ?? []

  return (
    <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card shadow-xs">
      <div className="flex items-center justify-between gap-4 px-4 py-3">
        <div className="min-w-0">
          <div className="text-sm font-medium text-foreground">
            {t('settings.bots.skills.isolateTitle', 'Isolate account skills & plugins')}
          </div>
          <p className="text-xs text-muted-foreground">
            {t(
              'settings.bots.skills.isolateDescription',
              'Only load allowed skills and plugins from your account. Changes apply from the next new session.'
            )}
          </p>
        </div>
        <Switch
          checked={isolated}
          aria-label={t('settings.bots.skills.isolateTitle', 'Isolate account skills & plugins')}
          onCheckedChange={(checked) => onUpdate?.({ isolateUserSkills: checked })}
        />
      </div>
      {global.plugins.map((plugin) => {
        const enabled =
          !isolated || allowedPlugins.includes(plugin.id) || allowedPlugins.includes(plugin.name)
        return (
          <div key={plugin.id} className="flex items-center justify-between gap-4 px-4 py-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <Package className="size-4 shrink-0 text-muted-foreground" />
              <div className="min-w-0">
                <div className="truncate text-sm font-medium text-foreground">{plugin.name}</div>
                <div className="text-xs text-muted-foreground">
                  {t(
                    'settings.bots.skills.pluginBundle',
                    '{{skills}} skills · {{servers}} MCP servers',
                    {
                      skills: plugin.skillCount,
                      servers: plugin.mcpServerCount
                    }
                  )}
                </div>
              </div>
            </div>
            <Switch
              checked={enabled}
              disabled={!isolated}
              aria-label={plugin.name}
              onCheckedChange={(checked) =>
                onUpdate?.({ allowedPlugins: toggleListItem(allowedPlugins, plugin.id, checked) })
              }
            />
          </div>
        )
      })}
      {global.skills.map((skill) => {
        const enabled = !isolated || allowedSkills.includes(skill.name)
        return (
          <div key={skill.name} className="flex items-center justify-between gap-4 px-4 py-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <Sparkles className="size-4 shrink-0 text-muted-foreground" />
              <div className="min-w-0">
                <div className="truncate text-sm font-medium text-foreground">{skill.name}</div>
                {skill.description ? (
                  <div className="truncate text-xs text-muted-foreground">{skill.description}</div>
                ) : null}
              </div>
            </div>
            <Switch
              checked={enabled}
              disabled={!isolated}
              aria-label={skill.name}
              onCheckedChange={(checked) =>
                onUpdate?.({
                  allowedGlobalSkills: toggleListItem(allowedSkills, skill.name, checked)
                })
              }
            />
          </div>
        )
      })}
    </div>
  )
}

export function FixedContextCard({
  breakdown
}: {
  breakdown: BotContextBreakdown
}): React.JSX.Element {
  const t = useTranslate()
  const intlLocale = useIntlLocale()
  return (
    <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card shadow-xs">
      <div className="flex items-center justify-between gap-4 px-4 py-3">
        <div className="text-sm font-medium text-foreground">
          {t('settings.bots.skills.contextTitle', 'Estimated fixed context')}
        </div>
        <span className="text-xs font-medium text-muted-foreground tabular-nums">
          {t('settings.bots.skills.contextTotal', '~{{tokens}} tokens', {
            tokens: breakdown.totalEstimatedTokens.toLocaleString(intlLocale)
          })}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-x-6 gap-y-1.5 px-4 py-3 text-xs sm:grid-cols-3">
        {breakdown.categories.map((cat) => (
          <div key={cat.id} className="flex items-center justify-between gap-2">
            <span className="truncate text-muted-foreground">{cat.label}</span>
            <span className="shrink-0 font-mono text-foreground tabular-nums">
              {cat.estimatedTokens.toLocaleString(intlLocale)}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
