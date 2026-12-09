import { expect, it } from 'vitest'
import { buildBotPreamble } from './bot-preamble'

const rule = 'Talk with your owner in Korean by default'
const base = { name: 'Planner', agent: 'claude' as const, soul: null, memory: null }

it('puts the Korean owner-conversation rule in every template bot preamble', () => {
  for (const templateId of ['product-planning', 'android-dev', 'ios-dev', 'electron-dev']) {
    expect(buildBotPreamble({ ...base, templateId })).toContain(rule)
  }
})

it('leaves a bot without a template out of the Korean rule', () => {
  expect(buildBotPreamble(base)).not.toContain(rule)
})
