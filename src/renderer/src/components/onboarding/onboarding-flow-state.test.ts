import { describe, expect, it } from 'vitest'
import {
  prepareSkippedOnboardingPreferences,
  remapOpenOnboardingLastCompletedStep
} from './onboarding-flow-state'
import { shouldShowOnboarding } from './should-show-onboarding'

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

describe('shouldShowOnboarding for existing profiles (TC8)', () => {
  const checklist = {
    addedRepo: false,
    choseAgent: false,
    ranFirstAgent: false,
    ranSecondAgentOnSameTask: false,
    triedCmdJ: false,
    shapedSidebar: false,
    reviewedDiff: false,
    openedPr: false,
    addedFolder: false,
    openedFile: false,
    ranAgentOnFile: false,
    dismissed: false
  }

  it('does not show onboarding when a profile is completed, dismissed, or missing state', () => {
    expect(shouldShowOnboarding(null)).toBe(false)
    expect(
      shouldShowOnboarding({
        flowVersion: 4,
        lastCompletedStep: 6,
        closedAt: 1_700_000_000_000,
        outcome: 'completed',
        checklist
      })
    ).toBe(false)
    expect(
      shouldShowOnboarding({
        flowVersion: 4,
        lastCompletedStep: 1,
        closedAt: 1_700_000_000_000,
        outcome: 'dismissed',
        checklist
      })
    ).toBe(false)
  })

  it('shows onboarding only when closedAt is null', () => {
    expect(
      shouldShowOnboarding({
        flowVersion: 4,
        lastCompletedStep: 0,
        closedAt: null,
        outcome: null,
        checklist
      })
    ).toBe(true)
  })
})
