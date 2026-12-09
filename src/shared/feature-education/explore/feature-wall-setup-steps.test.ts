import { describe, expect, it } from 'vitest'
import {
  getFirstIncompleteFeatureWallSetupStepId,
  isFeatureWallSetupStepId
} from './feature-wall-setup-steps'

describe('hidden task-sources step', () => {
  it('ignores persisted task-sources state without rolling back progress', () => {
    expect(isFeatureWallSetupStepId('task-sources')).toBe(false)
    expect(
      getFirstIncompleteFeatureWallSetupStepId({
        'agent-capabilities': true,
        'setup-script': true,
        'add-two-repos': true,
        'task-sources': false
      })
    ).toBe('notifications')
  })
})
