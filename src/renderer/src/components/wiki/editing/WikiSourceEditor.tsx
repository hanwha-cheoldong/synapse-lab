import { useState } from 'react'
import Editor from '@monaco-editor/react'
import '@/lib/editor/monaco/monaco-setup'
import { monacoTypographyOptions } from '@/lib/editor/appearance/editor-typography'
import { useEditorTypography } from '@/lib/editor/appearance/use-editor-typography'
import { useMonacoTheme } from '@/lib/editor/appearance/use-monaco-theme'
import { splitByteOrderMark } from '../../../../../shared/text/byte-order-mark'
import { restoreLineEndings } from '../../../../../shared/wiki/wiki-editing'
import { setWikiContent } from './wiki-edit-session'

/** Uncontrolled: the owner remounts it, by key, when the content is replaced. */
export default function WikiSourceEditor({
  editorKey,
  base,
  content,
  label
}: {
  editorKey: string
  base: string
  content: string
  label: string
}): React.JSX.Element {
  const theme = useMonacoTheme()
  const typography = useEditorTypography()
  const [initial] = useState(() => splitByteOrderMark(content).text)
  return (
    <Editor
      language={/\.txt:\d+$/i.test(editorKey) ? 'plaintext' : 'markdown'}
      theme={theme}
      path={`wiki-edit:${editorKey}`}
      defaultValue={initial}
      onChange={(value) => {
        const original = splitByteOrderMark(base)
        setWikiContent(
          editorKey,
          `${original.bom}${restoreLineEndings(original.text, value ?? '')}`
        )
      }}
      options={{
        ...monacoTypographyOptions(typography),
        ariaLabel: label,
        automaticLayout: true,
        minimap: { enabled: false },
        wordWrap: 'on',
        scrollBeyondLastLine: false,
        unicodeHighlight: { ambiguousCharacters: false }
      }}
    />
  )
}
