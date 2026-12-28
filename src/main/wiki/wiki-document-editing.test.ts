import { mkdir, mkdtemp, readFile, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { wikiRootKey } from './wiki-document-identity'
import { readWikiEditDocument, writeWikiEditDocument } from './wiki-document-editing'
import { WikiDraftStore } from './wiki-draft-store'
import { WikiSettingsStore } from './wiki-settings-store'

let base = ''
let root = ''
let store: WikiSettingsStore

beforeEach(async () => {
  base = await realpath(await mkdtemp(join(tmpdir(), 'wiki-editing-')))
  root = join(base, 'wiki')
  await mkdir(join(root, 'history'), { recursive: true })
  await writeFile(join(root, 'a.md'), 'first\n')
  await writeFile(join(root, 'history', 'old.md'), 'old\n')
  await writeFile(join(base, 'outside.md'), 'outside\n')
  store = new WikiSettingsStore(join(base, 'wiki-settings.json'))
  await store.connect(root)
})

afterEach(async () => {
  await rm(base, { recursive: true, force: true })
})

describe('wiki editing writes', () => {
  it('writes only what the page last read, inside the connected folder', async () => {
    const rootKey = wikiRootKey(root)
    const write = (path: string, expected: string | null, key = rootKey) =>
      writeWikiEditDocument(store, { rootKey: key, path, content: 'mine\n', expected })

    expect(await write('a.md', 'stale\n')).toEqual({ ok: false, reason: 'changed' })
    expect(await write('a.md', null)).toEqual({ ok: false, reason: 'exists' })
    expect(await write('a.md', 'first\n', 'other')).toEqual({ ok: false, reason: 'disconnected' })
    expect(await write('history/old.md', 'old\n')).toEqual({ ok: false, reason: 'invalid' })
    expect(await write('../outside.md', 'outside\n')).toEqual({ ok: false, reason: 'invalid' })
    if (process.platform !== 'win32') {
      await symlink(join(root, 'history', 'old.md'), join(root, 'alias.md'))
      expect(await write('alias.md', 'old\n')).toEqual({ ok: false, reason: 'invalid' })
    }
    expect(await readFile(join(root, 'a.md'), 'utf-8')).toBe('first\n')
    expect(await readFile(join(root, 'history', 'old.md'), 'utf-8')).toBe('old\n')

    expect(await write('a.md', 'first\n')).toEqual({ ok: true })
    expect(await write('notes/new.md', null)).toEqual({ ok: true })
    expect(await readFile(join(root, 'notes', 'new.md'), 'utf-8')).toBe('mine\n')
  })

  it('refuses to edit a file that UTF-8 cannot reproduce, and keeps a byte order mark', async () => {
    await writeFile(join(root, 'cp949.txt'), Buffer.from([0xc7, 0xd1, 0x0a]))
    await writeFile(join(root, 'bom.md'), '\uFEFFtext\n')
    expect(await readWikiEditDocument(store, 'cp949.txt')).toEqual({
      ok: false,
      reason: 'not-utf8'
    })
    expect(await readWikiEditDocument(store, 'bom.md')).toMatchObject({ content: '\uFEFFtext\n' })
  })

  it('keeps every draft across a new store, until it is cleared', async () => {
    const file = join(base, 'drafts.json')
    const drafts = new WikiDraftStore(file)
    const draft = { rootKey: 'k', base: 'b', content: 'c', updatedAt: 1 }
    await Promise.all([
      drafts.save({ ...draft, path: 'a.md' }),
      drafts.save({ ...draft, path: 'b.md' })
    ])
    const reopened = new WikiDraftStore(file)
    expect((await reopened.list('k')).map((entry) => entry.path).sort()).toEqual(['a.md', 'b.md'])
    await reopened.clear({ rootKey: 'k', path: 'a.md' })
    expect((await reopened.list('k')).map((entry) => entry.path)).toEqual(['b.md'])
  })
})
