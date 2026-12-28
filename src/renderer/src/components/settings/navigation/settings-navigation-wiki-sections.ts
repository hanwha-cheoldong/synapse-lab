import { BookText } from 'lucide-react'
import { translate } from '@/i18n/i18n'
import type { SettingsNavSection } from './settings-navigation-types'
import type { SettingsNavigationBuildOptions } from './settings-navigation-build-options'

// The wiki folder lives on this computer; a web client has no access to it.
export function buildWikiSettingsSections({
  isWebClient
}: SettingsNavigationBuildOptions): SettingsNavSection[] {
  if (isWebClient) {
    return []
  }
  const title = translate('settings.wiki.title', 'Wiki')
  const description = translate(
    'settings.wiki.description',
    'The wiki folder on this computer and what external AI may receive from it.'
  )
  return [
    {
      id: 'wiki',
      title,
      description,
      icon: BookText,
      searchEntries: [
        {
          title,
          description,
          keywords: [
            translate('settings.wiki.folder.title', 'Wiki folder'),
            translate('settings.wiki.include.title', 'Included for external AI')
          ]
        }
      ],
      group: 'workflows'
    }
  ]
}
