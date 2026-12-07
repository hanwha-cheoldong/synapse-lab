export const APP_ICON_OPTIONS = [
  { id: 'dark', label: 'Synapse Dark' },
  { id: 'light', label: 'Synapse Light' }
] as const

export type BuiltInAppIconId = (typeof APP_ICON_OPTIONS)[number]['id']

// Why one id, not a stored path: the imported image always lives at a fixed userData location.
export const CUSTOM_APP_ICON_ID = 'custom'

export type AppIconId = BuiltInAppIconId | typeof CUSTOM_APP_ICON_ID

export const DEFAULT_APP_ICON_ID: BuiltInAppIconId = 'dark'

const LEGACY_APP_ICON_ID_MAP: Record<string, BuiltInAppIconId> = {
  classic: 'dark',
  blue: 'dark',
  watercolor: 'light'
}

function isAppIconId(value: unknown): value is AppIconId {
  return value === CUSTOM_APP_ICON_ID || APP_ICON_OPTIONS.some((option) => option.id === value)
}

export function normalizeAppIconId(value: unknown): AppIconId {
  if (isAppIconId(value)) {
    return value
  }
  if (typeof value === 'string' && value in LEGACY_APP_ICON_ID_MAP) {
    return LEGACY_APP_ICON_ID_MAP[value]
  }
  return DEFAULT_APP_ICON_ID
}

export const CUSTOM_APP_ICON_MAX_BYTES = 10 * 1024 * 1024
export const CUSTOM_APP_ICON_MIN_SIDE = 64
// Why 2048: decoding runs on the main process, and the stored copy is downscaled to 1024 anyway.
export const CUSTOM_APP_ICON_MAX_SIDE = 2048

export type CustomAppIconImportFailureCode =
  | 'unsupportedFormat'
  | 'unreadable'
  | 'tooLarge'
  | 'notSquare'
  | 'tooSmall'
  | 'tooBig'
  | 'undecodable'
  | 'saveFailed'

export type CustomAppIconImportResult =
  | { ok: true; previewDataUrl: string }
  | { ok: false; code: CustomAppIconImportFailureCode }
