import { create } from 'zustand'
import type { UiLanguage } from '../../../shared/i18n/ui-language'

/** UI language read before the app store hydrates, so the login gate renders in the saved language. */
export const usePreAuthUiLanguage = create<{ uiLanguage: UiLanguage | null }>()(() => ({
  uiLanguage: null
}))
