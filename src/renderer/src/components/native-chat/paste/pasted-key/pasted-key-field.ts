import type { ClipboardEvent, DragEvent } from 'react'
import { toast } from 'sonner'
import { translate } from '@/i18n/i18n'
import { toLfPastedText } from '@/lib/clipboard/clipboard-line-endings'
import { maskPastedKeys } from './pasted-key-tokens'

export function pastedKeyOverLimitNotice(): string {
  return translate(
    'components.native-chat.pastedKey.overLimit',
    'This paste is over the send limit, so it wasn’t added. Shorten it, then paste again.'
  )
}

/** For plain textareas: pasted or dropped text with a key goes in masked, others untouched. */
function takeText(field: HTMLTextAreaElement, raw: string): boolean {
  const text = toLfPastedText(raw)
  const masked = maskPastedKeys(text)
  if (masked === text) {
    return false
  }
  const kept = field.value.length - (field.selectionEnd - field.selectionStart)
  if (field.maxLength >= 0 && kept + Math.max(text.length, masked.length) > field.maxLength) {
    toast.error(pastedKeyOverLimitNotice())
    return true
  }
  field.focus()
  // execCommand keeps the field's own undo history and fires its change event.
  document.execCommand('insertText', false, masked)
  return true
}

export const pastedKeyFieldHandlers = {
  onPasteCapture: (event: ClipboardEvent<HTMLTextAreaElement>): void => {
    if (takeText(event.currentTarget, event.clipboardData.getData('text/plain'))) {
      event.preventDefault()
    }
  },
  onDropCapture: (event: DragEvent<HTMLTextAreaElement>): void => {
    if (takeText(event.currentTarget, event.dataTransfer.getData('text/plain'))) {
      event.preventDefault()
    }
  }
}

/** External dropped text with each key masked, or null to leave the drop to the editor. */
export function maskedDroppedText(data: DataTransfer | null): string | null {
  const text = toLfPastedText(data?.getData('text/plain') ?? '')
  const masked = maskPastedKeys(text)
  return masked === text ? null : masked
}
