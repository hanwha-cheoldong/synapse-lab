import { ipcRenderer } from 'electron'
import type {
  DesktopLoginResult,
  DesktopLoginSession
} from '../../../shared/auth/desktop-login-types'
import type { PreloadApi } from '../../api-types'

export const desktopLoginApi = {
  getSession: (): Promise<DesktopLoginSession> => ipcRenderer.invoke('auth:getSession'),
  login: (username: string, password: string): Promise<DesktopLoginResult> =>
    ipcRenderer.invoke('auth:login', username, password),
  logout: (): Promise<DesktopLoginSession> => ipcRenderer.invoke('auth:logout'),
  onChanged: (callback: (session: DesktopLoginSession) => void): (() => void) => {
    const handler = (_event: Electron.IpcRendererEvent, session: DesktopLoginSession): void =>
      callback(session)
    ipcRenderer.on('auth:changed', handler)
    return () => {
      ipcRenderer.removeListener('auth:changed', handler)
    }
  }
} satisfies PreloadApi['auth']
