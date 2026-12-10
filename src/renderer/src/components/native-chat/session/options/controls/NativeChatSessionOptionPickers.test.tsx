// @vitest-environment happy-dom

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type {
  SessionOptionDescriptor,
  SessionOptionsSurface
} from '../../../../../../../shared/native-chat/input/native-chat-session-options'
import { TooltipProvider } from '../../../../ui/tooltip'
import type { NativeChatHarnessSwitchControl } from '../structured/use-native-chat-harness-switch'
import { NativeChatSessionOptionPickers } from './NativeChatSessionOptionPickers'

const release = vi.hoisted(() => ({ on: true }))
vi.mock(
  '../../../../../../../shared/agent-session/lifecycle/provider-switch/agent-session-provider-switch-release',
  () => ({ isAgentSessionProviderSwitchReleased: () => release.on })
)

afterEach(() => {
  cleanup()
  release.on = true
  vi.restoreAllMocks()
})

const MODEL_DESCRIPTOR: SessionOptionDescriptor = {
  id: 'model',
  category: 'model',
  label: 'Model',
  transport: 'agent-session',
  settable: true,
  valueSource: 'reported',
  kind: {
    type: 'select',
    currentValue: 'claude-sonnet-4-6',
    choices: [
      { value: 'claude-sonnet-4-6', label: 'Sonnet 4.6' },
      { value: 'claude-opus-4-6', label: 'Opus 4.6' }
    ]
  }
}

const SURFACE: SessionOptionsSurface = {
  getSnapshot: () => [MODEL_DESCRIPTOR],
  subscribe: () => () => {},
  setOption: async () => ({ snapshot: [MODEL_DESCRIPTOR] }),
  invokeAction: async () => ({ snapshot: [MODEL_DESCRIPTOR] })
}

const HARNESS_SWITCH: NativeChatHarnessSwitchControl = {
  activeAgent: 'claude',
  selectedAgent: 'claude',
  pendingSwitch: null,
  switching: false,
  switchTo: async () => true
}

function renderPickers(isWorking: boolean, harnessSwitch?: NativeChatHarnessSwitchControl | null) {
  return (
    <TooltipProvider delayDuration={0}>
      <NativeChatSessionOptionPickers
        surface={SURFACE}
        snapshot={[MODEL_DESCRIPTOR]}
        isWorking={isWorking}
        harnessSwitch={harnessSwitch}
      />
    </TooltipProvider>
  )
}

it('locks the model picker while working and re-enables it when finished', async () => {
  const view = render(renderPickers(true))
  const trigger = screen.getByRole('button', { name: /Model/ })

  expect(trigger.getAttribute('aria-disabled')).toBe('true')
  fireEvent.click(trigger)
  fireEvent.keyDown(trigger, { key: 'ArrowDown' })
  expect(screen.queryByRole('option')).toBeNull()

  fireEvent.focus(trigger)
  await waitFor(() => {
    expect(
      screen.getByRole('tooltip', {
        name: /You can change the model when the agent finishes working\./
      })
    ).toBeTruthy()
  })

  view.rerender(renderPickers(false))
  expect(trigger.getAttribute('aria-disabled')).toBeNull()
  fireEvent.click(trigger)
  expect(screen.getByRole('option', { name: /Sonnet 4\.6/ })).toBeTruthy()
})

it('locks the model picker while working even when harnessSwitch is present', async () => {
  const view = render(renderPickers(true, HARNESS_SWITCH))
  const trigger = screen.getByRole('button', { name: /Sonnet 4\.6/ })

  expect(trigger.getAttribute('aria-disabled')).toBe('true')
  fireEvent.click(trigger)
  expect(document.querySelector('[cmdk-input]')).toBeNull()

  fireEvent.focus(trigger)
  await waitFor(() => {
    expect(
      screen.getByRole('tooltip', {
        name: /You can change the model when the agent finishes working\./
      })
    ).toBeTruthy()
  })

  view.rerender(renderPickers(false, HARNESS_SWITCH))
  expect(trigger.getAttribute('aria-disabled')).toBeNull()
})

it('closes an open model picker immediately when work starts', () => {
  const view = render(renderPickers(false))
  const trigger = screen.getByRole('button', { name: /Model/ })

  fireEvent.click(trigger)
  expect(screen.getByRole('option', { name: /Sonnet 4\.6/ })).toBeTruthy()

  view.rerender(renderPickers(true))
  expect(screen.queryByRole('option')).toBeNull()
  expect(trigger.getAttribute('aria-disabled')).toBe('true')
})
