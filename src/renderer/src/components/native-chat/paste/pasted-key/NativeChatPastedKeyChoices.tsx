import { KeyRound } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useConfirmationDialog } from '@/components/dismiss/confirmation/confirmation-dialog-context'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import type { NativeChatComposerInput } from '../../composer/editor/native-chat-composer-input'
import { pastedKeyValue, pendingPastedKeys, type PendingPastedKey } from './pasted-key-tokens'
import { keepPastedKey, useKeptPastedKeys } from './kept-pasted-keys'
import { NativeChatKeepKeyRow, useKeepPastedKey } from './NativeChatKeepKeyRow'

type Field = HTMLTextAreaElement | NativeChatComposerInput

type Props = {
  text: string
  getField: () => Field | null | undefined
  className?: string
}

function replaceToken(field: Field, token: string, replacement: string): void {
  const start = field.value.indexOf(token)
  if (start === -1) {
    return
  }
  const end = start + token.length
  if (field instanceof HTMLTextAreaElement) {
    // setRangeText needs no focus, which a closing dialog may still be holding.
    field.setRangeText(replacement, start, end, 'end')
    field.dispatchEvent(new Event('input', { bubbles: true }))
    field.focus()
    return
  }
  field.setSelectionRange(start, end)
  field.insertText?.(replacement)
  field.focus()
}

/** Remove / Paste as is, for each pasted key still waiting in `text`. */
export function NativeChatPastedKeyChoices(props: Props): React.JSX.Element | null {
  const keys = pendingPastedKeys(props.text)
  return keys.length > 0 ? <PastedKeyList {...props} keys={keys} /> : null
}

function PastedKeyList({
  keys,
  getField,
  className
}: Props & { keys: PendingPastedKey[] }): React.JSX.Element {
  const t = useTranslate()
  const confirm = useConfirmationDialog()
  const keeping = useKeepPastedKey()
  useKeptPastedKeys()
  const replace = (token: string, replacement: string): void => {
    const field = getField()
    if (field) {
      replaceToken(field, token, replacement)
    }
  }
  const pasteAsIs = async (key: PendingPastedKey): Promise<void> => {
    const value = pastedKeyValue(key.id)
    if (
      value !== null &&
      (await confirm({
        title: t('components.native-chat.pastedKey.confirmTitle', 'Paste this key as is?'),
        description: t(
          'components.native-chat.pastedKey.confirmDescription',
          'The full value stays in the chat history and is sent to the AI service. This check only catches known key formats.'
        ),
        confirmLabel: t('components.native-chat.pastedKey.pasteAsIs', 'Paste as is'),
        initialFocus: 'cancel',
        ignoresOpeningGesture: true
      }))
    ) {
      keepPastedKey(key.id, null)
      replace(key.token, value)
    }
  }
  return (
    <div
      className={cn(
        'flex w-full flex-col gap-1 rounded-md border border-border bg-muted/50 p-2 text-xs',
        className
      )}
    >
      <p role="status" className="text-muted-foreground">
        {keeping?.offered
          ? t(
              'components.native-chat.chatSecrets.chooseBeforeSending',
              'Before sending, choose Keep safely, Remove or Paste as is for each pasted key.'
            )
          : t(
              'components.native-chat.pastedKey.chooseBeforeSending',
              'Before sending, choose Remove or Paste as is for each pasted key.'
            )}
      </p>
      {keys.map((key) => (
        <div
          key={key.id}
          data-pasted-key={key.id}
          className="flex flex-wrap items-center gap-2"
          onKeyDown={(event) => {
            // A held Enter from a blocked send must not press the button that took focus.
            if (event.key === 'Enter' && event.repeat) {
              event.preventDefault()
            }
            // The surrounding card or composer must not read these keys as its own.
            if (event.key === 'Enter' || event.key === ' ') {
              event.stopPropagation()
            }
          }}
        >
          <KeyRound aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
          <span className="flex-1 whitespace-nowrap font-mono text-foreground">{key.label}</span>
          {/* Kept together, so a narrow box wraps both buttons under the key. */}
          <div className="ml-auto flex gap-2">
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={() => {
                keepPastedKey(key.id, null)
                replace(key.token, '')
              }}
            >
              {t('components.native-chat.pastedKey.remove', 'Remove')}
            </Button>
            {pastedKeyValue(key.id) === null ? null : (
              <Button type="button" size="xs" variant="ghost" onClick={() => void pasteAsIs(key)}>
                {t('components.native-chat.pastedKey.pasteAsIs', 'Paste as is')}
              </Button>
            )}
          </div>
          {keeping ? <NativeChatKeepKeyRow keeping={keeping} pastedKey={key} /> : null}
        </div>
      ))}
      {keeping?.notice}
    </div>
  )
}
