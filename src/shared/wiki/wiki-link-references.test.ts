import { describe, expect, it } from 'vitest'
import {
  extractWikiReferences,
  rewriteWikiReferences,
  wikiReferenceCandidates
} from './wiki-link-references'

const DOCUMENT = [
  '\uFEFF---',
  'related:',
  '  - ../plans/old.md',
  "replaces: ['../plans/old.md', 2026-01-01-id]",
  'custom: ../plans/old.md # kept',
  '---',
  '[a](../plans/old.md#part "Title") [b](<../plans/old.md>) [c](../plans/%6Fld.md)',
  '`[code](../plans/old.md)` [web](https://example.com/plans/old.md)',
  '![image](../plans/old.md) [d][ref] [![i](pic.png)](../plans/old.md)',
  '',
  '[ref]: ../plans/old.md',
  '```',
  '[fenced](../plans/old.md)',
  '```',
  ''
].join('\r\n')

describe('wiki references', () => {
  it('rewrites only the addresses that lead to the moved file', () => {
    const result = rewriteWikiReferences(
      DOCUMENT,
      'notes/a.md',
      'notes/a.md',
      'plans/old.md',
      'plans/new name.md'
    )
    expect(result).toEqual({
      ok: true,
      changed: 7,
      content: DOCUMENT.replace('  - ../plans/old.md', '  - ../plans/new name.md')
        .replace("['../plans/old.md'", "['../plans/new name.md'")
        .replace('[a](../plans/old.md#part', '[a](../plans/new%20name.md#part')
        .replace('<../plans/old.md>', '<../plans/new name.md>')
        .replace('../plans/%6Fld.md', '../plans/new%20name.md')
        .replace('](pic.png)](../plans/old.md)', '](pic.png)](../plans/new%20name.md)')
        .replace('[ref]: ../plans/old.md', '[ref]: ../plans/new%20name.md')
    })
  })

  it("keeps a moved document's own links leading to the same files", () => {
    const content = '[up](../plans/p.md) [next](b.md) [self](a.md) [out](../../x.md)\n'
    expect(
      rewriteWikiReferences(
        content,
        'notes/a.md',
        'records/2026/a.md',
        'notes/a.md',
        'records/2026/a.md'
      )
    ).toEqual({
      ok: true,
      changed: 2,
      content: '[up](../../plans/p.md) [next](../../notes/b.md) [self](a.md) [out](../../x.md)\n'
    })
  })

  it('never skips a document the parser would find a reference in', () => {
    for (const content of [
      '[x](a(1).md)',
      '[x](\n  a(1).md)',
      '[x](<a(1).md> "t")',
      '[x]: a(1).md',
      '[x](a\\(1\\).md)',
      '[x](a&#40;1&#41;.md)',
      '---\nlinks: a(1).md\n---\n'
    ]) {
      const found = extractWikiReferences(content, 'd.md').some((ref) => ref.target === 'a(1).md')
      const { targets, alwaysParse } = wikiReferenceCandidates(content, 'd.md')
      expect([content, found, alwaysParse || targets.has('a(1).md')]).toEqual([content, true, true])
    }
  })
})
