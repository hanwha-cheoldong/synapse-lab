import { describe, expect, it } from 'vitest'
import { getIsolatedDevHome } from './isolated-home-keychain'

const isolated = {
  platform: 'darwin' as const,
  env: { HOME: '/tmp/isolated-home' },
  accountHome: '/Users/dev'
}

describe('getIsolatedDevHome', () => {
  it('isolates only an unpackaged macOS run whose HOME is not the account home', () => {
    expect(getIsolatedDevHome({ ...isolated, isPackaged: false })).toBe('/tmp/isolated-home')

    // Packaged apps and ordinary runs must keep the real keychain.
    expect(getIsolatedDevHome({ ...isolated, isPackaged: true })).toBeNull()
    expect(
      getIsolatedDevHome({ ...isolated, isPackaged: false, env: { HOME: '/Users/dev/' } })
    ).toBeNull()
    expect(getIsolatedDevHome({ ...isolated, isPackaged: false, env: {} })).toBeNull()
    expect(getIsolatedDevHome({ ...isolated, isPackaged: false, platform: 'linux' })).toBeNull()
  })
})
