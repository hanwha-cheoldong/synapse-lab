import { describe, expect, it } from 'vitest'
import { proposalCreateParams, type BotProposal } from './create/bot-proposal'

const proposal: BotProposal = { name: 'Dev', purpose: 'Builds', templateId: 'android-dev' }

describe('proposalCreateParams templateId', () => {
  it('sends the templateId and its package to a host that applies templates', () => {
    const params = proposalCreateParams(proposal, 'claude', { templatePackages: true })
    expect(params.seed?.templateId).toBe('android-dev')
    expect(params.fromTemplate?.id).toBe('android-dev')
  })

  it('drops a non-legacy templateId for an older host, whose enum would reject it', () => {
    const params = proposalCreateParams(proposal, 'claude', { templatePackages: false })
    expect(params.seed?.templateId).toBeUndefined()
    expect(params.fromTemplate).toBeUndefined()
  })
})
