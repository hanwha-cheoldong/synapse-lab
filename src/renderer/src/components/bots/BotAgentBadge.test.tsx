// @vitest-environment happy-dom
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { TooltipProvider } from '@/components/ui/tooltip'
import type { TerminalAgent } from '../../../../shared/agent-status/identity/terminal-agent'
import { BotAgentBadge } from './BotAgentBadge'

function renderBadge(agent: TerminalAgent | null | undefined) {
  return render(
    <TooltipProvider>
      <BotAgentBadge agent={agent} />
    </TooltipProvider>
  )
}

describe('BotAgentBadge', () => {
  it('renders Claude Code icon and accessible label for claude', () => {
    renderBadge('claude')
    const badge = screen.getByRole('img', { name: 'Agent: Claude Code' })
    expect(badge.getAttribute('data-bot-agent-badge')).toBe('claude')
    expect(badge.querySelector('svg')).not.toBeNull()
  })

  it('renders bundled icon for antigravity', () => {
    renderBadge('antigravity')
    const badge = screen.getByRole('img', { name: 'Agent: Antigravity' })
    expect(badge.getAttribute('data-bot-agent-badge')).toBe('antigravity')
    const img = badge.querySelector('img')
    expect(img).not.toBeNull()
    expect(img?.getAttribute('src')).toBeTruthy()
  })

  it('renders letter fallback without broken image for missing agent', () => {
    const { unmount } = renderBadge(undefined)
    const missing = screen.getByRole('img', { name: 'Agent: Unknown agent' })
    expect(missing.getAttribute('data-bot-agent-badge')).toBe('unknown')
    expect(missing.querySelector('svg')).not.toBeNull()
    expect(missing.querySelector('img')).toBeNull()
    unmount()

    renderBadge(null)
    const nullAgent = screen.getByRole('img', { name: 'Agent: Unknown agent' })
    expect(nullAgent.getAttribute('data-bot-agent-badge')).toBe('unknown')
    expect(nullAgent.querySelector('svg')).not.toBeNull()
    expect(nullAgent.querySelector('img')).toBeNull()
  })
})
