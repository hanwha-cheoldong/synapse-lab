import { describe, expect, it } from 'vitest'
import { nativeChatQuestionOptionLabel } from './native-chat-question-option-label'

describe('nativeChatQuestionOptionLabel', () => {
  it.each([
    ['Spaces (Recommended)', { shown: 'Spaces', recommended: true }],
    ['(Recommended) Spaces', { shown: 'Spaces', recommended: true }],
    ['제목 (추천)', { shown: '제목', recommended: true }],
    ['(추천) 제목', { shown: '제목', recommended: true }],
    ['제목 (권장)', { shown: '제목', recommended: true }],
    ['(권장) 제목', { shown: '제목', recommended: true }],
    ['Spaces (recommended)', { shown: 'Spaces', recommended: true }],
    ['(RECOMMENDED) Spaces', { shown: 'Spaces', recommended: true }],
    ['  (ReCoMmEnDeD)   Spaces  ', { shown: 'Spaces', recommended: true }],
    ['  제목   (추천)  ', { shown: '제목', recommended: true }],
    ['제목(권장)', { shown: '제목', recommended: true }],
    ['(추천)제목', { shown: '제목', recommended: true }]
  ])('extracts recommendation badge from %j', (input, expected) => {
    expect(nativeChatQuestionOptionLabel(input)).toEqual(expected)
  })

  it.each([
    '(Recommended)',
    '  (추천)  ',
    '(권장)',
    'Option (Recommended) extra',
    '제목 (추천) 설명',
    'Plain option',
    ''
  ])('preserves raw label without badge for %j', (input) => {
    expect(nativeChatQuestionOptionLabel(input)).toEqual({
      shown: input,
      recommended: false
    })
  })
})
