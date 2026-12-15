import { describe, expect, it } from 'vitest'
import {
  WINDOWS_ARM64_UPDATE_CHANNEL,
  WINDOWS_X64_UPDATE_CHANNEL,
  getReleaseNotesUrlForVersion,
  getUpdateManifestNamesForPlatform,
  getVersionChannel,
  hasInstallableArtifactForPlatform,
  parseDevBuildStamp,
  sortReleaseBuildsNewestFirst,
  type ReleaseBuild
} from './release-channel'

describe('release-channel version recognition', () => {
  it('classifies unprefixed stable, rc, hourly, daily, and adhoc versions', () => {
    expect(getVersionChannel('1.4.214')).toBe('stable')
    expect(getVersionChannel('1.4.214-rc.1')).toBe('rc')
    expect(getVersionChannel('1.4.214-hourly.202612031000')).toBe('hourly')
    expect(getVersionChannel('1.4.214-daily.202612031000')).toBe('daily')
    expect(getVersionChannel('1.4.214-adhoc.20261203100005')).toBe('adhoc')
  })

  it('classifies Synapse Lab-prefixed hourly, daily, and adhoc versions regardless of Synapse Lab patch/minor version', () => {
    expect(getVersionChannel('0.1.3-1.4.214-hourly.202612031000')).toBe('hourly')
    expect(getVersionChannel('0.1.9-1.4.214-daily.202612031000')).toBe('daily')
    expect(getVersionChannel('0.2.5-1.4.214-adhoc.20261203100005')).toBe('adhoc')
    expect(getVersionChannel('v0.1.3-1.4.214-daily.202612031000')).toBe('daily')
  })

  it('parses dev build timestamps for both unprefixed and Synapse Lab-prefixed versions', () => {
    expect(parseDevBuildStamp('1.4.214-daily.202612031000')?.toISOString()).toBe(
      '2026-12-03T10:00:00.000Z'
    )
    expect(parseDevBuildStamp('0.1.3-1.4.214-hourly.202612031000')?.toISOString()).toBe(
      '2026-12-03T10:00:00.000Z'
    )
    expect(parseDevBuildStamp('0.1.9-1.4.214-daily.202612031000')?.toISOString()).toBe(
      '2026-12-03T10:00:00.000Z'
    )
    expect(parseDevBuildStamp('0.2.5-1.4.214-adhoc.20261203100005')?.toISOString()).toBe(
      '2026-12-03T10:00:05.000Z'
    )
    expect(parseDevBuildStamp('0.1.3-1.4.214-daily.202602301000')).toBeNull()
    expect(parseDevBuildStamp('garbage-1.4.214-daily.202612031000')).toBeNull()
  })

  it('sorts Synapse Lab-prefixed dev builds newest-first by dev build timestamp', () => {
    const builds: ReleaseBuild[] = [
      {
        tag: 'v0.1.9-1.4.215-daily.202612031000',
        version: '0.1.9-1.4.215-daily.202612031000',
        channel: 'daily',
        name: null,
        publishedAt: null,
        releaseUrl: 'https://example.test/older',
        installerUrl: null
      },
      {
        tag: 'v0.1.3-1.4.214-daily.202612041000',
        version: '0.1.3-1.4.214-daily.202612041000',
        channel: 'daily',
        name: null,
        publishedAt: null,
        releaseUrl: 'https://example.test/newer',
        installerUrl: null
      }
    ]
    expect(sortReleaseBuildsNewestFirst(builds).map((b) => b.version)).toEqual([
      '0.1.3-1.4.214-daily.202612041000',
      '0.1.9-1.4.215-daily.202612031000'
    ])
  })

  it('points daily release notes URLs at hanwha-cheoldong/synapse-lab-daily', () => {
    expect(getReleaseNotesUrlForVersion('0.1.9-1.4.214-daily.202612031000')).toBe(
      'https://github.com/hanwha-cheoldong/synapse-lab-daily/releases/tag/v0.1.9-1.4.214-daily.202612031000'
    )
  })
})

describe('Windows bridge update manifests', () => {
  it('routes Windows main-repo channels to stable*.yml while preserving dev channels, macOS, and Linux', () => {
    expect(WINDOWS_X64_UPDATE_CHANNEL).toBe('stable')
    expect(WINDOWS_ARM64_UPDATE_CHANNEL).toBe('stable-arm64')

    expect(getUpdateManifestNamesForPlatform('win32', 'x64')).toEqual(['stable.yml'])
    expect(getUpdateManifestNamesForPlatform('win32', 'x64', 'stable')).toEqual(['stable.yml'])
    expect(getUpdateManifestNamesForPlatform('win32', 'x64', 'rc')).toEqual(['stable.yml'])
    expect(getUpdateManifestNamesForPlatform('win32', 'arm64')).toEqual(['stable-arm64.yml'])
    expect(getUpdateManifestNamesForPlatform('win32', 'arm64', 'rc')).toEqual(['stable-arm64.yml'])
    expect(getUpdateManifestNamesForPlatform('win32')).toEqual(['stable.yml', 'stable-arm64.yml'])

    // Unsigned dev repos (orca-hourly / orca-adhoc) continue publishing latest.yml.
    expect(getUpdateManifestNamesForPlatform('win32', 'x64', 'hourly')).toEqual(['latest.yml'])
    expect(getUpdateManifestNamesForPlatform('win32', 'x64', 'adhoc')).toEqual(['latest.yml'])

    expect(getUpdateManifestNamesForPlatform('darwin', 'arm64')).toEqual(['latest-mac.yml'])
    expect(getUpdateManifestNamesForPlatform('linux', 'x64')).toEqual(['latest-linux.yml'])
    expect(getUpdateManifestNamesForPlatform('linux', 'arm64')).toEqual(['latest-linux-arm64.yml'])
    expect(getUpdateManifestNamesForPlatform('linux')).toEqual([
      'latest-linux.yml',
      'latest-linux-arm64.yml'
    ])
  })

  it('accepts stable*.yml and pre-bridge latest*.yml for Windows main-repo installability and latest.yml for dev channels', () => {
    expect(hasInstallableArtifactForPlatform('win32', ['latest-mac.yml'], 'x64', 'stable')).toBe(
      false
    )
    expect(hasInstallableArtifactForPlatform('win32', ['latest.yml'], 'x64', 'stable')).toBe(true)
    expect(hasInstallableArtifactForPlatform('win32', ['stable.yml'], 'x64', 'stable')).toBe(true)
    expect(hasInstallableArtifactForPlatform('win32', ['stable.yml'], 'x64', 'rc')).toBe(true)
    expect(hasInstallableArtifactForPlatform('win32', ['latest.yml'], 'arm64', 'stable')).toBe(
      false
    )
    expect(
      hasInstallableArtifactForPlatform('win32', ['latest-arm64.yml'], 'arm64', 'stable')
    ).toBe(true)
    expect(
      hasInstallableArtifactForPlatform('win32', ['stable-arm64.yml'], 'arm64', 'stable')
    ).toBe(true)
    expect(hasInstallableArtifactForPlatform('win32', ['latest.yml'], 'x64', 'hourly')).toBe(true)
    expect(hasInstallableArtifactForPlatform('win32', ['latest.yml'], 'x64', 'adhoc')).toBe(true)
  })
})
