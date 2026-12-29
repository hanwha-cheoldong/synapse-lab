import type { JSONContent } from '@tiptap/core'
import { detectPastedKeys } from '../../../../../../shared/secrets/pasted-key-detect'
import { createNonSecureContextUuid } from '../../../../../../shared/identifiers/non-secure-context-uuid'

/** A pasted key's value lives only here, in this window's memory, until the user chooses. */
const values = new Map<string, string>()

const TOKEN_SOURCE = '⟦[^⟦⟧\\n]{0,80}#([0-9a-f]{8})⟧'

export type PendingPastedKey = { id: string; token: string; label: string }

export function pastedKeyTokenPattern(): RegExp {
  return new RegExp(TOKEN_SOURCE, 'g')
}

/** `text` with each recognized key swapped for a token that names it; unchanged without keys. */
export function maskPastedKeys(text: string): string {
  let masked = ''
  let end = 0
  for (const match of detectPastedKeys(text)) {
    const id = createNonSecureContextUuid().slice(0, 8)
    values.set(id, text.slice(match.start, match.end))
    masked += `${text.slice(end, match.start)}⟦${match.name} ${match.preview}… #${id}⟧`
    end = match.end
  }
  return masked + text.slice(end)
}

export function pendingPastedKeys(text: string): PendingPastedKey[] {
  if (!text.includes('⟦')) {
    return []
  }
  return [...text.matchAll(pastedKeyTokenPattern())].map(([token, id]) => ({
    id,
    token,
    label: token.slice(1, token.lastIndexOf(' #'))
  }))
}

export function pastedKeyValue(id: string): string | null {
  return values.get(id) ?? null
}

export function stripPastedKeyTokens(text: string): string {
  return text.includes('⟦') ? text.replace(pastedKeyTokenPattern(), '') : text
}

/** The editor document with tokens removed; ProseMirror refuses empty text nodes, so those go. */
export function stripPastedKeyTokensFromDocument(node: JSONContent): JSONContent {
  if (!node.content) {
    return node
  }
  return {
    ...node,
    content: node.content.flatMap((child) => {
      if (child.text === undefined) {
        return [stripPastedKeyTokensFromDocument(child)]
      }
      const text = stripPastedKeyTokens(child.text)
      return text ? [{ ...child, text }] : []
    })
  }
}

/** True while `text` still holds an unchosen key; moves focus to its choices. */
export function holdSendForPastedKey(
  text: string,
  decided: (id: string) => boolean = () => false
): boolean {
  const first = pendingPastedKeys(text).find((key) => !decided(key.id))
  if (!first) {
    return false
  }
  if (typeof document !== 'undefined') {
    document.querySelector<HTMLButtonElement>(`[data-pasted-key="${first.id}"] button`)?.focus()
  }
  return true
}

/** Shows the first typed answer still holding an unchosen key, instead of submitting. */
export function holdAnswerForPastedKey(
  answers: readonly { other?: string }[],
  showStep: (step: number) => void
): boolean {
  const step = answers.findIndex(({ other }) => pendingPastedKeys(other ?? '').length > 0)
  if (step === -1) {
    return false
  }
  showStep(step)
  // The step's choices mount with it.
  setTimeout(() => holdSendForPastedKey(answers[step].other ?? ''))
  return true
}
