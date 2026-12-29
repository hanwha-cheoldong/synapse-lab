// @vitest-environment happy-dom
import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { ConfirmationDialogContext } from '@/components/dismiss/confirmation/confirmation-dialog-context'
import { ChatSecretKeepContext } from '../../chat-secrets/chat-secret-keep-context'
import { NativeChatPastedKeyChoices } from './NativeChatPastedKeyChoices'
import { maskPastedKeys } from './pasted-key-tokens'

// Stable answers, as the real hooks give: fresh ones would hide a cached choice.
vi.mock('../../chat-secrets/use-chat-secrets', () => {
  const support = { ok: true }
  const stored = { secrets: [], now: 0 }
  return { useChatSecretSupport: () => support, useStoredChatSecrets: () => stored }
})

const confirm = async (): Promise<boolean> => true
const scope = { sessionId: 'chat', environmentId: null }

afterEach(() => {
  cleanup()
  localStorage.clear()
})

// The compiled component once cached the choice, so a chosen key stayed unkeepable.
it('reads the keep choice again after it changes', () => {
  localStorage.setItem('synapseLab.chatSecretsPreview', '1')
  const text = maskPastedKeys(['ghp', 'Ab3'.repeat(12)].join('_'))
  const view = render(
    <ConfirmationDialogContext.Provider value={confirm}>
      <ChatSecretKeepContext.Provider value={scope}>
        <NativeChatPastedKeyChoices text={text} getField={() => null} />
      </ChatSecretKeepContext.Provider>
    </ConfirmationDialogContext.Provider>
  )

  fireEvent.click(view.getByText('Keep safely'))

  expect(view.container.querySelector('input')?.value).toBe('GITHUB_TOKEN')
})
