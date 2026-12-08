import { app } from 'electron'
import { setNativeLanguageSource } from '../i18n/system-language'

export function installElectronSystemLanguageSource(): void {
  setNativeLanguageSource({
    isReady: () => app.isReady(),
    getPreferredSystemLanguages: () => app.getPreferredSystemLanguages()
  })
}
