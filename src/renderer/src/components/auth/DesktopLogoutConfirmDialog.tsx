import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { useTranslate } from '@/i18n/use-translate'

export function DesktopLogoutConfirmDialog({
  open,
  onOpenChange,
  onConfirm,
  loggingOut
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
  loggingOut: boolean
}): React.JSX.Element {
  const t = useTranslate()
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[420px]">
        <DialogHeader>
          <DialogTitle>{t('auth.logout.confirmTitle', 'Log out of Synapse Lab?')}</DialogTitle>
          <DialogDescription>
            {t(
              'auth.logout.confirmDescription',
              'You will return to the sign-in screen. Your local projects and workspaces will remain intact.'
            )}
          </DialogDescription>
        </DialogHeader>

        <DialogFooter>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onOpenChange(false)}
            disabled={loggingOut}
          >
            {t('auth.logout.confirmCancel', 'Cancel')}
          </Button>
          <Button
            size="sm"
            data-testid="desktop-logout-confirm-action"
            onClick={onConfirm}
            disabled={loggingOut}
          >
            {loggingOut ? <Loader2 className="size-4 animate-spin" /> : null}
            {t('auth.logout.confirmAction', 'Log out')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
