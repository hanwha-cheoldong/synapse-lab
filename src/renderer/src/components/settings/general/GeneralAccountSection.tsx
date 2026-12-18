import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/i18n/use-translate'
import { useAppStoreKey } from '@/store/use-app-store-keys'
import { isWebClientLocation } from '@/app-shell/platform/web-client-location'
import { SettingsRow } from '../form-controls/SettingsFormControls'
import { SearchableSetting } from '../section-layout/SearchableSetting'
import { SettingsGroup } from '../section-layout/SettingsGroup'
import { matchesSettingsSearch } from '../search/settings-search'
import { DesktopLogoutConfirmDialog } from '../../auth/DesktopLogoutConfirmDialog'
import type { DesktopLoginSession } from '../../../../../shared/auth/desktop-login-types'

export function GeneralAccountSection(): React.JSX.Element | null {
  const t = useTranslate()
  const query = useAppStoreKey('settingsSearchQuery')
  const authApi = typeof window !== 'undefined' ? window.api?.auth : undefined
  const [session, setSession] = useState<DesktopLoginSession | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)

  useEffect(() => {
    if (isWebClientLocation() || !authApi) {
      return
    }
    let cancelled = false
    void authApi
      .getSession()
      .then((initial) => {
        if (!cancelled) {
          setSession(initial)
        }
      })
      .catch(() => {})
    const unsubscribe = authApi.onChanged((next) => {
      if (!cancelled) {
        setSession(next)
      }
    })
    return () => {
      cancelled = true
      unsubscribe()
    }
  }, [authApi])

  if (isWebClientLocation() || !authApi || !session?.authenticated) {
    return null
  }

  const title = t('settings.general.account.title', 'Account')
  const signedInLabel = t('settings.general.account.signedInUser', 'Signed-in user')
  const logOutLabel = t('settings.general.account.logOut', 'Log out')
  const displayName = session.displayName ?? session.username ?? ''

  const searchEntry = {
    title: signedInLabel,
    description: displayName,
    keywords: [title, logOutLabel, displayName]
  }
  if (!matchesSettingsSearch(query, searchEntry)) {
    return null
  }

  const handleConfirmLogout = async (): Promise<void> => {
    if (loggingOut) {
      return
    }
    setLoggingOut(true)
    await authApi.logout().finally(() => setLoggingOut(false))
    setConfirmOpen(false)
  }

  return (
    <>
      <SettingsGroup title={title}>
        <SearchableSetting
          title={searchEntry.title}
          description={searchEntry.description}
          keywords={searchEntry.keywords}
        >
          <SettingsRow
            label={signedInLabel}
            description={displayName}
            control={
              <Button
                variant="outline"
                size="sm"
                data-testid="settings-logout-button"
                onClick={() => setConfirmOpen(true)}
              >
                {logOutLabel}
              </Button>
            }
          />
        </SearchableSetting>
      </SettingsGroup>
      <DesktopLogoutConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        onConfirm={() => void handleConfirmLogout()}
        loggingOut={loggingOut}
      />
    </>
  )
}
