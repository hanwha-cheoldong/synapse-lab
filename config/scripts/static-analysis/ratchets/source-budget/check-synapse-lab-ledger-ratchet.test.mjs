import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { evaluateLedger } from './check-synapse-lab-ledger-ratchet.mjs'

const roots = []
function fixture(files) {
  const root = mkdtempSync(path.join(tmpdir(), 'ledger-ratchet-'))
  roots.push(root)
  for (const [file, content] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(root, file)), { recursive: true })
    writeFileSync(path.join(root, file), content)
  }
  return root
}
afterEach(() => roots.splice(0).forEach((root) => rmSync(root, { recursive: true, force: true })))

const ledger = {
  features: [
    {
      id: 'C9',
      title: 'rule',
      checks: [
        { type: 'contains', file: 'rules.ts', text: 'Never merge without my owner' },
        { type: 'json-value', file: 'ko.json', path: 'a.b', value: '코봇' },
        { type: 'file-exists', file: 'mark.tsx' }
      ],
      tests: []
    }
  ]
}
const present = {
  'rules.ts': "'- Never merge without my owner'",
  'ko.json': '{"a":{"b":"코봇"}}',
  'mark.tsx': ''
}

describe('synapse lab ledger', () => {
  it('passes when every phrase, value, and file is present', () => {
    expect(evaluateLedger(fixture(present), ledger)).toEqual([])
  })

  it('names the feature when a rule phrase is gone', () => {
    const root = fixture({ ...present, 'rules.ts': "'- Merge freely'" })
    expect(evaluateLedger(root, ledger)).toEqual([
      'C9 rule: rules.ts no longer contains "Never merge without my owner"'
    ])
  })

  it('flags a changed JSON value and a deleted file', () => {
    const root = fixture({ 'rules.ts': present['rules.ts'], 'ko.json': '{"a":{"b":"봇"}}' })
    expect(evaluateLedger(root, ledger)).toEqual([
      'C9 rule: ko.json a.b is "봇", expected "코봇"',
      'C9 rule: missing file mark.tsx'
    ])
  })

  it('requires every feature to be listed in the ledger doc', () => {
    const root = fixture(present)
    expect(evaluateLedger(root, ledger, '| A1 | other |')).toEqual([
      'C9: not listed in docs/SYNAPSE_LAB_FEATURE_LEDGER.md'
    ])
  })

  it('fails with the file name when a forbidden phrase appears', () => {
    const forbid = {
      features: [
        {
          id: 'B7',
          title: 'title',
          checks: [{ type: 'not-contains', file: 'title.ts', text: '— Orca' }],
          tests: []
        }
      ]
    }
    expect(evaluateLedger(fixture({ 'title.ts': "'a — Synapse Lab'" }), forbid)).toEqual([])
    expect(evaluateLedger(fixture({ 'title.ts': "'a — Orca'" }), forbid)).toEqual([
      'B7 title: title.ts contains forbidden "— Orca"'
    ])
  })

  it('fails when a forbidden file exists or a binary hash drifts', () => {
    const binaryLedger = {
      features: [
        {
          id: 'B9',
          title: 'icons',
          checks: [
            { type: 'file-absent', file: 'Assets.car' },
            {
              type: 'file-sha256',
              file: 'icon.icns',
              sha256: '2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824'
            }
          ],
          tests: []
        }
      ]
    }
    expect(evaluateLedger(fixture({ 'icon.icns': 'hello' }), binaryLedger)).toEqual([])
    expect(
      evaluateLedger(fixture({ 'Assets.car': 'orca', 'icon.icns': 'world' }), binaryLedger)
    ).toEqual([
      'B9 icons: forbidden file Assets.car exists',
      'B9 icons: icon.icns sha256 is 486ea46224d1bb4fb680f34f7c9ad96a8f24ec88be73ea8e5a6c65260e9cb8a7, expected 2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824'
    ])
  })
})
