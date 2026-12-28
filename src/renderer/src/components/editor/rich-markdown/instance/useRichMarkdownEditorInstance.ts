import { useMemo, useState } from 'react'
import { useEditor, type Editor } from '@tiptap/react'
import { useLatestHandler } from '@/lib/use-latest-handler'
import { encodeRawMarkdownHtmlForRichEditor } from '../raw-source/raw-markdown-html'
import { createRichMarkdownExtensions } from '../schema/rich-markdown-extensions'
import {
  createRichMarkdownEditorConfig,
  type EditorConfigParams
} from './rich-markdown-editor-config'
import { withImagesAsLinks } from '../images/rich-markdown-image-link-view'

export function useRichMarkdownEditorInstance(
  params: EditorConfigParams & { imagesAsLinks?: boolean }
): Editor | null {
  const readParams = useLatestHandler(() => params)
  // Encode initial markdown once; subsequent external content updates sync via editor.commands.setContent.
  const [initialContent] = useState(() =>
    encodeRawMarkdownHtmlForRichEditor(params.content, params.codec, {
      htmlSuperscriptLinks: true
    })
  )
  const extensions = useMemo(() => {
    const built = createRichMarkdownExtensions({
      codec: params.codec,
      includePlaceholder: true,
      hidesIndentation: true,
      htmlSuperscriptLinks: true,
      htmlSuperscriptLinkContext: params.htmlSuperscriptLinkContext
    })
    return params.imagesAsLinks ? withImagesAsLinks(built) : built
  }, [params.codec, params.htmlSuperscriptLinkContext, params.imagesAsLinks])
  const {
    codec,
    htmlSuperscriptLinkContext,
    filePath,
    worktreeId,
    worktreeRoot,
    externalSshTargetId,
    runtimeEnvironmentId,
    isMac,
    richMarkdownSpellcheckEnabled,
    runtimeTarget,
    fileId
  } = params
  const editorConfig = useMemo(
    () => ({
      extensions,
      ...createRichMarkdownEditorConfig(readParams, initialContent, {
        codec,
        htmlSuperscriptLinkContext,
        filePath,
        worktreeId,
        worktreeRoot,
        externalSshTargetId,
        runtimeEnvironmentId,
        isMac,
        richMarkdownSpellcheckEnabled,
        runtimeTarget,
        fileId
      })
    }),
    [
      codec,
      extensions,
      externalSshTargetId,
      fileId,
      filePath,
      htmlSuperscriptLinkContext,
      initialContent,
      isMac,
      readParams,
      richMarkdownSpellcheckEnabled,
      runtimeEnvironmentId,
      runtimeTarget,
      worktreeId,
      worktreeRoot
    ]
  )
  const editor = useEditor(
    editorConfig,
    // Empty dependencies update Tiptap options without recreating the editor, preserving selection/history instead of reparsing content.
    []
  )
  params.editorRef.current = editor ?? null
  return editor
}
