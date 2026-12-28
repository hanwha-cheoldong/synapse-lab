import {
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  realpath,
  rm,
  symlink,
  writeFile
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { wikiRootKey } from './wiki-document-identity'
import { WikiDraftStore } from './wiki-draft-store'
import { WikiFileChanges } from './wiki-file-changes'
import { WikiSettingsStore } from './wiki-settings-store'

let base = ''
let root = ''
let store: WikiSettingsStore
let drafts: WikiDraftStore
let changes: WikiFileChanges
let trashFails = false

const put = async (path: string, content: string): Promise<void> => {
  await mkdir(dirname(join(root, path)), { recursive: true })
  await writeFile(join(root, path), content)
}
const text = (path: string): Promise<string> => readFile(join(root, path), 'utf-8')
const include = (path: string): Promise<void> =>
  store.setIncluded({ rootPath: root, kind: 'file', path, included: true })
const planned = async (request: Parameters<WikiFileChanges['plan']>[0]) => {
  const plan = await changes.plan(request)
  if (!plan.ok) {
    throw new Error(plan.reason)
  }
  return plan
}

beforeEach(async () => {
  base = await realpath(await mkdtemp(join(tmpdir(), 'wiki-changes-')))
  root = join(base, 'wiki')
  await put('notes/a.md', '[p](../plans/p.md)\n')
  await put('plans/p.md', 'plan\n')
  await put('notes/one.md', '[a](a.md)\n')
  await put('notes/two.md', '[a](a.md) and [again](./a.md)\n')
  await put('history/old.md', '[a](../notes/a.md)\n')
  store = new WikiSettingsStore(join(base, 'settings.json'))
  await store.connect(root)
  drafts = new WikiDraftStore(join(base, 'drafts.json'))
  trashFails = false
  changes = new WikiFileChanges(store, drafts, async (path) => {
    if (trashFails) {
      throw new Error('no trash')
    }
    await rm(path)
  })
})

afterEach(async () => {
  await rm(base, { recursive: true, force: true })
})

describe('wiki file changes', () => {
  it('moves a document, rewrites what was shown and lists what it could not', async () => {
    await include('notes/a.md')
    const plan = await planned({ action: 'move', path: 'notes/a.md', folder: 'records' })
    expect(plan).toMatchObject({
      to: 'records/a.md',
      linkCount: 3,
      documentCount: 2,
      ownLinkCount: 0,
      includedForAiAfter: true
    })
    await put('notes/one.md', '[a](a.md) edited outside\n')

    const result = await changes.apply({ planId: plan.planId, updateLinks: true })
    expect(result).toEqual({
      ok: true,
      path: 'records/a.md',
      fixed: 2,
      failed: [{ path: 'notes/one.md', reason: 'changed' }]
    })
    expect(await text('notes/two.md')).toBe('[a](../records/a.md) and [again](../records/a.md)\n')
    expect(await text('notes/one.md')).toBe('[a](a.md) edited outside\n')
    expect(await text('history/old.md')).toBe('[a](../notes/a.md)\n')
    expect((await store.read())?.files).toEqual(['records/a.md'])

    expect(await changes.retryLinks(plan.planId)).toMatchObject({ fixed: 1, failed: [] })
    expect(await text('notes/one.md')).toBe('[a](../records/a.md) edited outside\n')
  })

  it('leaves links alone unless asked, and keeps a draft with the document', async () => {
    const rootKey = wikiRootKey(root)
    await drafts.save({
      rootKey,
      path: 'notes/a.md',
      base: '[p](../plans/p.md)\n',
      content: 'mine\n',
      updatedAt: 1
    })
    const plan = await planned({ action: 'rename', path: 'notes/a.md', name: 'b' })
    await changes.apply({ planId: plan.planId, updateLinks: false })
    expect(await text('notes/one.md')).toBe('[a](a.md)\n')
    expect((await drafts.list(rootKey)).map((draft) => draft.path)).toEqual(['notes/b.md'])
  })

  it('never replaces a file, leaves the wiki or follows a shortcut', async () => {
    const reason = (request: Parameters<WikiFileChanges['plan']>[0]) => changes.plan(request)
    expect(await reason({ action: 'rename', path: 'notes/a.md', name: 'one' })).toMatchObject({
      reason: 'exists'
    })
    expect(await reason({ action: 'rename', path: 'notes/a.md', name: '../x' })).toMatchObject({
      reason: 'invalid'
    })
    expect(await reason({ action: 'move', path: 'notes/a.md', folder: 'history' })).toMatchObject({
      reason: 'invalid'
    })
    expect(await reason({ action: 'move', path: 'notes/a.md', folder: '../..' })).toMatchObject({
      reason: 'invalid'
    })
    if (process.platform !== 'win32') {
      await symlink(join(root, 'notes', 'a.md'), join(root, 'alias.md'))
      expect(await reason({ action: 'delete', path: 'alias.md' })).toMatchObject({
        reason: 'not-found'
      })
    }
    const plan = await planned({ action: 'rename', path: 'notes/a.md', name: 'b' })
    await put('notes/b.md', 'someone else\n')
    expect(await changes.apply({ planId: plan.planId, updateLinks: true })).toEqual({
      ok: false,
      reason: 'exists'
    })
    expect(await text('notes/b.md')).toBe('someone else\n')
  })

  it('changes only the case of a name', async () => {
    const plan = await planned({ action: 'rename', path: 'notes/a.md', name: 'A' })
    expect(await changes.apply({ planId: plan.planId, updateLinks: true })).toMatchObject({
      ok: true,
      fixed: 3
    })
    expect(await readdir(join(root, 'notes'))).toContain('A.md')
    expect(await readdir(join(root, 'notes'))).not.toContain('a.md')
  })

  it('keeps the document when the trash fails, and drops its AI choice when it works', async () => {
    await include('notes/a.md')
    const plan = await planned({ action: 'delete', path: 'notes/a.md' })
    expect(plan.documentCount).toBe(2)
    trashFails = true
    expect(await changes.apply({ planId: plan.planId, updateLinks: false })).toEqual({
      ok: false,
      reason: 'trash-failed'
    })
    expect(await text('notes/a.md')).toBe('[p](../plans/p.md)\n')
    expect((await store.read())?.files).toEqual(['notes/a.md'])

    trashFails = false
    await changes.apply({ planId: plan.planId, updateLinks: false })
    expect((await store.read())?.files).toEqual([])
    expect(await readdir(join(root, 'notes'))).not.toContain('a.md')
  })
})
