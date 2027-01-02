// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { ConfirmationDialogContext } from '@/lib/confirmation/confirmation-dialog-context'
import { TooltipProvider } from '@/components/ui/tooltip'
import type { Bot } from '../../../../../shared/bot-types'
import { makeTestBotItem } from '../../../../../shared/bots/items/bot-item.test-fixture'
import { clearNativeChatComposerDraftsForTests } from '../../../store/native-chat/drafts/native-chat-draft-reset'
import { BotItemCommentBox } from './comments/BotItemCommentBox'

afterEach(() => {
  cleanup()
  clearNativeChatComposerDraftsForTests()
})

const NOW = 1_800_000_000_000

const bot: Bot = {
  id: 'agent',
  name: 'Agent',
  hostId: 'local',
  folder: 'agent',
  folderWorkspaceId: 'fw-agent',
  agent: 'claude',
  avatar: null,
  paused: false,
  notifications: { needsPermission: true, taskComplete: true, couldNotFinish: true },
  members: [],
  slack: null,
  linear: null,
  github: null,
  chatSessionId: 'chat',
  createdAt: NOW,
  updatedAt: NOW
}

const KEY = ['ghp', 'Ab3'.repeat(12)].join('_')

function setup(itemUid: string, confirmed: boolean) {
  const onSend = vi.fn<Parameters<typeof BotItemCommentBox>[0]['onSend']>(() => null)
  const confirm = vi.fn(async () => confirmed)
  render(
    <ConfirmationDialogContext.Provider value={confirm}>
      <TooltipProvider>
        <BotItemCommentBox
          bot={bot}
          item={makeTestBotItem(1, { uid: itemUid })}
          attachTo={null}
          onSend={onSend}
        />
      </TooltipProvider>
    </ConfirmationDialogContext.Provider>
  )
  const textbox = screen.getByRole('textbox')
  const clipboardData = new DataTransfer()
  clipboardData.setData('text/plain', `token=${KEY} please`)
  fireEvent.paste(textbox, { clipboardData })
  return { onSend, confirm, textbox }
}

it('holds a comment with a pasted key until it is removed, and posts it without the value', () => {
  const { onSend, textbox } = setup('item-remove', false)
  expect(textbox.textContent).not.toContain(KEY)
  fireEvent.keyDown(textbox, { key: 'Enter' })
  expect(onSend).not.toHaveBeenCalled()
  expect(document.activeElement).toBe(screen.getByText('Remove'))
  act(() => {
    fireEvent.click(screen.getByText('Remove'))
  })
  fireEvent.keyDown(textbox, { key: 'Enter' })
  expect(onSend).toHaveBeenCalledTimes(1)
  expect(onSend.mock.calls[0]?.[0]).toBe('token= please')
})

it('posts the value only after Paste as is is confirmed', async () => {
  const { onSend, confirm, textbox } = setup('item-as-is', true)
  await act(async () => {
    fireEvent.click(screen.getByText('Paste as is'))
  })
  expect(confirm).toHaveBeenCalledOnce()
  fireEvent.keyDown(textbox, { key: 'Enter' })
  expect(onSend.mock.calls[0]?.[0]).toBe(`token=${KEY} please`)
})
