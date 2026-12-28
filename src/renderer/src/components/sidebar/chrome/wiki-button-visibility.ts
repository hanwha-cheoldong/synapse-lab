import { isWebClientLocation } from '@/app-shell/platform/web-client-location'
import type { GlobalSettings } from '../../../../../shared/settings/global-settings-types'

export function shouldShowWikiButton(
  settings: Partial<Pick<GlobalSettings, 'showWikiButton'>> | null | undefined
): boolean {
  // The wiki folder is on this computer, so a web client has nothing to open.
  return !isWebClientLocation() && settings?.showWikiButton !== false
}
