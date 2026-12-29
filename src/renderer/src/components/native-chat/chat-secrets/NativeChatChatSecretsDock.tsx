import { useState } from 'react'
import { KeyRound, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { useIntlLocale, useTranslate } from '@/i18n/use-translate'
import type {
  ChatSecretApprovalRequest,
  ChatSecretSummary
} from '../../../../../shared/chat-secrets/chat-secret'
import type { RuntimeClientTarget } from '../../../../../shared/remote-runtime/host-catalog/runtime-client-target'
import { NativeChatWorkerDockFrame } from '../tools/tasks/dock/NativeChatWorkerDockFrame'
import { decideChatSecretUse, deleteChatSecret, type ChatSecretScope } from './chat-secret-client'
import { chatSecretUiEnabled } from './chat-secret-ui-gate'
import { useChatSecretApprovals } from './use-chat-secret-approvals'
import { useStoredChatSecrets } from './use-chat-secrets'

/** Above the composer: uses waiting for an allow, and the keys this chat keeps. */
export function NativeChatChatSecretsDock({
  sessionId,
  target
}: {
  sessionId: string
  target: RuntimeClientTarget
}): React.JSX.Element | null {
  const scope =
    chatSecretUiEnabled() && target.kind === 'local' ? { sessionId, environmentId: null } : null
  // Keyed so one chat's denied note and key list never show in the next.
  return scope ? <Dock key={sessionId} scope={scope} /> : null
}

function Dock({ scope }: { scope: ChatSecretScope }): React.JSX.Element | null {
  const t = useTranslate()
  const requests = useChatSecretApprovals(scope)
  const { secrets, now } = useStoredChatSecrets(scope)
  const [denied, setDenied] = useState(false)
  const failed = (): void => {
    toast.error(
      t('components.native-chat.chatSecrets.actionFailed', 'That didn’t work. Try again.')
    )
  }
  const decide = (request: ChatSecretApprovalRequest, allow: boolean): void => {
    decideChatSecretUse(scope, request.requestId, allow).then(() => setDenied(!allow), failed)
  }
  if (requests.length === 0 && secrets.length === 0 && !denied) {
    return null
  }
  return (
    <NativeChatWorkerDockFrame>
      <div className="flex flex-col gap-2 text-xs" data-native-chat-secrets="">
        {requests.map((request) => (
          <ApprovalCard key={request.requestId} request={request} decide={decide} />
        ))}
        {denied ? (
          <div className="flex items-center gap-2 rounded-md border border-border bg-muted/50 p-2">
            <p role="status" className="flex-1 text-muted-foreground">
              {t(
                'components.native-chat.chatSecrets.denied',
                'Denied. To let it use the key, ask the AI to run the task again; you’ll be asked then.'
              )}
            </p>
            <Button type="button" size="xs" variant="ghost" onClick={() => setDenied(false)}>
              {t('components.native-chat.chatSecrets.dismiss', 'Dismiss')}
            </Button>
          </div>
        ) : null}
        {secrets.length > 0 ? (
          <StoredKeys
            secrets={secrets}
            now={now}
            remove={(name) => void deleteChatSecret(scope, name).catch(failed)}
          />
        ) : null}
      </div>
    </NativeChatWorkerDockFrame>
  )
}

function ApprovalCard({
  request,
  decide
}: {
  request: ChatSecretApprovalRequest
  decide: (request: ChatSecretApprovalRequest, allow: boolean) => void
}): React.JSX.Element {
  const t = useTranslate()
  const locale = useIntlLocale()
  const until = new Date(request.allowedUntil).toLocaleString(locale, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  })
  return (
    <div role="group" className="flex flex-col gap-1.5 rounded-md border border-border bg-card p-3">
      <p className="text-sm font-medium text-foreground">
        {t('components.native-chat.chatSecrets.askTitle', 'Let the AI use this key? {{names}}', {
          names: request.names.join(', ')
        })}
      </p>
      <p className="text-muted-foreground">
        {t(
          'components.native-chat.chatSecrets.commandsReported',
          'Commands as the AI reported them; what actually runs may differ:'
        )}
      </p>
      <ul className="scrollbar-sleek flex max-h-32 flex-col gap-1 overflow-auto">
        {request.commands.map((command) => (
          <li key={command}>
            <code className="block rounded bg-muted px-2 py-1 font-mono break-all whitespace-pre-wrap text-muted-foreground">
              {command}
            </code>
          </li>
        ))}
      </ul>
      {request.moreCommands > 0 ? (
        <p className="text-foreground">
          {t(
            'components.native-chat.chatSecrets.moreCommands',
            'Other commands not shown: {{total}}',
            { total: request.moreCommands }
          )}
        </p>
      ) : null}
      <p className="font-medium text-foreground">
        {t(
          'components.native-chat.chatSecrets.askScope',
          'Allowing lets every command in this chat use it, subagents’ included, without asking until {{until}}. If the AI prints it, it can remain in the chat.',
          { until }
        )}
      </p>
      {request.waiting ? null : (
        <p role="status" className="text-foreground">
          {t(
            'components.native-chat.chatSecrets.timedOut',
            'The command stopped waiting after 90 seconds. Allow, then ask the AI to run the task again.'
          )}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" size="xs" variant="outline" onClick={() => decide(request, false)}>
          {t('components.native-chat.chatSecrets.deny', 'Deny')}
        </Button>
        <Button type="button" size="xs" onClick={() => decide(request, true)}>
          {t('components.native-chat.chatSecrets.allow', 'Allow')}
        </Button>
      </div>
    </div>
  )
}

function StoredKeys({
  secrets,
  now,
  remove
}: {
  secrets: readonly ChatSecretSummary[]
  now: number
  remove: (name: string) => void
}): React.JSX.Element {
  const t = useTranslate()
  const [open, setOpen] = useState(false)
  const left = (expiresAt: number): string => {
    const minutes = Math.max(0, Math.ceil((expiresAt - now) / 60_000))
    return t('components.native-chat.chatSecrets.timeLeft', '{{hours}}h {{minutes}}m left', {
      hours: Math.floor(minutes / 60),
      minutes: minutes % 60
    })
  }
  return (
    <div className="rounded-md border border-border bg-muted/50">
      <Button
        type="button"
        size="xs"
        variant="ghost"
        aria-expanded={open}
        className="w-full justify-start"
        onClick={() => setOpen(!open)}
      >
        <KeyRound aria-hidden />
        {t('components.native-chat.chatSecrets.keptList', 'Kept keys ({{total}})', {
          total: secrets.length
        })}
      </Button>
      {open ? (
        <ul className="flex flex-col gap-1 px-2 pb-2">
          {secrets.map((secret) => (
            <li key={secret.name} className="flex items-center gap-2">
              <span className="min-w-0 flex-1 truncate font-mono text-foreground">
                {secret.name}
              </span>
              <span className="text-muted-foreground">{left(secret.expiresAt)}</span>
              <Button
                type="button"
                size="icon-xs"
                variant="ghost"
                aria-label={t('components.native-chat.chatSecrets.delete', 'Delete {{name}}', {
                  name: secret.name
                })}
                onClick={() => remove(secret.name)}
              >
                <Trash2 aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
