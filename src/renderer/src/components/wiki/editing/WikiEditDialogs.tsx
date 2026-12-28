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
import { WikiDiffView } from './WikiDiffView'
import { WikiNewDocumentDialog } from './WikiNewDocumentDialog'
import { openWikiEdit } from './wiki-edit-open'
import {
  answerWikiLeave,
  answerWikiPreview,
  endWikiEdit,
  overwriteWikiDiskVersion,
  takeWikiDiskVersion,
  useWikiEditSession
} from './wiki-edit-session'

/** The questions an edit can raise. Mounted by the app shell, so they outlive the wiki page. */
export default function WikiEditDialogs(): React.JSX.Element | null {
  const session = useWikiEditSession((state) => state.session)
  const preview = useWikiEditSession((state) => state.preview)
  const leave = useWikiEditSession((state) => state.leave)
  const conflictOpen = useWikiEditSession((state) => state.conflictOpen)
  if (!session) {
    return null
  }
  if (preview) {
    return <ChangeReviewDialog asking={preview.resolve !== null} />
  }
  if (conflictOpen && session.conflict) {
    return <ConflictDialog />
  }
  return leave ? <LeaveDialog /> : null
}

function ComparisonDialog({
  title,
  description,
  original,
  modified,
  onDismiss,
  children
}: {
  title: string
  description: string
  original: string
  modified: string
  onDismiss: () => void
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <Dialog open onOpenChange={(open) => !open && onDismiss()}>
      <DialogContent
        size="flush"
        className="flex h-[80vh] w-[90vw] max-w-5xl flex-col overflow-hidden sm:max-w-5xl"
      >
        <div className="border-b border-border px-4 py-3">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
        </div>
        <div className="min-h-0 flex-1">
          <WikiDiffView original={original} modified={modified} />
        </div>
        <DialogFooter variant="bar">{children}</DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function ChangeReviewDialog({ asking }: { asking: boolean }): React.JSX.Element | null {
  const t = useTranslate()
  const session = useWikiEditSession((state) => state.session)
  if (!session) {
    return null
  }
  const cancel = (): void => void answerWikiPreview('cancel')
  return (
    <ComparisonDialog
      title={t('wiki.edit.changes.title', 'Changes to be saved')}
      description={t(
        'wiki.edit.changes.description',
        'The saved file is on the left, what saving would write is on the right.'
      )}
      original={session.base}
      modified={session.content}
      onDismiss={cancel}
    >
      <Button variant="ghost" onClick={cancel}>
        {asking ? t('wiki.edit.cancel', 'Cancel') : t('wiki.edit.close', 'Close')}
      </Button>
      {asking ? (
        <>
          <Button variant="outline" onClick={() => void answerWikiPreview('source')}>
            {t('wiki.edit.changes.toSource', 'Go to source editing')}
          </Button>
          <Button onClick={() => void answerWikiPreview('save')}>
            {t('wiki.edit.changes.save', 'Save as shown')}
          </Button>
        </>
      ) : null}
    </ComparisonDialog>
  )
}

function ConflictDialog(): React.JSX.Element | null {
  const t = useTranslate()
  const session = useWikiEditSession((state) => state.session)
  const [savingAs, setSavingAs] = useState(false)
  if (!session?.conflict) {
    return null
  }
  const { disk } = session.conflict
  const later = (): void => {
    useWikiEditSession.setState({ conflictOpen: false })
    // A leave cannot finish while the conflict stands.
    void answerWikiLeave('cancel')
  }
  if (savingAs) {
    return (
      <WikiNewDocumentDialog
        title={t('wiki.edit.conflict.saveAs', 'Save under another name')}
        content={session.content}
        onClose={() => setSavingAs(false)}
        onCreated={async (path) => {
          await window.api.wiki.clearDraft({ rootKey: session.rootKey, path: session.path })
          useWikiEditSession.setState({ conflictOpen: false })
          void answerWikiLeave('cancel')
          endWikiEdit()
          await openWikiEdit(path)
        }}
      />
    )
  }
  return (
    <ComparisonDialog
      title={
        disk === null
          ? t('wiki.edit.conflict.deletedTitle', 'The file was deleted')
          : t('wiki.edit.conflict.title', 'The file changed outside the wiki')
      }
      description={
        disk === null
          ? t(
              'wiki.edit.conflict.deletedDescription',
              'Your edit is on the right. Nothing has been written.'
            )
          : t(
              'wiki.edit.conflict.description',
              'The file on disk is on the left, your edit is on the right. Nothing has been written.'
            )
      }
      original={disk ?? ''}
      modified={session.content}
      onDismiss={later}
    >
      <Button variant="ghost" onClick={later}>
        {t('wiki.edit.conflict.later', 'Later')}
      </Button>
      <Button variant="outline" onClick={() => setSavingAs(true)}>
        {t('wiki.edit.conflict.saveAs', 'Save under another name')}
      </Button>
      {disk === null ? (
        <Button
          variant="outline"
          onClick={() => {
            void window.api.wiki.clearDraft({ rootKey: session.rootKey, path: session.path })
            void answerWikiLeave('discard')
            endWikiEdit()
          }}
        >
          {t('wiki.edit.discard', 'Discard edit')}
        </Button>
      ) : (
        <Button variant="outline" onClick={takeWikiDiskVersion}>
          {t('wiki.edit.conflict.useDisk', 'Use the file on disk')}
        </Button>
      )}
      <Button onClick={() => void overwriteWikiDiskVersion()}>
        {disk === null
          ? t('wiki.edit.conflict.recreate', 'Save as a new file')
          : t('wiki.edit.conflict.overwrite', 'Overwrite with my edit')}
      </Button>
    </ComparisonDialog>
  )
}

function LeaveDialog(): React.JSX.Element {
  const t = useTranslate()
  const path = useWikiEditSession((state) => state.session?.path ?? '')
  const cancel = (): void => void answerWikiLeave('cancel')
  return (
    <Dialog open onOpenChange={(open) => !open && cancel()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('wiki.edit.leave.title', 'Save your changes?')}</DialogTitle>
          <DialogDescription className="break-all">
            {t('wiki.edit.leave.description', '{{path}} has changes that are not saved.', { path })}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="ghost" onClick={cancel}>
            {t('wiki.edit.leave.stay', 'Keep editing')}
          </Button>
          <Button variant="outline" onClick={() => void answerWikiLeave('discard')}>
            {t('wiki.edit.leave.discard', "Don't save")}
          </Button>
          <Button autoFocus onClick={() => void answerWikiLeave('save')}>
            {t('wiki.edit.save', 'Save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
