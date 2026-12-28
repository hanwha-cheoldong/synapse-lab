import { useEffect, useState } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import type { WikiBacklinks } from '../../../../../shared/wiki/wiki-file-change'

/** "Documents that link here". `revision` changes whenever the document is read again. */
export function WikiLinkedDocuments({
  path,
  revision,
  onOpenDocument
}: {
  path: string
  revision: unknown
  onOpenDocument: (path: string) => void
}): React.JSX.Element {
  const t = useTranslate()
  const [result, setResult] = useState<{ path: string; backlinks: WikiBacklinks } | null>(null)
  useEffect(() => {
    let stale = false
    window.api.wiki
      .readBacklinks(path)
      .catch((error): WikiBacklinks => {
        console.error('[wiki] linking documents not read', error)
        return { ok: false }
      })
      .then((backlinks) => {
        if (!stale) {
          setResult({ path, backlinks })
        }
      })
    return () => {
      stale = true
    }
  }, [path, revision])
  const backlinks = result?.path === path ? result.backlinks : null
  return (
    <div className="space-y-1">
      <p className="text-muted-foreground">
        {t('wiki.file.linked.title', 'Documents that link here')}
      </p>
      {backlinks === null ? (
        <p role="status">{t('wiki.file.linked.loading', 'Looking…')}</p>
      ) : !backlinks.ok ? (
        <p>{t('wiki.file.linked.failed', 'Could not be checked.')}</p>
      ) : (
        <>
          {backlinks.documents.length === 0 ? (
            <p>{t('wiki.file.linked.none', 'None')}</p>
          ) : (
            <ul className="space-y-1">
              {backlinks.documents.map((entry) => (
                <li key={entry.path}>
                  <button
                    type="button"
                    className="rounded-sm text-left break-all underline underline-offset-2 outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    onClick={() => onOpenDocument(entry.path)}
                  >
                    {entry.path}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {backlinks.partial ? (
            <p className="text-muted-foreground">
              {t('wiki.file.partial', 'Some documents could not be checked.')}
            </p>
          ) : null}
        </>
      )}
    </div>
  )
}
