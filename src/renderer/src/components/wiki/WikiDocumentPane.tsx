import { useMemo, useRef, useState } from 'react'
import { Info } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import type { WikiDocumentView } from '../../../../shared/wiki/wiki-home'
import { useIsNarrowerThan } from '../rail-page/use-is-narrower-than'
import { Badge } from '../ui/badge'
import { Button } from '../ui/button'
import { WikiDocumentBody } from './WikiDocumentBody'
import { WikiDocumentInfo } from './WikiDocumentInfo'
import { WikiFileActionsMenu } from './file-actions/WikiFileActionsMenu'
import { openWikiEdit } from './editing/wiki-edit-open'
import { wikiRichBlockedReason } from './editing/wiki-rich-availability'

/** Below this the info column folds away behind a button. */
const INFO_COLUMN_MIN_WIDTH_PX = 640

export function WikiDocumentPane({
  selectedPath,
  document,
  documentPaths,
  listIsPartial,
  onOpenDocument
}: {
  selectedPath: string | null
  document: WikiDocumentView | null
  documentPaths: ReadonlySet<string>
  listIsPartial: boolean
  onOpenDocument: (path: string) => void
}): React.JSX.Element {
  const t = useTranslate()
  const ref = useRef<HTMLDivElement>(null)
  const narrow = useIsNarrowerThan(ref, INFO_COLUMN_MIN_WIDTH_PX)
  const [infoOpen, setInfoOpen] = useState(false)
  const shown = document?.ok ? document : null
  const blocked = useMemo(
    () =>
      shown?.notUtf8
        ? t('wiki.edit.blocked.encoding', 'This file is not UTF-8, so it cannot be edited here.')
        : shown
          ? wikiRichBlockedReason(shown.frontMatter + shown.body, shown.format)
          : null,
    [shown, t]
  )
  return (
    <div ref={ref} className="flex min-h-0 min-w-0 flex-1">
      <section
        className="flex min-w-0 flex-1 flex-col"
        aria-label={t('wiki.home.document.label', 'Document preview')}
      >
        {selectedPath === null ? (
          <p className="m-auto p-6 text-sm text-muted-foreground">
            {t('wiki.home.document.pick', 'Choose a document to read it.')}
          </p>
        ) : (
          <>
            <div className="flex shrink-0 items-center gap-2 border-b border-border px-4 py-2">
              <h2 className="min-w-0 flex-1 truncate text-sm font-semibold" title={selectedPath}>
                {selectedPath.slice(selectedPath.lastIndexOf('/') + 1)}
              </h2>
              {shown?.includedForAi ? (
                <Badge variant="outline">
                  {t('wiki.home.document.sharedBadge', 'External AI included')}
                </Badge>
              ) : null}
              {shown ? (
                <>
                  <Button
                    variant="outline"
                    size="xs"
                    disabled={shown.notUtf8}
                    onClick={() => void openWikiEdit(shown.path, 'source')}
                  >
                    {t('wiki.edit.sourceEdit', 'Edit source')}
                  </Button>
                  <Button
                    variant="outline"
                    size="xs"
                    disabled={blocked !== null}
                    onClick={() => void openWikiEdit(shown.path, 'rich')}
                  >
                    {t('wiki.edit.richEdit', 'Edit rich text')}
                  </Button>
                </>
              ) : null}
              {narrow && shown ? (
                <Button
                  variant="ghost"
                  size="icon-xs"
                  aria-pressed={infoOpen}
                  aria-label={t('wiki.home.info.title', 'Document info')}
                  onClick={() => setInfoOpen((open) => !open)}
                >
                  <Info />
                </Button>
              ) : null}
              {shown || (document && !document.ok && document.reason !== 'not-found') ? (
                <WikiFileActionsMenu path={selectedPath} />
              ) : null}
            </div>
            {blocked ? (
              <p className="shrink-0 border-b border-border px-4 py-1.5 text-xs text-muted-foreground">
                {blocked}
              </p>
            ) : null}
            <div
              tabIndex={0}
              className="scrollbar-sleek min-h-0 flex-1 overflow-y-auto px-4 py-3 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
            >
              {narrow && infoOpen && shown ? (
                <div className="mb-4 border-b border-border pb-3">
                  <WikiDocumentInfo document={shown} onOpenDocument={onOpenDocument} />
                </div>
              ) : null}
              {shown ? (
                <WikiDocumentBody
                  key={shown.path}
                  path={shown.path}
                  format={shown.format}
                  body={shown.body}
                  documentPaths={documentPaths}
                  listIsPartial={listIsPartial}
                  onOpenDocument={onOpenDocument}
                />
              ) : document && !document.ok ? (
                <p role="alert" className="text-sm text-destructive">
                  {document.reason === 'too-large'
                    ? t(
                        'wiki.home.document.tooLarge',
                        'This document is over 2 MB, so it is not shown here.'
                      )
                    : document.reason === 'not-found'
                      ? t('wiki.home.document.notFound', 'This document can no longer be found.')
                      : t('wiki.home.document.unreadable', 'This document cannot be read.')}
                </p>
              ) : null}
            </div>
          </>
        )}
      </section>
      {!narrow && shown ? (
        <aside className="scrollbar-sleek w-56 shrink-0 overflow-y-auto border-l border-border p-3">
          <WikiDocumentInfo document={shown} onOpenDocument={onOpenDocument} />
        </aside>
      ) : null}
    </div>
  )
}
