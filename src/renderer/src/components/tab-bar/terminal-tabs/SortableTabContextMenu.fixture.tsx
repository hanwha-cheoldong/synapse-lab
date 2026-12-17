import { ContextMenu, ContextMenuTrigger } from '@/components/ui/context-menu'
import { FixtureCodeBackdrop } from '../../../component-fixtures/FixtureCodeBackdrop'
import { defineFixture } from '../../../component-fixtures/component-fixture'
import { setRendererUiLanguage } from '@/i18n/i18n'
import { LOCAL_EXECUTION_HOST_ID } from '../../../../../shared/execution-host/execution-host'
import { ConfirmationDialogProvider } from '../../dismiss/confirmation/confirmation-dialog'
import { SortableTabContextMenu } from './SortableTabContextMenu'

const noop = (): void => {}

function makeMenuFixture(
  color: string | null,
  chat?: { sessionId: string },
  uiLanguage: 'en' | 'ko' = 'en',
  confirmDelete = false
) {
  return defineFixture({
    width: 320,
    render: () => (
      <ConfirmationDialogProvider>
        <div className="relative h-[380px] overflow-hidden bg-background">
          <FixtureCodeBackdrop />
          <ContextMenu>
            <ContextMenuTrigger asChild>
              <button type="button" data-menu-trigger="">
                Tab
              </button>
            </ContextMenuTrigger>
            <SortableTabContextMenu
              open
              tab={{ id: 'tab-1', worktreeId: 'wt-1', color }}
              unifiedTabId="tab-1"
              groupId="group-1"
              isActive
              tabCount={3}
              hasTabsToRight
              hasTabsToLeft={false}
              isPinned={false}
              onActivate={noop}
              onClose={noop}
              onCloseOthers={noop}
              onCloseToRight={noop}
              onCloseToLeft={noop}
              onRenameOpen={noop}
              onSetTabColor={noop}
              onTogglePin={noop}
              {...(chat
                ? {
                    nativeChat: { sessionId: chat.sessionId, agent: undefined },
                    chatHostId: LOCAL_EXECUTION_HOST_ID
                  }
                : {})}
            />
          </ContextMenu>
        </div>
      </ConfirmationDialogProvider>
    ),
    interact: async (frame) => {
      await setRendererUiLanguage(uiLanguage)
      const trigger = frame.querySelector<HTMLButtonElement>('[data-menu-trigger]')
      trigger?.dispatchEvent(
        new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 16, clientY: 8 })
      )
      await new Promise((resolve) => setTimeout(resolve, 150))
      if (confirmDelete) {
        const item = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find((el) =>
          el.textContent?.includes('Delete chat')
        )
        item?.click()
        await new Promise((resolve) => setTimeout(resolve, 300))
      }
    }
  })
}

export const open = makeMenuFixture(null)
export const openWithSelectedEndColor = makeMenuFixture('#14b8a6')
export const chat = makeMenuFixture(null, { sessionId: 'chat-1' })
export const chatKorean = makeMenuFixture(null, { sessionId: 'chat-1' }, 'ko')
export const groupMemberChat = makeMenuFixture(null, { sessionId: 'bot-group-member-1' })
export const chatDeleteConfirm = makeMenuFixture(null, { sessionId: 'chat-1' }, undefined, true)
