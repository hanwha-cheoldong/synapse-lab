import { mkdtemp, mkdir, readdir, readFile, rm, symlink, writeFile } from 'node:fs/promises'
import { readFileSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as retry from '../../shared/file-write/windows-retry-file-operations'
import { composeWikiDocument } from '../../shared/wiki/wiki-document-frontmatter'
import { isWikiTempFile } from '../../shared/wiki/wiki-path-rules'
import { listWikiDocuments, readWikiDocument, writeWikiDocument } from './wiki-document-files'

vi.mock('../../shared/file-write/windows-retry-file-operations', { spy: true })

let base: string
let root: string

beforeEach(async () => {
  base = await mkdtemp(join(tmpdir(), 'wiki-files-'))
  root = join(base, 'wiki')
  await mkdir(join(root, 'notes'), { recursive: true })
  await mkdir(join(base, 'outside'))
  await writeFile(join(base, 'outside', 'secret.md'), 'secret')
})

afterEach(async () => {
  vi.restoreAllMocks()
  await rm(base, { recursive: true, force: true })
})

describe('wiki document files', () => {
  it.skipIf(process.platform === 'win32')(
    'blocks reads and writes through links that leave the wiki',
    async () => {
      await symlink(join(base, 'outside'), join(root, 'linked'))
      await symlink(join(base, 'outside', 'secret.md'), join(root, 'notes', 'file.md'))
      await symlink(join(base, 'outside', 'new.md'), join(root, 'notes', 'dangling.md'))
      const outside = { code: 'outside-wiki' }
      for (const path of ['linked/secret.md', 'notes/file.md', 'notes/dangling.md']) {
        await expect(readWikiDocument(root, path)).rejects.toMatchObject(outside)
        await expect(writeWikiDocument(root, path, 'x', 'secret')).rejects.toMatchObject(outside)
      }
      await expect(writeWikiDocument(root, 'linked/new.md', 'x', null)).rejects.toMatchObject(
        outside
      )
      await expect(readWikiDocument(root, '../outside/secret.md')).rejects.toMatchObject({
        code: 'invalid-path'
      })
      expect(await readdir(join(base, 'outside'))).toEqual(['secret.md'])
      expect(await readFile(join(base, 'outside', 'secret.md'), 'utf-8')).toBe('secret')
      expect(await listWikiDocuments(root)).toEqual([])
    }
  )

  it('treats an NFD-named file as the same document without rewriting it', async () => {
    const nfdName = '기획.md'.normalize('NFD')
    const nfdBody = '환불 정책'.normalize('NFD')
    await writeFile(join(root, 'notes', nfdName), nfdBody)

    expect(await listWikiDocuments(root)).toEqual(['notes/기획.md'.normalize('NFC')])
    expect(await readWikiDocument(root, 'notes/기획.md'.normalize('NFC'))).toBe(nfdBody)
    await writeWikiDocument(root, 'notes/기획.md'.normalize('NFC'), `${nfdBody}!`, nfdBody)

    expect(await readdir(join(root, 'notes'))).toEqual([nfdName])
    expect(await readFile(join(root, 'notes', nfdName), 'utf-8')).toBe(`${nfdBody}!`)
  })

  it('keeps the original whole when a save dies before publishing', async () => {
    await writeFile(join(root, 'notes', 'a.md'), 'original')
    let atCrash: { original: string; others: string[] } | undefined
    vi.mocked(retry.renameFileWithWindowsRetryAsync).mockImplementationOnce(() => {
      atCrash = {
        original: readFileSync(join(root, 'notes', 'a.md'), 'utf-8'),
        others: readdirSync(join(root, 'notes')).filter((name) => name !== 'a.md')
      }
      throw new Error('killed')
    })

    await expect(writeWikiDocument(root, 'notes/a.md', 'next', 'original')).rejects.toThrow(
      'killed'
    )

    expect(atCrash?.original).toBe('original')
    expect(atCrash?.others.map(isWikiTempFile)).toEqual([true])
    expect(await readFile(join(root, 'notes', 'a.md'), 'utf-8')).toBe('original')
  })

  it('does not overwrite a document changed elsewhere', async () => {
    await writeFile(join(root, 'notes', 'a.md'), 'edited elsewhere')
    const changed = { code: 'changed-externally' }

    await expect(writeWikiDocument(root, 'notes/a.md', 'mine', 'stale')).rejects.toMatchObject(
      changed
    )
    await expect(writeWikiDocument(root, 'notes/a.md', 'mine', null)).rejects.toMatchObject(changed)
    await expect(writeWikiDocument(root, 'notes/b.md', 'mine', 'gone')).rejects.toMatchObject(
      changed
    )

    expect(await readdir(join(root, 'notes'))).toEqual(['a.md'])
    expect(await readFile(join(root, 'notes', 'a.md'), 'utf-8')).toBe('edited elsewhere')
  })

  it('lets only one of two concurrent saves from the same base win', async () => {
    await writeFile(join(root, 'notes', 'a.md'), 'base')
    const results = await Promise.allSettled([
      writeWikiDocument(root, 'notes/a.md', 'first', 'base'),
      writeWikiDocument(root, 'notes/a.md', 'second', 'base')
    ])
    expect(results.map((result) => result.status).sort()).toEqual(['fulfilled', 'rejected'])
  })

  it('keeps unknown front matter and opens files with missing or broken front matter', async () => {
    const original = '---\nid: 1\ncustom: {a: 1} # keep\n---\nold\n'
    expect(composeWikiDocument(original, { body: 'new\n' })).toBe(
      '---\nid: 1\ncustom: {a: 1} # keep\n---\nnew\n'
    )
    expect(composeWikiDocument(original, { fields: { id: 2 } })).toBe(
      '---\nid: 2\ncustom: { a: 1 } # keep\n---\nold\n'
    )
    expect(composeWikiDocument('plain', { fields: { id: 3 } })).toBe('---\nid: 3\n---\nplain')

    const broken = '---\n: [\n---\nbody\n'
    expect(composeWikiDocument(broken, { body: 'next\n' })).toBe('---\n: [\n---\nnext\n')
    expect(() => composeWikiDocument(broken, { fields: { id: 4 } })).toThrow('not readable YAML')
    await writeFile(join(root, 'notes', 'broken.md'), broken)
    expect(await readWikiDocument(root, 'notes/broken.md')).toBe(broken)
  })
})
