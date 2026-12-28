import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import { DialogFooter } from '@/components/ui/dialog'
import type { WikiFileChangePlan } from '../../../../../shared/wiki/wiki-file-change'
import { closeWikiFileAction, type WikiFileAction } from './wiki-file-action-store'

export function WikiFileConfirmStep({
  action,
  plan,
  busy,
  unsaved,
  run
}: {
  action: WikiFileAction
  plan: Extract<WikiFileChangePlan, { ok: true }>
  busy: boolean
  unsaved: boolean
  run: (updateLinks: boolean, draft?: 'save' | 'discard') => void
}): React.JSX.Element {
  const t = useTranslate()
  const trashing = action === 'delete'
  const hasLinks = plan.linkCount + plan.ownLinkCount > 0
  return (
    <>
      <ul className="space-y-1 text-sm">
        <li>
          {trashing
            ? t('wiki.file.linkingDocuments', 'Documents that link to this one: {{documents}}', {
                documents: plan.documentCount
              })
            : t(
                'wiki.file.linkingLinks',
                'Links to this document: {{links}} (in {{documents}} documents)',
                { links: plan.linkCount, documents: plan.documentCount }
              )}
        </li>
        {plan.ownLinkCount > 0 ? (
          <li>
            {t(
              'wiki.file.ownLinks',
              'Relative links inside this document that would change: {{links}}',
              { links: plan.ownLinkCount }
            )}
          </li>
        ) : null}
        {plan.includedForAi !== plan.includedForAiAfter ? (
          <li className="font-medium">
            {trashing
              ? t(
                  'wiki.file.ai.removed',
                  'This document is removed from what external AI may receive.'
                )
              : plan.includedForAiAfter
                ? t('wiki.file.ai.added', 'After this, external AI may receive this document.')
                : t(
                    'wiki.file.ai.lost',
                    'After this, external AI no longer receives this document.'
                  )}
          </li>
        ) : null}
        {plan.partial ? (
          <li className="text-muted-foreground">
            {t('wiki.file.partial', 'Some documents could not be checked.')}
          </li>
        ) : null}
        {trashing && unsaved ? (
          <li className="text-destructive">
            {t(
              'wiki.file.discardWarning',
              'There are unsaved changes. If you discard them, they cannot be recovered.'
            )}
          </li>
        ) : null}
      </ul>
      <DialogFooter>
        <Button variant="ghost" disabled={busy} onClick={closeWikiFileAction}>
          {t('wiki.edit.cancel', 'Cancel')}
        </Button>
        {trashing && unsaved ? (
          <>
            <Button variant="destructive" disabled={busy} onClick={() => run(false, 'discard')}>
              {t('wiki.file.discardAndTrash', 'Discard changes and trash')}
            </Button>
            <Button disabled={busy} onClick={() => run(false, 'save')}>
              {t('wiki.file.saveAndTrash', 'Save, then trash')}
            </Button>
          </>
        ) : trashing ? (
          <Button variant="destructive" disabled={busy} onClick={() => run(false)}>
            {t('wiki.file.delete', 'Move to Trash')}
          </Button>
        ) : hasLinks ? (
          <>
            <Button variant="outline" disabled={busy} onClick={() => run(false)}>
              {t('wiki.file.keepLinks', 'Leave links as they are')}
            </Button>
            <Button disabled={busy} onClick={() => run(true)}>
              {t('wiki.file.updateLinks', 'Also update links')}
            </Button>
          </>
        ) : (
          <Button disabled={busy} onClick={() => run(false)}>
            {action === 'rename' ? t('wiki.file.rename', 'Rename') : t('wiki.file.move', 'Move')}
          </Button>
        )}
      </DialogFooter>
    </>
  )
}
