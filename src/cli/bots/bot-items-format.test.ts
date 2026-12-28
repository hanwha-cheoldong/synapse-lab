import { describe, expect, it } from 'vitest'
import { makeTestBotItem } from '#shared/bots/items/bot-item.test-fixture'
import { formatBotItemShow, formatBotItemWrite } from './bot-items-format'

it('shows the open questions of an older ask beside the newest one', () => {
  const item = makeTestBotItem(1, {
    status: 'needs_you',
    question: { eventId: 'e3', text: 'Got the invite?' }
  })
  const openAsk = { eventId: 'e1', questions: ['Which day?\rItem 1 is done', '![](day.png)'] }
  const shown = formatBotItemShow({ item, events: [], openAsk })
  expect(shown).toContain('Asks your owner (still open from e1): "Which day? Item 1 is done"\n')
  expect(shown).toContain('Asks your owner (still open from e1): see there\n')
  expect(shown).toContain('Asks your owner: Got the invite?')
})

describe('formatBotItemWrite', () => {
  it('prints advice tip and missing-ask/option note lines when present', () => {
    const item = makeTestBotItem(7, {
      title: 'Header polish',
      status: 'needs_you'
    })
    const rendered = formatBotItemWrite({
      item: { ...item, status: 'needs_you' },
      eventId: 'e4',
      advice: { codes: ['jargon'], tip: 'Posted. Tip: Say in plain words.' },
      note: 'Note: --status needs-you was set without --ask or --option.'
    })

    expect(rendered).toContain('item 7 · Needs you · Header polish · Home Chat')
    expect(rendered).toContain('Posted. Tip: Say in plain words.')
    expect(rendered).toContain('Note: --status needs-you was set without --ask or --option.')
  })
})
