import type { Dispatch, SetStateAction } from 'react'
import type { TuiAgent } from '../../../../shared/agent-launch/catalog/tui-agent'
import type { MobileBotKind } from '../../../../shared/bots/mobile-bot-setup'
import type { OnboardingState } from '../../../../shared/onboarding/onboarding-state-types'
import type { GlobalSettings } from '../../../../shared/settings/global-settings-types'
import type { OnboardingStepSkipOptions, TaskSourcesExitAction } from './onboarding-flow-state'
import type { StarterBotAgents } from './onboarding-starter-bots'
import type { CloseWith } from './use-onboarding-flow-actions'
import type { PersistCurrentStepResult } from './use-onboarding-flow-persistence'

export type StepNumber = 1 | 2 | 3 | 4 | 5 | 6
export type StepId =
  | 'agent_surface'
  | 'agent'
  | 'theme'
  | 'integrations'
  | 'windows_terminal'
  | 'notifications'
  | 'starter_bots'

export type AgentSurface = 'chat' | 'terminal'

// Why: the Chat/Terminal page shares step 1 with the agent page so persisted progress and step telemetry keep their numbering.
export const STEPS: readonly {
  id: StepId
  stepNumber: StepNumber
  valueKind:
    | 'agent'
    | 'theme'
    | 'integrations'
    | 'windows_terminal'
    | 'notifications'
    | 'starter_bots'
}[] = [
  { id: 'agent_surface', stepNumber: 1, valueKind: 'agent' },
  { id: 'agent', stepNumber: 1, valueKind: 'agent' },
  { id: 'theme', stepNumber: 2, valueKind: 'theme' },
  { id: 'integrations', stepNumber: 3, valueKind: 'integrations' },
  { id: 'windows_terminal', stepNumber: 4, valueKind: 'windows_terminal' },
  { id: 'notifications', stepNumber: 5, valueKind: 'notifications' },
  { id: 'starter_bots', stepNumber: 6, valueKind: 'starter_bots' }
]

/** Resume at the first page past the last completed step number; finished flows reopen on the last page. */
export function stepIndexAfterCompletedStep(lastCompletedStep: number): number {
  const index = STEPS.findIndex((step) => step.stepNumber > lastCompletedStep)
  return index === -1 ? STEPS.length - 1 : index
}

export type OnboardingFlowActionsArgs = {
  canNavigate: () => boolean
  isFinalStep: boolean
  busyLabel: string | null
  setBusyLabel: Dispatch<SetStateAction<string | null>>
  setError: Dispatch<SetStateAction<string | null>>
  currentStep: (typeof STEPS)[number]
  consumeStepDurationMs: () => number
  trackTaskSourcesSnapshot: (
    exitAction: TaskSourcesExitAction,
    durationMs: number,
    advancedVia: 'button' | 'keyboard'
  ) => void
  settings: GlobalSettings | null
  persistCurrentStep: () => Promise<PersistCurrentStepResult>
  selectedWorkspaceId: string | null
  closeWith: CloseWith
  openModal: (modal: 'add-repo') => void
  getNextStepIndex: (index: number) => number
  onOnboardingChange: (state: OnboardingState) => void
  stepIndex: number
  setStepIndex: Dispatch<SetStateAction<number>>
  selectedAgent: TuiAgent | null
  starterBotKinds: readonly MobileBotKind[]
  createStarterGroup: boolean
  starterBotAgents: StarterBotAgents
  resolveDefaultStarterBotAgents: () => Promise<StarterBotAgents>
  starterBotsLoading?: boolean
  agentSurface: AgentSurface
  themeLookBaseline: GlobalSettings | null
  setTheme: Dispatch<SetStateAction<GlobalSettings['theme']>>
  updateSettings: (updates: Partial<GlobalSettings>) => Promise<void> | void
  skipOptions: OnboardingStepSkipOptions
}
