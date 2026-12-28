import { SettingsSection } from '../section-layout/SettingsSection'
import type { SettingsRenderContext } from '../page/settings-render-context'
import { WikiSettingsPane } from './WikiSettingsPane'

export function renderWikiSettingsSection({
  navigation,
  view
}: SettingsRenderContext): React.ReactNode {
  const section = navigation.navSections.find((entry) => entry.id === 'wiki')
  return section ? (
    <SettingsSection
      id={section.id}
      title={section.title}
      description={section.description}
      searchEntries={navigation.getSectionSearchEntries(section.id)}
    >
      {view.isSectionMounted(section.id) ? <WikiSettingsPane /> : null}
    </SettingsSection>
  ) : null
}
