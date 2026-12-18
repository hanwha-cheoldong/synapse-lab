import type { MenuItemConstructorOptions } from 'electron'
import { isMobileUiEnabled } from '../../shared/feature-gates/mobile-ui'
import { translateMain } from '../i18n/main-i18n'

export function mobileButtonMenuItems(
  checked: boolean,
  onToggle: () => void
): MenuItemConstructorOptions[] {
  return isMobileUiEnabled()
    ? [
        {
          label: translateMain('menu.showMobileButton', 'Show Synapse Lab Mobile Button'),
          type: 'checkbox',
          checked,
          click: onToggle
        }
      ]
    : []
}
