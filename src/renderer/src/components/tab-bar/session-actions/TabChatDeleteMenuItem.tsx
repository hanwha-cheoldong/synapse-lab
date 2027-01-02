import { useEffect, useState } from 'react'
import { Trash2 } from 'lucide-react'
import { ContextMenuItem, ContextMenuSeparator } from '@/components/ui/context-menu'
import { MenuItemBlockedReason } from '@/components/ui/menu-item-blocked-reason'
import { useAppStore } from '@/store'
import { useTranslate } from '@/i18n/use-translate'
import {
  orcaChatGroupDeleteReason,
  useDeleteOrcaChat,
  useOrcaChatDeleteHostReason,
  type OrcaChatDeleteTarget
} from '@/lib/agent-session/chat-deletion/orca-chat-delete'
import { createNonSecureContextUuid } from '../../../../../shared/identifiers/non-secure-context-uuid'
import { isBotGroupMemberSession } from '../../../../../shared/bots/groups/bot-group'
import type { ExecutionHostId } from '../../../../../shared/execution-host/execution-host'
import type { AiVaultSession } from '../../../../../shared/ai-vault/contracts/ai-vault-types'
import type { TerminalTab } from '../../../../../shared/workspace-layout/terminal-tab-types'
import { closeAiVaultSessionTabs } from '../../right-sidebar/ai-vault/session-actions/ai-vault-session-delete-tabs'
import {
  lookupTabSessionHistoryRow,
  resolveTabSessionHistorySubject,
  type NativeChatTabSession
} from './tab-session-history-switch'

function useTerminalTabChatRow(
  tab: Pick<TerminalTab, 'id' | 'worktreeId'>,
  enabled: boolean
): AiVaultSession | null {
  const [subject] = useState(() =>
    enabled ? resolveTabSessionHistorySubject(useAppStore.getState(), { tab }) : null
  )
  const [row, setRow] = useState<AiVaultSession | null>(null)
  useEffect(() => {
    if (!subject) {
      return
    }
    let cancelled = false
    void lookupTabSessionHistoryRow(subject, (args) => window.api.aiVault.listSessions(args), {
      requestToken: createNonSecureContextUuid(),
      isCancelled: () => cancelled
    })
      .then((found) => {
        if (!cancelled && found?.structuredSession) {
          setRow(found)
        }
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [subject])
  return row
}

function DeleteChatItem({
  target,
  afterDelete
}: {
  target: OrcaChatDeleteTarget
  afterDelete?: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const deleteChat = useDeleteOrcaChat()
  const hostReason = useOrcaChatDeleteHostReason(target.hostId)
  const reason = isBotGroupMemberSession(target.sessionId)
    ? orcaChatGroupDeleteReason(t)
    : hostReason
  const label = t('bots.chats.delete', 'Delete chat')
  return (
    <>
      <ContextMenuSeparator />
      <MenuItemBlockedReason
        reason={reason}
        label={label}
        side="right"
        render={(blocked) => (
          <ContextMenuItem
            variant="destructive"
            {...blocked}
            onSelect={() => {
              if (!reason) {
                void deleteChat(target).then((deleted) => deleted && afterDelete?.())
              }
            }}
          >
            <Trash2 className="size-3.5 shrink-0" />
            {label}
          </ContextMenuItem>
        )}
      />
    </>
  )
}

/** The chat list's Delete chat for this tab: a chat tab, or a terminal tab whose conversation a chat owns. */
export function TabChatDeleteMenuItem({
  tab,
  nativeChat,
  chatHostId
}: {
  tab: Pick<TerminalTab, 'id' | 'worktreeId'>
  nativeChat?: NativeChatTabSession
  /** The host owning a chat tab's chat; absent for a live Home, which the list never deletes. */
  chatHostId?: ExecutionHostId
}): React.JSX.Element | null {
  const row = useTerminalTabChatRow(tab, !nativeChat)
  if (nativeChat) {
    return chatHostId ? (
      <DeleteChatItem target={{ hostId: chatHostId, sessionId: nativeChat.sessionId }} />
    ) : null
  }
  const owner = row?.structuredSession
  return row && owner ? (
    <DeleteChatItem
      target={{
        hostId: row.executionHostId,
        sessionId: owner.sessionId,
        pairingRevision: row.hostPairingRevision
      }}
      afterDelete={() => closeAiVaultSessionTabs(row)}
    />
  ) : null
}
