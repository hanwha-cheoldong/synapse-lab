import { expect, it } from 'vitest'
import { buildBotPreamble } from './turns/bot-preamble'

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

it('puts the PR-open report rule in dev bot preambles and the merge-question rule in the planning preamble', () => {
  const devRule = 'report to the planning bot once, right then'
  const planRule = 'ask my owner in Korean whether to merge it'
  const dev = buildBotPreamble({ ...base, templateId: 'ios-dev' })
  const planning = buildBotPreamble({ ...base, templateId: 'product-planning' })
  const plain = buildBotPreamble(base)
  const other = buildBotPreamble({ ...base, templateId: 'other-template' })
  expect(dev).toContain(devRule)
  expect(dev).not.toContain(planRule)
  expect(planning).toContain(planRule)
  expect(planning).not.toContain(devRule)
  expect(plain).not.toContain(devRule)
  expect(plain).not.toContain(planRule)
  expect(other).not.toContain(devRule)
  expect(other).not.toContain(planRule)
})
