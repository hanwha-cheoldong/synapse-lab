import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  installMobileBots,
  readMobileBotInstall
} from '../feature-wall/setup/mobile-bots/mobile-bot-setup-install'

type Host = { bots: { id: string; name: string; templateId?: string }[] }
const host = vi.hoisted((): Host => ({ bots: [] }))
vi.mock('@/runtime/rpc/calls/runtime-rpc-call', () => ({
  callRuntimeRpc: async () => ({ bots: [...host.bots] })
}))
vi.mock('@/lib/bot-catalog', () => ({
  createBot: async (_hostId: string, params: { name: string; seed: { templateId?: string } }) => {
    const bot = { id: params.name, name: params.name, templateId: params.seed.templateId }
    host.bots.push(bot)
    return bot
  },
  refreshBotHost: async () => {}
}))

const install = (kinds: ('ui-ux-design' | 'server-dev')[]) =>
  installMobileBots({
    hostId: 'local',
    kinds,
    designations: {},
    agentSetup: { agent: 'claude' }
  })
const templates = () => host.bots.map((bot) => bot.templateId)

describe('installing the design and server CoBots', () => {
  beforeEach(() => {
    host.bots = []
  })

  it('creates only the picked kind', async () => {
    await install(['ui-ux-design'])
    expect(templates()).toEqual(['ui-ux-design'])

    host.bots = []
    await install(['server-dev'])
    expect(templates()).toEqual(['server-dev'])
  })

  it('creates both once, and never a second one', async () => {
    await install(['ui-ux-design', 'server-dev'])
    await install(['ui-ux-design', 'server-dev'])

    expect(templates()).toEqual(['ui-ux-design', 'server-dev'])
    expect(readMobileBotInstall().outcomes.local?.['server-dev']).toEqual({ status: 'existing' })
  })
})
