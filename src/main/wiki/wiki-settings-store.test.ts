import {
  mkdir,
  mkdtemp,
  readFile,
  realpath,
  rename,
  rm,
  symlink,
  writeFile
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { readStoredWikiDocumentForSending } from './wiki-folder-view'
import { WikiSettingsStore } from './wiki-settings-store'

let base: string
let root: string
let file: string
let store: WikiSettingsStore

beforeEach(async () => {
  base = await realpath(await mkdtemp(join(tmpdir(), 'wiki-settings-')))
  root = join(base, 'wiki')
  file = join(base, 'wiki-settings.json')
  await mkdir(join(root, 'plans'), { recursive: true })
  await mkdir(join(root, 'private'))
  await writeFile(join(root, 'plans', 'a.md'), 'plan')
  await writeFile(join(root, 'top.md'), 'top')
  store = new WikiSettingsStore(file)
  await store.connect(root)
})

afterEach(async () => {
  await rm(base, { recursive: true, force: true })
})

const send = (path: string) => readStoredWikiDocumentForSending(store, path)
const set = (kind: 'folder' | 'file', path: string, included: boolean) =>
  store.setIncluded({ rootPath: root, kind, path, included })

describe('saved wiki choices', () => {
  it('sends nothing until something is picked, and stops after revoke, move or rename', async () => {
    expect(await send('plans/a.md')).toBeNull()
    await set('file', 'top.md', true)
    await set('file', 'plans/a.md', true)
    await set('folder', 'plans', true)
    expect((await send('plans/a.md'))?.content).toBe('plan')

    await rename(join(root, 'plans', 'a.md'), join(root, 'private', 'a.md'))
    expect(await send('private/a.md')).toBeNull()
    await rename(join(root, 'top.md'), join(root, 'renamed.md'))
    expect(await send('renamed.md')).toBeNull()

    await writeFile(join(root, 'plans', 'a.md'), 'plan')
    await set('folder', 'plans', false)
    // The file pick made before the folder pick must not survive clearing the folder.
    expect(await send('plans/a.md')).toBeNull()
  })

  it('sends nothing and keeps the file as is when the settings cannot be read', async () => {
    await set('folder', 'plans', true)
    await writeFile(file, '{ broken')
    expect(await send('plans/a.md')).toBeNull()
    await expect(set('folder', 'private', true)).rejects.toThrow()
    await expect(store.connect(join(base, 'other'))).rejects.toThrow()
    expect(await readFile(file, 'utf-8')).toBe('{ broken')
  })

  it('starts a different folder with nothing included and ignores changes for the old one', async () => {
    await set('folder', 'plans', true)
    await store.connect(join(base, 'other'))
    await set('folder', 'plans', true)
    expect(await store.read()).toEqual({ rootPath: join(base, 'other'), folders: [], files: [] })
  })

  it('sends nothing once the saved folder path leads somewhere else', async () => {
    await set('folder', 'plans', true)
    await rename(root, join(base, 'moved'))
    await symlink(join(base, 'moved'), root, 'junction')
    expect(await send('plans/a.md')).toBeNull()
  })
})
