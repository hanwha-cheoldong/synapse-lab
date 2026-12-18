import React from 'react'
import { ComposioKeyControl } from '@/components/bots/composio/ComposioKeyControl'
import { useComposioEventsHolder } from '@/components/bots/composio/composio-key-client'
import { selectExecutionHostDisplayLabel } from '@/runtime/hosts/display/execution-host-display-label'
import { useTranslate } from '@/i18n/use-translate'
import { useAppStore } from '@/store'
import { SettingsSubsectionHeader } from '../form-controls/SettingsFormControls'
import type { BotSettingsComputer } from './bot-settings-computers'
import { SETTINGS_GROUP_BLOCK_CLASS } from '../section-layout/SettingsGroup'

export function ComposioKeySection({
  computer
}: {
  computer: BotSettingsComputer
}): React.JSX.Element {
  const t = useTranslate()
  const description = computer.local
    ? t(
        'settings.bots.composioKeyDescription',
        'All CoBots on this computer share this key. Composio stores your app sign-ins.'
      )
    : t(
        'settings.bots.composioKeyOnHost',
        'All CoBots on {{host}} share this key. Composio stores your app sign-ins.',
        { host: computer.name }
      )
  const holder = useComposioEventsHolder(computer.hostId)
  const holderName = useAppStore((state) =>
    holder ? selectExecutionHostDisplayLabel(state, holder) : null
  )
  return (
    <section className={SETTINGS_GROUP_BLOCK_CLASS}>
      <SettingsSubsectionHeader
        title={t('settings.bots.composioKey', 'Composio key')}
        description={description}
      />
      <ComposioKeyControl hostId={computer.hostId} />
      {holder === null ? null : (
        <p role="status" className="text-xs text-muted-foreground">
          {t(
            'settings.bots.composioEventsElsewhere',
            'Composio events for this key go to {{holder}}. Use a separate key on {{host}}.',
            {
              holder:
                holderName ?? t('settings.bots.composioEventsAnotherComputer', 'another computer'),
              host: computer.name
            }
          )}
        </p>
      )}
    </section>
  )
}
