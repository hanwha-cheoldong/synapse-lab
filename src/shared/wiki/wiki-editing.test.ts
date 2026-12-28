import { describe, expect, it } from 'vitest'
import { changesNeedPreview, isValidNewWikiPath, restoreLineEndings } from './wiki-editing'

describe('wiki editing rules', () => {
  it('keeps the line ending of every line that was not edited', () => {
    // The source editor hands back one ending for the whole file.
    expect(restoreLineEndings('a\r\nb\nc\r\nd\r\n', 'a\r\nb\r\nC\r\nd\r\n')).toBe(
      'a\r\nb\nC\r\nd\r\n'
    )
    expect(restoreLineEndings('a\r\nb\r\n', 'a\nb\nc\n')).toBe('a\r\nb\r\nc\r\n')
  })

  it('asks for a review when a save reaches past one place', () => {
    const before = 'one\n\ntwo\n\nthree\n'
    expect(changesNeedPreview(before, 'one\n\ntwo!\n\nthree\n')).toBe(false)
    expect(changesNeedPreview(before, 'one\nmore\n\ntwo\n\nthree\n')).toBe(false)
    expect(changesNeedPreview(before, 'one!\n\ntwo\n\nthree!\n')).toBe(true)
    expect(changesNeedPreview('* a\n* b\nc\n', '- a\n- b\n- new\nc\n')).toBe(true)
  })

  it('accepts only new names every platform can hold', () => {
    expect(isValidNewWikiPath('notes/회의 기록.md')).toBe(true)
    for (const path of ['../a.md', 'notes/.a.md', 'con.md', 'a:b.md', 'notes/a .md/b', 'a.txt']) {
      expect(isValidNewWikiPath(path)).toBe(false)
    }
  })
})
