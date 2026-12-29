// @vitest-environment happy-dom
import { render, screen } from '@testing-library/react'
import { Layers } from 'lucide-react'
import { describe, expect, it, vi } from 'vitest'
import { ONBOARDING_STARTER_BOT_FOLDER_ICON } from '../onboarding/onboarding-starter-bot-folder'
import { BotFolderIconPicker } from './folders/BotFolderIconPicker'
import { FolderGlyph, getFolderIcons } from './folders/BotFolderMenu'

describe('onboarding starter folder icon (TC7)', () => {
  it('registers SmartphoneCode instead of falling back to Layers and renders smartphone+code SVG shapes', () => {
    const registered = getFolderIcons().get(ONBOARDING_STARTER_BOT_FOLDER_ICON)
    expect(registered).toBeDefined()
    expect(registered).not.toBe(Layers)

    const { container } = render(
      <FolderGlyph folder={{ icon: ONBOARDING_STARTER_BOT_FOLDER_ICON }} />
    )
    const svg = container.querySelector('svg')
    expect(svg).not.toBeNull()
    expect(svg?.querySelector('rect')).not.toBeNull()
    expect(svg?.querySelectorAll('path').length).toBeGreaterThanOrEqual(3)
  })

  it('includes SmartphoneCode as a selectable button in BotFolderIconPicker', () => {
    render(
      <BotFolderIconPicker
        name="Mobile Development"
        appearance={{ icon: ONBOARDING_STARTER_BOT_FOLDER_ICON }}
        onChange={vi.fn()}
        loading={false}
        onLoading={vi.fn()}
      />
    )

    const button = screen.getByRole('button', { name: ONBOARDING_STARTER_BOT_FOLDER_ICON })
    expect(button.getAttribute('aria-pressed')).toBe('true')
  })
})
