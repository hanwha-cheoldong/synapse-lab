import { useContext, useId } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useTranslate } from '@/i18n/use-translate'
import { isValidChatSecretName } from '../../../../../../shared/chat-secrets/chat-secret'
import { ChatSecretKeepContext } from '../../chat-secrets/chat-secret-keep-context'
import { chatSecretNotice } from '../../chat-secrets/chat-secret-notices'
import { chatSecretUiEnabled } from '../../chat-secrets/chat-secret-ui-gate'
import { useChatSecretSupport, useStoredChatSecrets } from '../../chat-secrets/use-chat-secrets'
import { defaultKeptKeyName, keepPastedKey, keptPastedKey } from './kept-pasted-keys'
import { pastedKeyValue, type PendingPastedKey } from './pasted-key-tokens'

type Keeping = { offered: boolean; held: ReadonlySet<string>; notice: React.JSX.Element | null }

/** What the box can offer for its pasted keys; null where keeping doesn't exist. */
export function useKeepPastedKey(): Keeping | null {
  const t = useTranslate()
  const context = useContext(ChatSecretKeepContext)
  const shown = chatSecretUiEnabled() ? context : null
  const scope = shown && 'sessionId' in shown ? shown : null
  const support = useChatSecretSupport(scope)
  const { secrets } = useStoredChatSecrets(support?.ok ? scope : null)
  const onServer = scope !== null && scope.environmentId !== null
  if (shown && 'unopenedAgent' in shown) {
    return {
      offered: false,
      held: new Set(),
      notice: (
        <p className="text-muted-foreground">
          {shown.unopenedAgent === 'claude' || shown.unopenedAgent === 'antigravity'
            ? t(
                'components.native-chat.chatSecrets.afterChatOpens',
                'You can keep keys safely after the chat opens.'
              )
            : chatSecretNotice('unsupported_agent')}
        </p>
      )
    }
  }
  if (!support) {
    return null
  }
  if (!support.ok) {
    return {
      offered: false,
      held: new Set(),
      notice: <p className="text-muted-foreground">{chatSecretNotice(support.code, onServer)}</p>
    }
  }
  return {
    offered: true,
    held: new Set(secrets.map((secret) => secret.name)),
    notice: (
      <div className="text-muted-foreground">
        <p className="text-foreground">
          {onServer
            ? t(
                'components.native-chat.chatSecrets.exposureWarningServer',
                'While a key is in use, other apps or AIs on this server may be able to read it.'
              )
            : t(
                'components.native-chat.chatSecrets.exposureWarning',
                'While a key is in use, other apps or AIs on this computer may be able to read it.'
              )}
        </p>
        <p>
          {t(
            'components.native-chat.chatSecrets.keepHint',
            'A kept key is saved when you send and removed after 24 hours. If the AI prints it, it can remain in the chat.'
          )}
        </p>
        {support.weakerProtection ? (
          <p>
            {t(
              'components.native-chat.chatSecrets.weakerProtection',
              'Kept keys have weaker protection on this server.'
            )}
          </p>
        ) : null}
      </div>
    )
  }
}

export function NativeChatKeepKeyRow({
  keeping,
  pastedKey
}: {
  keeping: Keeping
  pastedKey: PendingPastedKey
}): React.JSX.Element | null {
  const t = useTranslate()
  const inputId = useId()
  const choice = keptPastedKey(pastedKey.id)
  if (!keeping.offered || pastedKeyValue(pastedKey.id) === null) {
    return null
  }
  if (!choice) {
    return (
      <Button
        type="button"
        size="xs"
        variant="secondary"
        onClick={() =>
          keepPastedKey(pastedKey.id, {
            name: defaultKeptKeyName(pastedKey.label),
            replace: false
          })
        }
      >
        {t('components.native-chat.chatSecrets.keep', 'Keep safely')}
      </Button>
    )
  }
  const taken = keeping.held.has(choice.name)
  const problem = !isValidChatSecretName(choice.name)
    ? chatSecretNotice('invalid_name')
    : taken && !choice.replace
      ? chatSecretNotice('name_taken')
      : null
  return (
    <div className="flex w-full flex-col gap-1 pl-5.5">
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor={inputId} className="text-muted-foreground">
          {t('components.native-chat.chatSecrets.keptAs', 'Keep safely as')}
        </label>
        <Input
          id={inputId}
          value={choice.name}
          spellCheck={false}
          autoCapitalize="characters"
          aria-invalid={problem !== null}
          className="min-w-40 flex-1"
          onChange={(event) =>
            keepPastedKey(pastedKey.id, {
              name: event.target.value.toUpperCase(),
              replace: false
            })
          }
          // Enter here must not send the message.
          onKeyDown={(event) => event.stopPropagation()}
        />
        {taken ? (
          <Button
            type="button"
            size="xs"
            variant="outline"
            aria-pressed={choice.replace}
            onClick={() => keepPastedKey(pastedKey.id, { ...choice, replace: !choice.replace })}
          >
            {choice.replace
              ? t('components.native-chat.chatSecrets.willReplace', 'Will replace the old value')
              : t('components.native-chat.chatSecrets.replace', 'Replace the old value')}
          </Button>
        ) : null}
        <Button
          type="button"
          size="xs"
          variant="ghost"
          onClick={() => keepPastedKey(pastedKey.id, null)}
        >
          {t('components.native-chat.chatSecrets.dontKeep', 'Don’t keep')}
        </Button>
      </div>
      {problem ? (
        <p role="alert" className="text-destructive">
          {problem}
        </p>
      ) : null}
    </div>
  )
}
