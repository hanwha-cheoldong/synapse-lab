import { describe, expect, it } from 'vitest'
import {
  getReleaseNotesUrlForVersion,
  getVersionChannel,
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
