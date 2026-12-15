import type {
  DesktopLoginResult,
  DesktopLoginSession
} from '../../../shared/auth/desktop-login-types'

export type DesktopLoginApi = {
  getSession: () => Promise<DesktopLoginSession>
  login: (username: string, password: string) => Promise<DesktopLoginResult>
  logout: () => Promise<DesktopLoginSession>
  onChanged: (callback: (session: DesktopLoginSession) => void) => () => void
}
