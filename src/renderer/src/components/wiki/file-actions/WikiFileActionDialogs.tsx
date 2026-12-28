import { useEffect, useState } from 'react'
import { toast } from 'sonner'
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
import type {
  WikiFileChangePlan,
  WikiFileChangeRequest
} from '../../../../../shared/wiki/wiki-file-change'
import {
  flushWikiEditor,
  isWikiSessionDirty,
  requestWikiSave,
  useWikiEditSession
} from '../editing/wiki-edit-session'
import { applyWikiFileChange, closeWikiEditOf } from './wiki-file-action-run'
import { WikiDestinationStep } from './WikiDestinationStep'
import { WikiFileConfirmStep } from './WikiFileConfirmStep'
import { WikiLinkReportDialog } from './WikiLinkReportDialog'
import {
  closeWikiFileAction,
  useWikiFileAction,
  type WikiFileAction
} from './wiki-file-action-store'
import { wikiFileChangeFailure } from './wiki-file-action-text'

type ReadyPlan = Extract<WikiFileChangePlan, { ok: true }>

const close = closeWikiFileAction

export function WikiFileActionDialogs({
  onChanged
}: {
  onChanged: (from: string, to: string | null) => void
}): React.JSX.Element | null {
  const request = useWikiFileAction((state) => state.request)
  const report = useWikiFileAction((state) => state.report)
  if (request) {
    return (
      <ActionDialog
        key={`${request.action}:${request.path}`}
        action={request.action}
        path={request.path}
        onChanged={onChanged}
      />
    )
  }
  return report ? <WikiLinkReportDialog /> : null
}

function ActionDialog({
  action,
  path,
  onChanged
}: {
  action: WikiFileAction
  path: string
  onChanged: (from: string, to: string | null) => void
}): React.JSX.Element | null {
  const t = useTranslate()
  const [plan, setPlan] = useState<ReadyPlan | null>(null)
  // Hidden while the editor saves, which may ask its own question.
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const dirty = useWikiEditSession(
    (state) => state.session?.path === path && isWikiSessionDirty(state.session)
  )

  const save = async (): Promise<boolean> => {
    setSaving(true)
    const saved = await requestWikiSave()
    if (saved) {
      await closeWikiEditOf(path)
      setSaving(false)
    } else {
      close()
    }
    return saved
  }

  const makePlan = async (change: WikiFileChangeRequest): Promise<void> => {
    setBusy(true)
    try {
      const next = await window.api.wiki.planFileChange(change)
      if (next.ok) {
        setPlan(next)
      } else {
        setError(wikiFileChangeFailure(next.reason))
      }
    } catch (failure) {
      console.error('[wiki] file change plan failed', failure)
      setError(wikiFileChangeFailure('failed'))
    }
    setBusy(false)
  }

  const run = async (updateLinks: boolean, draft?: 'save' | 'discard'): Promise<void> => {
    if (!plan) {
      return
    }
    setBusy(true)
    // An open edit is saved here; a draft without an editor is saved by the main process.
    if (draft === 'save' && flushWikiEditor()?.path === path && !(await save())) {
      return
    }
    try {
      const next = await applyWikiFileChange(path, { planId: plan.planId, updateLinks, draft })
      if (next !== undefined) {
        onChanged(path, next)
      }
    } catch (failure) {
      console.error('[wiki] file change failed', failure)
      toast.error(wikiFileChangeFailure('failed'))
    }
    close()
  }

  // The dialog is keyed by action and path, so this runs once per request.
  const [planAtOpen] = useState(() => () => {
    if (action === 'delete') {
      void makePlan({ action, path })
    }
  })
  useEffect(() => planAtOpen(), [planAtOpen])

  if (saving) {
    return null
  }
  const titles: Record<WikiFileAction, string> = {
    rename: t('wiki.file.renameTitle', 'Rename document'),
    move: t('wiki.file.moveTitle', 'Move document'),
    delete: t('wiki.file.deleteTitle', 'Move to the Trash?')
  }
  return (
    <Dialog open onOpenChange={(open) => !open && !busy && close()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{titles[action]}</DialogTitle>
          <DialogDescription className="break-all">
            {plan?.to ? `${plan.from} → ${plan.to}` : path}
          </DialogDescription>
        </DialogHeader>
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
        {plan ? (
          <WikiFileConfirmStep
            action={action}
            plan={plan}
            busy={busy}
            unsaved={dirty || plan.hasDraft}
            run={(updateLinks, draft) => void run(updateLinks, draft)}
          />
        ) : action === 'delete' ? (
          <DialogFooter>
            <Button variant="ghost" onClick={close}>
              {t('wiki.edit.cancel', 'Cancel')}
            </Button>
          </DialogFooter>
        ) : (
          <WikiDestinationStep
            action={action}
            path={path}
            dirty={dirty}
            busy={busy}
            onEdit={() => setError(null)}
            onSubmit={async (change) => {
              if (!dirty || (await save())) {
                await makePlan(change)
              }
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
