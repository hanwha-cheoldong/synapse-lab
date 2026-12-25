import { Extension } from '@tiptap/core'
import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import { Plugin } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import { pastedKeyTokenPattern } from './pasted-key-tokens'

function decorate(doc: ProseMirrorNode): DecorationSet {
  const decorations: Decoration[] = []
  doc.descendants((node, pos) => {
    if (node.text?.includes('⟦')) {
      for (const match of node.text.matchAll(pastedKeyTokenPattern())) {
        const from = pos + match.index
        decorations.push(
          Decoration.inline(from, from + match[0].length, {
            class: 'rounded-md border border-border bg-accent px-1 text-accent-foreground'
          })
        )
      }
    }
    return !node.isInline
  })
  return DecorationSet.create(doc, decorations)
}

/** Draws a pending pasted-key token as a chip; the text is untouched. */
export const NativeChatPastedKeyDecorations = Extension.create({
  name: 'nativeChatPastedKeyDecorations',
  addProseMirrorPlugins() {
    return [
      new Plugin<DecorationSet>({
        state: {
          init: (_, state) => decorate(state.doc),
          apply: (tr, previous) => (tr.docChanged ? decorate(tr.doc) : previous)
        },
        props: {
          decorations(state) {
            return this.getState(state)
          }
        }
      })
    ]
  }
})
