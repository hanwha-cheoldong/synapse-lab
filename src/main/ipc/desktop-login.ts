import { app, ipcMain } from 'electron'
import { DesktopLoginStore, setActiveDesktopLoginStore } from '../auth/desktop-login-store'
import { isFullTrustUIRenderer } from './ui'
import { sendToAllFullWindows } from '../window/app-window-routing'
import { closeWorkspaceSpaceWindow } from '../window/workspace-space-window'
import { closeDashboardPopout } from '../window/dashboard-popout-window'
import type { DesktopLoginResult, DesktopLoginSession } from '../../shared/auth/desktop-login-types'

export function registerDesktopLoginHandlers(
  store: DesktopLoginStore = new DesktopLoginStore(() => app.getPath('userData'))
): DesktopLoginStore {
  setActiveDesktopLoginStore(store)

  for (const channel of ['auth:getSession', 'auth:login', 'auth:logout']) {
    ipcMain.removeHandler?.(channel)
  }

  store.onChanged((session) => {
    sendToAllFullWindows('auth:changed', session)
  })

  ipcMain.handle('auth:getSession', (event): DesktopLoginSession => {
    if (!isFullTrustUIRenderer(event.sender)) {
      return { authenticated: false, username: null, displayName: null, loggedInAt: null }
    }
    return store.getSession()
  })

  ipcMain.handle(
    'auth:login',
    (event, username: unknown, password: unknown): DesktopLoginResult => {
      if (!isFullTrustUIRenderer(event.sender)) {
        return { ok: false, field: 'username', error: 'required' }
      }
      return store.login(
        typeof username === 'string' ? username : '',
        typeof password === 'string' ? password : ''
      )
    }
  )

  ipcMain.handle('auth:logout', (event): DesktopLoginSession => {
    if (!isFullTrustUIRenderer(event.sender)) {
      return store.getSession()
    }
    const next = store.logout()
    // Close auxiliary windows on sign-out so no workspace/dashboard surface outlives the session.
    closeWorkspaceSpaceWindow()
    closeDashboardPopout()
    return next
  })

  return store
}
