// @vitest-environment happy-dom
import { renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import darkIconUrl from '../../../../../../resources/icon.png?url'
import darkDevMacIconUrl from '../../../../../../resources/icon-dev-mac.png?url'
import lightIconUrl from '../../../assets/app-icons/orca-watercolor-preview.webp?url'
import { getBuiltInAppIconUrl, getBuiltInAppIconUrls, useBuiltInAppIconUrls } from './app-icon-urls'

describe('app-icon-urls', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    Reflect.deleteProperty(window, 'api')
  })

  it('uses icon-dev-mac.png for dark only when dev mode and macOS', () => {
    const devMac = getBuiltInAppIconUrls({ isDev: true, isMac: true })
    expect(devMac.dark).toBe(darkDevMacIconUrl)
    expect(devMac.light).toBe(lightIconUrl)
    expect(getBuiltInAppIconUrl('dark', { isDev: true, isMac: true })).toBe(darkDevMacIconUrl)
    expect(getBuiltInAppIconUrl('classic', { isDev: true, isMac: true })).toBe(darkDevMacIconUrl)
    expect(getBuiltInAppIconUrl('blue', { isDev: true, isMac: true })).toBe(darkDevMacIconUrl)
    expect(getBuiltInAppIconUrl('custom', { isDev: true, isMac: true })).toBe(darkDevMacIconUrl)
    expect(getBuiltInAppIconUrl('light', { isDev: true, isMac: true })).toBe(lightIconUrl)
    expect(getBuiltInAppIconUrl('watercolor', { isDev: true, isMac: true })).toBe(lightIconUrl)
  })

  it.each([
    { label: 'packaged macOS', isDev: false, isMac: true },
    { label: 'dev Windows/Linux', isDev: true, isMac: false },
    { label: 'packaged Windows/Linux', isDev: false, isMac: false }
  ])('uses icon.png for dark on $label', ({ isDev, isMac }) => {
    const urls = getBuiltInAppIconUrls({ isDev, isMac })
    expect(urls.dark).toBe(darkIconUrl)
    expect(urls.light).toBe(lightIconUrl)
    expect(getBuiltInAppIconUrl('dark', { isDev, isMac })).toBe(darkIconUrl)
    expect(getBuiltInAppIconUrl('custom', { isDev, isMac })).toBe(darkIconUrl)
  })

  it('resolves isDev from window.api.app.getIdentity and platform from window.api.platform', async () => {
    const getIdentity = vi.fn().mockResolvedValue({
      name: 'Synapse Lab Dev',
      isDev: true,
      devLabel: 'dev',
      devBranch: null,
      devWorktreeName: null,
      devRepoRoot: null,
      dockBadgeLabel: 'D'
    })
    Reflect.set(window, 'api', {
      app: { getIdentity },
      platform: { get: () => ({ platform: 'darwin' }) }
    })

    const { result } = renderHook(() => useBuiltInAppIconUrls())
    await waitFor(() => {
      expect(getIdentity).toHaveBeenCalledTimes(1)
      expect(result.current.dark).toBe(darkDevMacIconUrl)
    })
  })
})
