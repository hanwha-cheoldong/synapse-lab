// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useAppStore } from '@/store'
import { TooltipProvider } from '@/components/ui/tooltip'
import { SettingsSetupGuidePane } from '../settings/setup-guide/SettingsSetupGuidePane'
import SetupGuideModal from './SetupGuideModal'

// Live progress needs the desktop bridge; only the two surfaces' rails are under test.
vi.mock('./use-setup-guide-progress', () => ({
  useSetupGuideProgress: () => ({
    ready: true,
    stepDone: { notifications: true, 'default-agent': true, 'agent-capabilities': true },
    coreDoneCount: 3,
    coreTotal: 7
  })
}))

afterEach(cleanup)

const optionalRows = (): (HTMLElement | null)[] => [
  screen.queryByRole('heading', { name: 'Optional' }),
  screen.queryByRole('button', { name: /Set up mobile dev CoBots/ })
]

describe('the optional mobile dev CoBots step', () => {
  it('is left out of the settings checklist', () => {
    render(<SettingsSetupGuidePane />, { wrapper: TooltipProvider })

    expect(screen.getByRole('heading', { name: 'Milestones' })).toBeTruthy()
    expect(optionalRows()).toEqual([null, null])
  })

  it('stays in the Getting started window', () => {
    useAppStore.setState({ activeModal: 'setup-guide', modalData: {} })
    render(<SetupGuideModal />, { wrapper: TooltipProvider })

    expect(optionalRows()).not.toContain(null)
  })
})
