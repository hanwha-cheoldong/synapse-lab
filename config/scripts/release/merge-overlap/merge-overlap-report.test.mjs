import { describe, expect, it } from 'vitest'
import { findOverlap, OVERLAP_MARKER, renderOverlapComment } from './merge-overlap-report.mjs'

const ledger = {
  features: [
    {
      id: 'C4',
      title: 'GitHub 커넥터 미사용',
      files: ['src/main/bots/bot-preamble.ts', 'src/shared/bots/bot-connectors-view.ts']
    },
    { id: 'A3', title: '코봇 라벨', files: ['src/renderer/src/i18n/locales/ko.json'] }
  ]
}

describe('merge overlap', () => {
  it('keeps only ledger files the upstream range changed', () => {
    expect(findOverlap(['src/main/bots/bot-preamble.ts', 'README.md'], ledger)).toEqual([
      { id: 'C4', title: 'GitHub 커넥터 미사용', files: ['src/main/bots/bot-preamble.ts'] }
    ])
  })

  it('renders a sticky-marker comment listing the files', () => {
    const rows = findOverlap(['src/renderer/src/i18n/locales/ko.json'], ledger)
    const body = renderOverlapComment(rows, 3)
    expect(body.startsWith(OVERLAP_MARKER)).toBe(true)
    expect(body).toContain('| A3 코봇 라벨 | `src/renderer/src/i18n/locales/ko.json` |')
  })
})
