// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type {
  DesktopLoginResult,
  DesktopLoginSession
} from '../../../../shared/auth/desktop-login-types'

vi.mock('@/i18n/use-translate', () => ({
  useTranslate: () => (_key: string, fallback?: string) => fallback ?? _key
}))

import { DesktopLoginGate } from './DesktopLoginGate'

describe('DesktopLoginGate', () => {
  const originalApi = window.api
  let currentSession: DesktopLoginSession
  let listeners: Set<(session: DesktopLoginSession) => void>

  beforeEach(() => {
    currentSession = {
      authenticated: false,
      username: null,
      displayName: null,
      loggedInAt: null
    }
    listeners = new Set()
    // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: test stub only supplies window.api.auth and window.api.ui fields read by DesktopLoginGate.
    window.api = {
      ...originalApi,
      ui: {
        ...originalApi?.ui,
        isMaximized: async () => false,
        onMaximizeChanged: () => () => {},
        minimize: () => {},
        maximize: () => {},
        requestClose: () => {}
      },
      auth: {
        getSession: async () => currentSession,
        login: async (username: string, password: string): Promise<DesktopLoginResult> => {
          const trimmedUser = username.trim()
          if (!trimmedUser) {
            return { ok: false, field: 'username', error: 'required' }
          }
          if (!password.trim()) {
            return { ok: false, field: 'password', error: 'required' }
          }
          currentSession = {
            authenticated: true,
            username: trimmedUser,
            displayName: trimmedUser,
            loggedInAt: 1_700_000_000_000
          }
          listeners.forEach((cb) => cb(currentSession))
          return { ok: true, session: currentSession }
        },
        logout: async () => {
          currentSession = {
            authenticated: false,
            username: null,
            displayName: null,
            loggedInAt: null
          }
          listeners.forEach((cb) => cb(currentSession))
          return currentSession
        },
        onChanged: (cb) => {
          listeners.add(cb)
          return () => listeners.delete(cb)
        }
      }
    } as typeof window.api
  })

  afterEach(() => {
    cleanup()
    window.api = originalApi
  })

  it('keeps children unmounted until valid credentials are submitted and blocks blank input', async () => {
    render(
      <DesktopLoginGate>
        <div data-testid="protected-app">App Ready</div>
      </DesktopLoginGate>
    )

    await screen.findByTestId('desktop-login-gate')
    expect(screen.queryByTestId('protected-app')).toBeNull()

    const usernameInput = screen.getByLabelText('ID')
    const passwordInput = screen.getByLabelText('Password')
    const submitButton = screen.getByTestId('desktop-login-submit')

    fireEvent.change(usernameInput, { target: { value: '   ' } })
    fireEvent.change(passwordInput, { target: { value: 'pass' } })
    fireEvent.click(submitButton)

    await screen.findByTestId('desktop-login-username-error')
    expect(screen.queryByTestId('protected-app')).toBeNull()

    fireEvent.change(usernameInput, { target: { value: '  kim  ' } })
    fireEvent.change(passwordInput, { target: { value: '   ' } })
    fireEvent.click(submitButton)

    await screen.findByTestId('desktop-login-password-error')
    expect(screen.queryByTestId('protected-app')).toBeNull()

    fireEvent.change(passwordInput, { target: { value: 'secret' } })
    fireEvent.click(submitButton)

    await waitFor(() => {
      expect(screen.getByTestId('protected-app')).toBeTruthy()
    })
    expect(screen.queryByTestId('desktop-login-gate')).toBeNull()
  })
})
