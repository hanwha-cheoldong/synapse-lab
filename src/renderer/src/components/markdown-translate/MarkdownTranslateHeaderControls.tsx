import type { OpenFile } from '@/store/slices/editor/types/open-file'
import { MarkdownTranslateControls } from './MarkdownTranslateControls'
import { useMarkdownTranslate } from './use-markdown-translate'

/** The editor header's translate button for Markdown edit and preview tabs. */
export function MarkdownTranslateHeaderControls({
  activeFile,
  readText
}: {
  activeFile: OpenFile
  readText: () => string | null
}): React.JSX.Element | null {
  const translate = useMarkdownTranslate(activeFile, readText)
  if (activeFile.mode !== 'edit' && activeFile.mode !== 'markdown-preview') {
    return null
  }
  return (
    <MarkdownTranslateControls
      run={translate.run}
      available={translate.available}
      effectiveAgent={translate.effectiveAgent}
      pickedAgent={
        translate.remembered === 'google'
          ? 'google'
          : translate.rememberedUsable
            ? translate.remembered
            : null
      }
      blockReason={translate.blockReason}
      onTranslate={() => void translate.translate()}
      onCancel={translate.cancel}
      onSelectAgent={translate.selectAgent}
    />
  )
}
