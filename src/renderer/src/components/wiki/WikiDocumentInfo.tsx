import { useTranslate } from '@/i18n/use-translate'
import {
  WIKI_INFO_FIELDS,
  type WikiDocumentView,
  type WikiInfoField
} from '../../../../shared/wiki/wiki-home'
import { WikiLinkedDocuments } from './file-actions/WikiLinkedDocuments'

export function WikiDocumentInfo({
  document,
  onOpenDocument
}: {
  document: Extract<WikiDocumentView, { ok: true }>
  onOpenDocument: (path: string) => void
}): React.JSX.Element {
  const t = useTranslate()
  const labels: Record<WikiInfoField, string> = {
    source: t('wiki.home.info.source', 'Source'),
    date: t('wiki.home.info.date', 'Date'),
    tags: t('wiki.home.info.tags', 'Tags'),
    type: t('wiki.home.info.type', 'Type'),
    author: t('wiki.home.info.author', 'Author')
  }
  const shown = WIKI_INFO_FIELDS.filter((key) => document.fields[key])
  return (
    <div className="space-y-3 text-xs">
      <h3 className="text-sm font-semibold">{t('wiki.home.info.title', 'Document info')}</h3>
      {shown.length > 0 ? (
        <dl className="space-y-2">
          {shown.map((key) => (
            <div key={key}>
              <dt className="text-muted-foreground">{labels[key]}</dt>
              <dd className="break-words">{document.fields[key]}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      <div>
        <p className="text-muted-foreground">{t('wiki.home.info.externalAi', 'External AI')}</p>
        <p>
          {document.includedForAi
            ? t('wiki.home.info.included', 'Included')
            : t('wiki.home.info.excluded', 'Not included')}
        </p>
      </div>
      <WikiLinkedDocuments
        path={document.path}
        revision={document}
        onOpenDocument={onOpenDocument}
      />
      {document.frontMatterUnreadable ? (
        <div className="space-y-1">
          <p role="status">
            {t('wiki.home.info.unreadableFrontMatter', 'The front matter cannot be read.')}
          </p>
          <pre className="scrollbar-sleek max-h-48 overflow-auto rounded-md border border-border p-2 font-mono text-2xs">
            {document.frontMatter}
          </pre>
        </div>
      ) : null}
    </div>
  )
}
