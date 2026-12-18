import { beforeEach, describe, expect, it } from 'vitest'
import {
  claimHistoryNavigation,
  resetHistoryNavigationClaimForTests
} from './history-navigation-source-dedupe'

describe('claimHistoryNavigation', () => {
  beforeEach(resetHistoryNavigationClaimForTests)

  it('lets only one source navigate for a single mouse press reported twice', () => {
    expect(claimHistoryNavigation('dom-input', 'back', 1000)).toBe(true)
    expect(claimHistoryNavigation('window-swipe', 'back', 1050)).toBe(false)
    resetHistoryNavigationClaimForTests()
    expect(claimHistoryNavigation('window-swipe', 'back', 1000)).toBe(true)
    expect(claimHistoryNavigation('dom-input', 'back', 1050)).toBe(false)
  })

  it('keeps separate presses and other directions independent', () => {
    expect(claimHistoryNavigation('window-swipe', 'back', 1000)).toBe(true)
    expect(claimHistoryNavigation('window-swipe', 'back', 1050)).toBe(true)
    expect(claimHistoryNavigation('dom-input', 'forward', 1060)).toBe(true)
    expect(claimHistoryNavigation('dom-input', 'back', 2000)).toBe(true)
  })
})
