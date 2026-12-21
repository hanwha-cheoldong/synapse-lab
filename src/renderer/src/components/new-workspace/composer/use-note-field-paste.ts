import React, { useState } from 'react'
import { useFieldError } from '@/components/ui/field-error'
import { TEXT_CONTROL_PASTE_DIRECT_MAX_BYTES } from '@/lib/text-input/paste/text-control-paste-model'
import {
  measureTextControlPasteByteLength,
  pasteTextIntoTextControl,
  shouldHandleTextControlPaste
} from '@/lib/text-input/paste/text-control-paste'
import type { useTranslate } from '@/i18n/use-translate'

/** Large pastes into the note go through the chunked paste path; one that is refused shows an inline error. */
export function useNoteFieldPaste(
  note: string,
  t: ReturnType<typeof useTranslate>
): {
  pasteTooLarge: boolean
  noteError: ReturnType<typeof useFieldError>
  handleNotePaste: (event: React.ClipboardEvent<HTMLTextAreaElement>) => void
} {
  const [paste, setPaste] = useState<{ note: string; tooLarge: boolean } | null>(null)
  if (paste && paste.note !== note) {
    setPaste(null)
  }
  const pasteTooLarge = paste?.note === note && paste.tooLarge
  const noteError = useFieldError(
    pasteTooLarge &&
      t(
        'auto.components.NewWorkspaceComposerCard.notePasteTooLarge',
        'Paste is too large for the note field.'
      )
  )
  const handleNotePaste = (event: React.ClipboardEvent<HTMLTextAreaElement>): void => {
    const text = event.clipboardData.getData('text/plain')
    const measurement = measureTextControlPasteByteLength(text, {
      stopAfterBytes: TEXT_CONTROL_PASTE_DIRECT_MAX_BYTES
    })
    if (
      !measurement.exceededLimit &&
      !shouldHandleTextControlPaste(text, {
        measuredByteLength: measurement.byteLength
      })
    ) {
      setPaste(null)
      return
    }

    event.preventDefault()
    event.stopPropagation()
    const textarea = event.currentTarget
    const attempt = { note, tooLarge: false }
    setPaste(attempt)
    void pasteTextIntoTextControl(textarea, text, {
      source: 'clipboard',
      canContinue: (target) => target.ownerDocument.activeElement === target
    })
      .then((result) => {
        const tooLarge = result.status === 'rejected' && result.reason === 'too-large'
        const resultState = tooLarge ? { note, tooLarge } : null
        setPaste((current) => (current === attempt ? resultState : current))
      })
      .catch(() => setPaste((current) => (current === attempt ? null : current)))
  }
  return { pasteTooLarge, noteError, handleNotePaste }
}
