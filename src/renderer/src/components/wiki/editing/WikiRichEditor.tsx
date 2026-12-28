import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { useTranslate } from '@/i18n/use-translate'
import { openAppHttpLink } from '@/lib/browser/navigation/app-http-link-open'
import { Button } from '@/components/ui/button'
import { extractFrontMatter } from '../../../../../shared/markdown/markdown-front-matter'
import { toLf } from '../../../../../shared/editor/saving/editor-line-endings'
import { resolveWikiLinkTarget } from '../../../../../shared/wiki/wiki-link-target'
import { wikiSearchCopy } from '../../../../../shared/wiki/wiki-path-rules'
import { RichMarkdownEditor } from '../../editor/editor-lazy-views'
import { RichMarkdownErrorBoundary } from '../../editor/rich-markdown/instance/RichMarkdownErrorBoundary'
import type { RichMarkdownEditorHost } from '../../editor/rich-markdown/instance/rich-markdown-editor-host'
import {
  byteOrderMarkRichEditing,
  frontMatterRichEditing,
  markdownFrontMatterInner
} from '../../editor/markdown/source-scanning/markdown-frontmatter'
import { getRichMarkdownRoundTripOutput } from '../../editor/markdown/render-mode/markdown-round-trip'
import {
  requestWikiSave,
  setWikiContent,
  setWikiMode,
  wikiEditorFileId,
  wikiEditorKey,
  type WikiEditSession
} from './wiki-edit-session'

/** Front matter and a byte order mark stay outside the rich editor and are put back. */
function splitForRichEditing(content: string): { body: string; join: (body: string) => string } {
  const frontMatter = extractFrontMatter(content)
  const split = frontMatter
    ? frontMatterRichEditing(frontMatter)
    : byteOrderMarkRichEditing(content)
  return split ?? { body: content, join: (body) => body }
}

export default function WikiRichEditor({
  session,
  documentPaths,
  onOpenDocument
}: {
  session: WikiEditSession
  documentPaths: ReadonlySet<string>
  onOpenDocument: (path: string) => void
}): React.JSX.Element {
  const t = useTranslate()
  const editorKey = wikiEditorKey(session)
  const { path } = session
  const [original] = useState(() => splitForRichEditing(session.base))
  const body = splitForRichEditing(session.content).body
  const frontMatter = extractFrontMatter(session.base)
  const [reformats] = useState(() => {
    const canonical = getRichMarkdownRoundTripOutput(original.body)
    return canonical !== null && canonical.trimEnd() !== toLf(original.body).trimEnd()
  })

  const host = useMemo<RichMarkdownEditorHost>(
    () => ({
      activateLink: (href) => {
        const target = resolveWikiLinkTarget(path, href)
        if (target === 'external') {
          openAppHttpLink(href, { localSource: true })
          return
        }
        if (target === 'anchor') {
          return
        }
        const linked = target.path && wikiSearchCopy(target.path)
        if (linked && documentPaths.has(linked)) {
          onOpenDocument(linked)
        } else {
          toast.error(
            t('wiki.home.document.brokenLink', 'This link does not lead to a wiki document.')
          )
        }
      },
      pickImage: () => {
        toast.error(t('wiki.edit.noImages', 'Images cannot be added in the wiki editor.'))
      }
    }),
    [path, documentPaths, onOpenDocument, t]
  )

  const blockFiles = (event: React.SyntheticEvent, files: FileList | undefined): void => {
    if (files && files.length > 0) {
      event.preventDefault()
      event.stopPropagation()
      host.pickImage()
    }
  }
  // A shift-click would hand the link to the operating system with a wiki-relative path.
  const blockShiftLink = (event: React.MouseEvent): void => {
    if (event.shiftKey && event.target instanceof Element && event.target.closest('a')) {
      event.preventDefault()
      event.stopPropagation()
    }
  }

  return (
    <div
      className="flex min-h-0 flex-1 flex-col"
      onPasteCapture={(event) => blockFiles(event, event.clipboardData.files)}
      onDropCapture={(event) => blockFiles(event, event.dataTransfer.files)}
      onMouseDownCapture={blockShiftLink}
      onMouseUpCapture={blockShiftLink}
      onClickCapture={blockShiftLink}
    >
      {reformats ? (
        <div
          role="status"
          className="flex shrink-0 items-center gap-3 border-b border-border bg-muted px-4 py-2 text-xs"
        >
          <span className="min-w-0 flex-1">
            {t(
              'wiki.edit.reformats',
              'Saving from rich editing may change some of the formatting in this document.'
            )}
          </span>
          <Button variant="outline" size="xs" onClick={() => setWikiMode('source')}>
            {t('wiki.edit.useSource', 'Edit source')}
          </Button>
        </div>
      ) : null}
      <div className="min-h-0 flex-1">
        <RichMarkdownErrorBoundary key={editorKey} fileId={wikiEditorFileId(session)}>
          <RichMarkdownEditor
            fileId={wikiEditorFileId(session)}
            viewStateId="wiki"
            content={body}
            filePath={path}
            worktreeId="wiki-editor"
            runtimeEnvironmentId={null}
            scrollCacheKey={`wiki-edit:${path}`}
            host={host}
            onContentChange={(next) => setWikiContent(editorKey, original.join(next), true)}
            onDirtyStateHint={() => {}}
            onSave={(next) => {
              setWikiContent(editorKey, original.join(next), true)
              void requestWikiSave()
            }}
            onOpenDocLink={(target) => host.activateLink(`${target}.md`, NO_LINK_CONTEXT)}
            headerSlot={
              frontMatter ? (
                <pre className="scrollbar-sleek max-h-24 shrink-0 overflow-auto border-b border-border bg-muted px-4 py-2 font-mono text-xs whitespace-pre-wrap text-muted-foreground">
                  {markdownFrontMatterInner(frontMatter)}
                </pre>
              ) : null
            }
          />
        </RichMarkdownErrorBoundary>
      </div>
    </div>
  )
}

const NO_LINK_CONTEXT = { sourceFilePath: '', worktreeId: '', worktreeRoot: null }
