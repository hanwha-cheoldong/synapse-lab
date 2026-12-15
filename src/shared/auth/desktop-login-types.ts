export type DesktopLoginSession = {
  authenticated: boolean
  username: string | null
  displayName: string | null
  loggedInAt: number | null
}

export type DesktopLoginFieldError = 'required'

export type DesktopLoginResult =
  | { ok: true; session: DesktopLoginSession }
  | { ok: false; field: 'username' | 'password'; error: DesktopLoginFieldError }

export const UNAUTHENTICATED_DESKTOP_LOGIN_SESSION: DesktopLoginSession = {
  authenticated: false,
  username: null,
  displayName: null,
  loggedInAt: null
}
