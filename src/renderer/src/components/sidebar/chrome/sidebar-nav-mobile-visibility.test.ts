import { afterEach, describe, expect, it, vi } from 'vitest'
import * as mobileUiGate from '../../../../../shared/feature-gates/mobile-ui'
import { shouldShowMobileButton } from './SidebarNav'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('sidebar Mobile item visibility', () => {
  it('stays hidden by default even when showMobileButton is saved as true', () => {
    expect(shouldShowMobileButton(null)).toBe(false)
    expect(shouldShowMobileButton(undefined)).toBe(false)
    expect(shouldShowMobileButton({})).toBe(false)
    expect(shouldShowMobileButton({ showMobileButton: true })).toBe(false)
  })

  it('follows a saved choice when the mobile UI gate is enabled', () => {
    vi.spyOn(mobileUiGate, 'isMobileUiEnabled').mockReturnValue(true)
    expect(shouldShowMobileButton({ showMobileButton: true })).toBe(true)
    expect(shouldShowMobileButton({ showMobileButton: false })).toBe(false)
  })
})
