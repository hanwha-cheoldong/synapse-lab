import { describe, expect, it } from 'vitest'
import { parse } from 'yaml'
import { extractManifestAssetNames } from '../../release/publication/verify-release-required-assets.mjs'
import { formatManifestYaml, mergeManifests } from './adhoc-mac-manifests.mjs'

const HASH_ARM_ZIP = `${'A'.repeat(86)}==`
const HASH_ARM_DMG = `${'B'.repeat(86)}==`

function makeRecords(overrides = {}) {
  const version = overrides.version ?? '1.4.305'
  const armManifest = {
    version,
    files: [
      { url: `Synapse Lab-${version}-arm64-mac.zip`, sha512: HASH_ARM_ZIP, size: 1001 },
      { url: 'synapse-lab-macos-arm64.dmg', sha512: HASH_ARM_DMG, size: 1002 }
    ],
    path: `Synapse Lab-${version}-arm64-mac.zip`,
    sha512: HASH_ARM_ZIP,
    vendor: { daemonProtocolVersion: 74 },
    releaseDate: '2026-12-11T09:44:47.272Z',
    minimumSystemVersion: '22.5.0',
    ...overrides.armManifest
  }
  const records = [
    {
      arch: 'arm64',
      manifest: armManifest,
      assets: [
        { name: `Synapse Lab-${version}-arm64-mac.zip`, size: 1001 },
        { name: `Synapse Lab-${version}-arm64-mac.zip.blockmap`, size: 11 },
        { name: 'synapse-lab-macos-arm64.dmg', size: 1002 },
        { name: 'synapse-lab-macos-arm64.dmg.blockmap', size: 12 }
      ]
    }
  ]
  const uploaded = records.flatMap((record) => record.assets)
  return { version, records, uploaded }
}

describe('adhoc-mac-manifests', () => {
  it('validates arm64 manifest into YAML that round-trips and satisfies release asset checks', () => {
    const { version, records, uploaded } = makeRecords()
    const merged = mergeManifests(records, version, uploaded)
    const yamlText = `${formatManifestYaml(merged)}\n`

    expect(parse(yamlText)).toEqual(merged)
    expect(yamlText).toMatch(/^minimumSystemVersion:\s*22\.5\.0$/m)
    expect(extractManifestAssetNames(yamlText).sort()).toEqual([
      'Synapse Lab-1.4.305-arm64-mac.zip',
      'synapse-lab-macos-arm64.dmg'
    ])
  })

  it('rejects non-arm64 manifests or missing arm64 manifest', () => {
    const { version, records, uploaded } = makeRecords()
    expect(() => mergeManifests([{ ...records[0], arch: 'x64' }], version, uploaded)).toThrow(
      /Exactly the arm64 Mac manifest is required/
    )
  })

  it('supports local-only merge validation when remote assets are omitted', () => {
    const { version, records } = makeRecords()
    const merged = mergeManifests(records, version, null)
    expect(merged.files).toHaveLength(2)
  })
})
