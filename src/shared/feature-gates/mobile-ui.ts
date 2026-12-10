/** Central feature gate for desktop Synapse Lab Mobile UI and settings (#115). */
export const MOBILE_UI_ENABLED: boolean = false

export function isMobileUiEnabled(): boolean {
  return MOBILE_UI_ENABLED
}
