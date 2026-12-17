type HistoryNavigationSource = 'dom-input' | 'window-swipe'
type HistoryNavigationDirection = 'back' | 'forward'

// Why: macOS can report one mouse side-button press through both DOM input and the window 'swipe' event.
const CROSS_SOURCE_WINDOW_MS = 400

let lastClaim: {
  source: HistoryNavigationSource
  direction: HistoryNavigationDirection
  at: number
} | null = null

export function claimHistoryNavigation(
  source: HistoryNavigationSource,
  direction: HistoryNavigationDirection,
  now = Date.now()
): boolean {
  if (
    lastClaim &&
    lastClaim.source !== source &&
    lastClaim.direction === direction &&
    now - lastClaim.at < CROSS_SOURCE_WINDOW_MS
  ) {
    return false
  }
  lastClaim = { source, direction, at: now }
  return true
}

export function resetHistoryNavigationClaimForTests(): void {
  lastClaim = null
}
