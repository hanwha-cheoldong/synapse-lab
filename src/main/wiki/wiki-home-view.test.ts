import { mkdir, mkdtemp, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { readWikiHomeDocument, readWikiHomeView } from './wiki-home-view'
import { WikiSettingsStore } from './wiki-settings-store'

let base: string
let root: string
let store: WikiSettingsStore

beforeEach(async () => {
  base = await realpath(await mkdtemp(join(tmpdir(), 'wiki-home-')))
  root = join(base, 'wiki')
  await mkdir(join(root, 'plans'), { recursive: true })
  await mkdir(join(root, 'history'))
  await mkdir(join(root, '.obsidian'))
  await writeFile(join(base, 'secret.md'), 'secret')
  await writeFile(join(root, 'plans', 'a.md'), '---\ntags: [x, y]\n---\nplan')
  await writeFile(join(root, 'history', 'old.md'), 'old')
  await writeFile(join(root, '.obsidian', 'note.md'), 'hidden')
  await writeFile(join(root, 'big.md'), Buffer.alloc(2 * 1024 * 1024 + 1, 'a'))
  await symlink(join(base, 'secret.md'), join(root, 'link.md'))
  store = new WikiSettingsStore(join(base, 'wiki-settings.json'))
  await store.connect(root)
})

afterEach(async () => {
  await rm(base, { recursive: true, force: true })
})

describe('wiki home reads', () => {
  it('serves only documents inside the wiki, within the size limit', async () => {
    const home = await readWikiHomeView(store)
    expect(home.documents.map((entry) => entry.path)).toEqual(['big.md', 'plans/a.md'])
    expect(await readWikiHomeDocument(store, 'plans/a.md')).toMatchObject({
      ok: true,
      body: 'plan',
      fields: { tags: 'x, y' },
      includedForAi: false
    })
    for (const path of ['../secret.md', join(base, 'secret.md'), 'link.md', 'history/old.md']) {
      expect(await readWikiHomeDocument(store, path)).toMatchObject({ ok: false })
    }
    expect(await readWikiHomeDocument(store, 'big.md')).toMatchObject({ reason: 'too-large' })
  })
})
