import { AdvancedPane } from '../advanced/AdvancedPane'
import { ExperimentalPane } from '../advanced/ExperimentalPane'
import { PluginsSettingsSection } from '../../plugins/list/PluginsSettingsSection'
import { SettingsSection } from '../section-layout/SettingsSection'
import { translate } from '@/i18n/i18n'
import type { Translate } from '@/i18n/use-translate'
import {
  getAdvancedSettingsDescription,
  getNestedSectionBack,
  type SettingsRenderContext
} from './settings-render-context'

export function renderAdvancedSettingsSection(
  context: SettingsRenderContext,
  t: Translate = translate
): React.JSX.Element | null {
  const { model, navigation, view } = context
  return model.showDesktopOnlySettings ? (
    <SettingsSection
      id="advanced"
      back={getNestedSectionBack(context, t)}
      title={t('auto.components.settings.Settings.1c87f8d024', 'Advanced')}
      description={getAdvancedSettingsDescription(model, t)}
      searchEntries={navigation.getSectionSearchEntries('advanced')}
    >
      {view.isSectionMounted('advanced') ? (
        <AdvancedPane settings={model.settings} updateSettings={model.updateSettings} />
      ) : null}
    </SettingsSection>
  ) : null
}

export function renderExperimentalSettingsSection(
  context: SettingsRenderContext,
  t: Translate = translate
): React.JSX.Element {
  const { model, navigation, view } = context
  return (
    <SettingsSection
      id="experimental"
      title={t('auto.components.settings.Settings.8b017f2506', 'Experimental')}
      description={t(
        'auto.components.settings.Settings.075341c763',
        'New features that are still taking shape. Give them a try.'
      )}
      searchEntries={navigation.getSectionSearchEntries('experimental')}
      // Option-click unlocks hidden staff controls for this session, matching Updates.
      onTitleClick={(event) => {
        if (event.altKey) {
          model.setHiddenExperimentalUnlocked((previous) => !previous)
        }
      }}
    >
      {view.isSectionMounted('experimental') ? (
        <ExperimentalPane
          settings={model.settings}
          updateSettings={model.updateSettings}
          hostScope={model.settingsHostScope}
          hiddenExperimentalUnlocked={model.hiddenExperimentalUnlocked}
          optInOnlyExperimentRows={model.optInOnlyExperimentRows}
        />
      ) : null}
    </SettingsSection>
  )
}

export function renderPluginsSettingsSection(
  context: SettingsRenderContext
): React.JSX.Element | null {
  const { model, view } = context
  return model.showDesktopOnlySettings ? (
    <PluginsSettingsSection
      mounted={view.isSectionMounted('plugins')}
      settings={model.settings}
      updateSettings={model.updateSettingsOrThrow}
    />
  ) : null
}
