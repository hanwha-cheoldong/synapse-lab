import { useCallback, type Dispatch, type MutableRefObject, type SetStateAction } from 'react'
import { translate } from '@/i18n/i18n'
import { ensureOnboardingStarterBots, type StarterBotAgents } from './onboarding-starter-bots'
import type { CloseWith } from './use-onboarding-flow-actions'
import type { StepNumber } from './use-onboarding-flow-types'
import { MOBILE_BOT_KINDS } from '../../../../shared/bots/mobile-bot-setup'

export function useOnboardingDismiss({
  canNavigate,
  inFlightRef,
  busyLabel,
  setBusyLabel,
  setError,
  stepNumber,
  resolveDefaultStarterBotAgents,
  consumeStepDurationMs,
  closeWith
}: {
  canNavigate: () => boolean
  inFlightRef: MutableRefObject<boolean>
  busyLabel: string | null
  setBusyLabel: Dispatch<SetStateAction<string | null>>
  setError: Dispatch<SetStateAction<string | null>>
  stepNumber: StepNumber
  resolveDefaultStarterBotAgents: () => Promise<StarterBotAgents>
  consumeStepDurationMs: () => number
  closeWith: CloseWith
}) {
  return useCallback(
    async (advancedVia: 'button' | 'keyboard' = 'button'): Promise<boolean> => {
      if (!canNavigate() || inFlightRef.current || busyLabel) {
        return false
      }
      inFlightRef.current = true
      const durationMs = consumeStepDurationMs()
      setError(null)
      setBusyLabel(translate('components.onboarding.flow.actions.continue', 'Continue'))
      return resolveDefaultStarterBotAgents()
        .then((agents) => ensureOnboardingStarterBots(MOBILE_BOT_KINDS, agents, setError))
        .then(() => closeWith('dismissed', stepNumber, undefined, { durationMs, advancedVia }))
        .finally(() => {
          setBusyLabel(null)
          inFlightRef.current = false
        })
    },
    [
      canNavigate,
      inFlightRef,
      busyLabel,
      closeWith,
      consumeStepDurationMs,
      stepNumber,
      resolveDefaultStarterBotAgents,
      setBusyLabel,
      setError
    ]
  )
}
