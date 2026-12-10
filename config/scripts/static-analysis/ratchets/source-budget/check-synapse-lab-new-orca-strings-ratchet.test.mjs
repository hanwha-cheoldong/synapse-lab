import { describe, expect, it } from 'vitest'
import {
  applyAllowlist,
  findNewLocaleOrca,
  findNewUiCopyOrca,
  parseAddedLinesByFile
} from './check-synapse-lab-new-orca-strings-ratchet.mjs'

describe('new Orca strings in locale catalogs', () => {
  const base = JSON.stringify({ old: 'Orca is kept as it was', same: 'Synapse Lab' })

  it('ignores Orca that was already there', () => {
    expect(findNewLocaleOrca('en.json', base, base)).toEqual([])
  })

  it('flags a new key and a value that gained Orca', () => {
    const head = JSON.stringify({
      old: 'Orca is kept as it was',
      same: 'Open Orca',
      added: 'Orca Cloud'
    })
    expect(findNewLocaleOrca('en.json', base, head).map((v) => v.where)).toEqual(['same', 'added'])
  })

  it('treats a file new in the PR as all additions', () => {
    expect(findNewLocaleOrca('new.json', null, '{"k":"Hello Orca"}')).toHaveLength(1)
  })

  it('does not flag key names or CLI names', () => {
    expect(
      findNewLocaleOrca('en.json', null, '{"needsOrca":"Run `orca status` with ORCA_HOME"}')
    ).toEqual([])
  })
})

describe('new Orca strings in UI copy', () => {
  it('flags string and JSX text copy', () => {
    const lines = [
      '<Button label="Open Orca" />',
      '  <p>Orca will continue</p>',
      'const t = `Update Orca now`'
    ]
    expect(findNewUiCopyOrca('A.tsx', lines)).toHaveLength(3)
  })

  it('skips comments, imports, identifiers, env names and lowercase CLI', () => {
    const lines = [
      '// Orca keeps this in sync',
      ' * Orca owns the socket',
      "import { OrcaIcon } from './Orca'",
      'const x = OrcaIcon',
      'const env = process.env.ORCA_HOME',
      "run('orca-dev', ['status'])"
    ]
    expect(findNewUiCopyOrca('A.tsx', lines)).toEqual([])
  })

  it('reads only added lines from a diff', () => {
    const diff = [
      '--- a/A.tsx',
      '+++ b/A.tsx',
      '@@ -1 +1 @@',
      '-old Orca',
      '+<p>new Orca</p>'
    ].join('\n')
    expect([...parseAddedLinesByFile(diff)]).toEqual([['A.tsx', ['<p>new Orca</p>']]])
  })
})

describe('allowlist', () => {
  it('drops only the matching file and text', () => {
    const found = [
      { file: 'a.tsx', where: 'added line', text: '<p>Orca Cloud</p>' },
      { file: 'b.tsx', where: 'added line', text: '<p>Orca Cloud</p>' }
    ]
    const kept = applyAllowlist(found, [{ file: 'a.tsx', contains: 'Orca Cloud', reason: 'x' }])
    expect(kept.map((v) => v.file)).toEqual(['b.tsx'])
  })
})
