import { describe, expect, it } from 'vitest'
import {
  prepareSkippedOnboardingPreferences,
  remapOpenOnboardingLastCompletedStep
} from './onboarding-flow-state'

describe('resuming flow v4 progress after the starter bots step was appended', () => {
  it.each([1, 3, 5])('keeps open progress at step %i', (lastCompletedStep) => {
    expect(
      remapOpenOnboardingLastCompletedStep({ flowVersion: 4, outcome: null, lastCompletedStep })
    ).toBe(lastCompletedStep)
  })
})

it("shows a settings write failure without Electron's IPC wrapper", async () => {
  const errors: (string | null)[] = []
  const applied = await prepareSkippedOnboardingPreferences({
    currentStepId: 'theme',
    lookBeforePreview: null,
    settingsTheme: 'dark',
    selectedAgent: null,
    agentSurface: 'terminal',
    settings: null,
    setTheme: () => {},
    applyTheme: () => {},
    updateSettings: async () => {
      throw new Error("Error invoking remote method 'settings:update': Error: EACCES")
    },
    setError: (message) => errors.push(message)
  })

  expect(applied).toBe(false)
  expect(errors).toEqual(['EACCES'])
})
