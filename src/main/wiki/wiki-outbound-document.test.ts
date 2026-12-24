import { mkdtemp, mkdir, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { readWikiDocumentForSending } from './wiki-outbound-document'

let root: string
const selection = { folders: ['plans', 'history'], files: ['notes/shared.md'] }

async function put(path: string, content: string): Promise<void> {
  await mkdir(dirname(join(root, path)), { recursive: true })
  await writeFile(join(root, path), content)
}

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'wiki-send-'))
  for (const path of ['plans/ok.md', 'notes/shared.md', 'notes/private.md', 'history/old.md']) {
    await put(path, 'x')
  }
})

afterEach(async () => {
  await rm(root, { recursive: true, force: true })
})

const send = async (content: string): Promise<string | undefined> => {
  await put('plans/doc.md', content)
  return (await readWikiDocumentForSending(root, 'plans/doc.md', selection))?.content
}

describe('readWikiDocumentForSending', () => {
  it('sends only included documents and never history', async () => {
    for (const path of ['notes/private.md', 'history/old.md', 'History/old.md', 'Plans/ok.md']) {
      expect(await readWikiDocumentForSending(root, path, selection)).toBeNull()
    }
    expect(
      await readWikiDocumentForSending(root, 'plans/ok.md', { folders: [], files: [] })
    ).toBeNull()
    expect(await readWikiDocumentForSending(root, 'notes/shared.md', selection)).toEqual({
      path: 'notes/shared.md',
      content: 'x'
    })
  })

  it.skipIf(process.platform === 'win32')(
    'does not send an excluded file linked into an included folder',
    async () => {
      await symlink(join(root, 'notes', 'private.md'), join(root, 'plans', 'alias.md'))
      expect(await readWikiDocumentForSending(root, 'plans/alias.md', selection)).toBeNull()
      expect(await send('[a](alias.md)')).toBe('[비공개 링크]')
    }
  )

  it('keeps links to included documents and web addresses', async () => {
    const body =
      '[a](ok.md#h) [b](../notes/shared.md) [c](https://example.com/x/y.md) [d](#top) [[ok]] `[e](../notes/private.md)`'
    expect(await send(body)).toBe(body)
  })

  it.each([
    ['inline link', '[비밀](../notes/private.md)'],
    ['image', '![비밀](../notes/private.md)'],
    ['encoded link', '[비밀](..%2Fnotes%2Fprivate.md)'],
    ['history link', '[비밀](../history/old.md)'],
    ['missing target', '[비밀](none.md)'],
    ['outside the wiki', '[비밀](../../private.md)'],
    ['absolute file address', '<file:///Users/me/private.md>'],
    ['wiki link', '[[../notes/private|비밀]]'],
    ['html anchor', '<a href="../notes/private.md">비밀</a>'],
    ['html block', '<div>\n[비밀](../notes/private.md)\n</div>']
  ])('hides an %s and keeps the surrounding text', async (_name, link) => {
    const sent = await send(`앞 ${link} 뒤`)
    expect(sent).toContain('[비공개 링크]')
    expect(sent).not.toMatch(/private|old\.md|none\.md|비밀/)
    expect(sent).toContain('앞 ')
    expect(sent).toContain(' 뒤')
  })

  it('removes reference definitions along with their uses', async () => {
    expect(await send('see [비밀][p].\n\n[p]: ../notes/private.md "제목"\n')).toBe(
      'see [비공개 링크].\n\n\n'
    )
  })

  it('removes front matter paths and source locations that are not included', async () => {
    const sent = await send(
      [
        '---',
        'title: A/B 시험 아님',
        'id: 1 # ../notes/private.md',
        'related: [ok.md, ../notes/private.md]',
        'replaces: [../history/old.md]',
        'links: [https://example.com/pr/1]',
        'source: /Users/me/Downloads/private.md',
        'extra: { file: ../notes/private.md, note: keep }',
        '---',
        '본문'
      ].join('\n')
    )
    expect(sent).toBe(
      '---\ntitle: A/B 시험 아님\nid: 1\nrelated:\n  - ok.md\nreplaces: []\nlinks:\n  - https://example.com/pr/1\nextra:\n  note: keep\n---\n본문'
    )
  })

  it('drops front matter it cannot read but sends the body', async () => {
    for (const block of ['---\n관련: [../notes/private.md\n---', '+++\na = "x"\n+++']) {
      expect(await send(`${block}\n본문\n`)).toBe('본문\n')
    }
  })
})
