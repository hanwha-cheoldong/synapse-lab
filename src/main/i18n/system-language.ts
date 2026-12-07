import { detectUiLanguage, type UiLanguageDetection } from '../../shared/i18n/ui-locale'

export type NativeLanguageSource = {
  isReady(): boolean
  getPreferredSystemLanguages(): string[]
}

let snapshot: UiLanguageDetection | null | undefined
let nativeSource: NativeLanguageSource | null = null

/** Electron-free so the headless runtime can import this; the desktop host registers the source. */
export function setNativeLanguageSource(source: NativeLanguageSource | null): void {
  nativeSource = source
  snapshot = undefined
}

export function getSystemLanguageDetection(
  browserPreferences?: readonly string[]
): UiLanguageDetection | null {
  if (snapshot === undefined) {
    try {
      if (nativeSource && !nativeSource.isReady()) {
        // Pre-ready startup-failure dialogs still need a language; cache only the post-ready read.
        return readNativeLanguageDetection()
      }
      snapshot = readNativeLanguageDetection()
    } catch {
      snapshot = null
    }
  }
  if (snapshot === null && browserPreferences) {
    snapshot = detectUiLanguage(browserPreferences, 'browser-fallback')
  }
  return snapshot
}

function readNativeLanguageDetection(): UiLanguageDetection | null {
  try {
    if (!nativeSource) {
      return null
    }
    const preferences = nativeSource.getPreferredSystemLanguages()
    return preferences.length ? detectUiLanguage(preferences, 'native') : null
  } catch {
    return null
  }
}
