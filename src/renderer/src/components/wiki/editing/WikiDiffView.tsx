import { useEffect, useId, useRef } from 'react'
import { DiffEditor } from '@monaco-editor/react'
import '@/lib/editor/monaco/monaco-setup'
import { monacoTypographyOptions } from '@/lib/editor/appearance/editor-typography'
import { useEditorTypography } from '@/lib/editor/appearance/use-editor-typography'
import { useMonacoTheme } from '@/lib/editor/appearance/use-monaco-theme'

/** Read-only comparison: `original` on the left, `modified` on the right. */
export function WikiDiffView({
  original,
  modified
}: {
  original: string
  modified: string
}): React.JSX.Element {
  const theme = useMonacoTheme()
  const typography = useEditorTypography('diff')
  const id = useId()
  const models = useRef<{ dispose: () => void }[]>([])
  // Models are kept past the widget and freed afterwards: the widget throws if they go first.
  useEffect(
    () => () => {
      const kept = models.current
      window.setTimeout(() => kept.forEach((model) => model.dispose()))
    },
    []
  )
  return (
    <DiffEditor
      language="markdown"
      theme={theme}
      original={original}
      modified={modified}
      originalModelPath={`wiki-diff:${id}:original`}
      modifiedModelPath={`wiki-diff:${id}:modified`}
      keepCurrentOriginalModel
      keepCurrentModifiedModel
      onMount={(editor) => {
        const model = editor.getModel()
        models.current = model ? [model.original, model.modified] : []
      }}
      options={{
        ...monacoTypographyOptions(typography),
        readOnly: true,
        originalEditable: false,
        automaticLayout: true,
        renderSideBySide: true,
        useInlineViewWhenSpaceIsLimited: false,
        minimap: { enabled: false },
        wordWrap: 'on',
        scrollBeyondLastLine: false,
        unicodeHighlight: { ambiguousCharacters: false }
      }}
    />
  )
}
