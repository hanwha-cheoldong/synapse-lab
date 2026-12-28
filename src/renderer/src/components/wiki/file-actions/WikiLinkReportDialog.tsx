import { useState } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { retryWikiLinkUpdate } from './wiki-file-action-run'
import { useWikiFileAction } from './wiki-file-action-store'
import { wikiLinkFailure } from './wiki-file-action-text'

export function WikiLinkReportDialog(): React.JSX.Element | null {
  const t = useTranslate()
  const report = useWikiFileAction((state) => state.report)
  const [busy, setBusy] = useState(false)
  if (!report) {
    return null
  }
  const dismiss = (): void => useWikiFileAction.setState({ report: null })
  return (
    <Dialog open onOpenChange={(open) => !open && dismiss()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('wiki.file.report.title', 'Some links were not updated')}</DialogTitle>
          <DialogDescription>
            {t(
              'wiki.file.report.summary',
              'Updated: {{fixed}}, documents not updated: {{failed}}',
              {
                fixed: report.fixed,
                failed: report.failed.length
              }
            )}
          </DialogDescription>
        </DialogHeader>
        <ul className="scrollbar-sleek max-h-48 space-y-2 overflow-y-auto text-sm">
          {report.failed.map((entry) => (
            <li key={entry.path}>
              <p className="break-all">{entry.path}</p>
              <p className="text-xs text-muted-foreground">{wikiLinkFailure(entry.reason)}</p>
            </li>
          ))}
        </ul>
        <DialogFooter>
          <Button variant="ghost" onClick={dismiss}>
            {t('wiki.edit.close', 'Close')}
          </Button>
          <Button
            disabled={busy}
            onClick={() => {
              setBusy(true)
              void retryWikiLinkUpdate(report.planId).finally(() => setBusy(false))
            }}
          >
            {t('wiki.file.report.retry', 'Try the rest again')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
