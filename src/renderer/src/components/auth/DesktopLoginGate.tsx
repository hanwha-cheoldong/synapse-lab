import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { WindowControls } from '@/app-shell/chrome/WindowControls'
import {
  MAC_TRAFFIC_LIGHTS_WIDTH,
  WINDOW_CONTROLS_HEIGHT,
  WINDOW_CONTROLS_WIDTH,
  hasCustomTitleBar
} from '@/app-shell/chrome/app-window-chrome'
import { applyDocumentTheme } from '@/app-shell/appearance/document-theme'
import { isWebClientLocation } from '@/app-shell/platform/web-client-location'
import { useTranslate } from '@/i18n/use-translate'
import { usePreAuthUiLanguage } from '@/i18n/pre-auth-ui-language'
import { useLanguageReadiness } from '@/i18n/language-readiness'
import type { DesktopLoginSession } from '../../../../shared/auth/desktop-login-types'

type FieldError = 'username' | 'password' | null

function syncGateChromeCssVars(): void {
  const root = document.documentElement.style
  root.setProperty('--window-controls-width', WINDOW_CONTROLS_WIDTH)
  root.setProperty('--window-controls-height', WINDOW_CONTROLS_HEIGHT)
  root.setProperty('--mac-traffic-lights-width', MAC_TRAFFIC_LIGHTS_WIDTH)
}

export function DesktopLoginGate({ children }: { children: React.ReactNode }): React.JSX.Element {
  const t = useTranslate()
  const authApi = typeof window !== 'undefined' ? window.api?.auth : undefined
  const bypassGate = isWebClientLocation() || !authApi

  const [session, setSession] = useState<DesktopLoginSession | null>(null)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [errorField, setErrorField] = useState<FieldError>(null)
  const [submitting, setSubmitting] = useState(false)
  const [savedLanguage, setSavedLanguage] = useState<'pending' | 'none' | 'set'>('pending')
  const languageReady = useLanguageReadiness((state) => state.ready)

  const usernameInputRef = useRef<HTMLInputElement | null>(null)
  const passwordInputRef = useRef<HTMLInputElement | null>(null)
  const usernameId = useId()
  const passwordId = useId()
  const usernameErrorId = useId()
  const passwordErrorId = useId()

  useLayoutEffect(() => {
    if (!bypassGate && session?.authenticated !== true) {
      syncGateChromeCssVars()
    }
  }, [bypassGate, session?.authenticated])

  useEffect(() => {
    if (bypassGate || !authApi) {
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
      .catch(() => {
        if (!cancelled) {
          setSession({ authenticated: false, username: null, displayName: null, loggedInAt: null })
        }
      })
    const unsubscribe = authApi.onChanged((next) => {
      if (!cancelled) {
        setSession(next)
        if (!next.authenticated) {
          setPassword('')
          setErrorField(null)
        }
      }
    })
    return () => {
      cancelled = true
      unsubscribe()
    }
  }, [authApi, bypassGate])

  useEffect(() => {
    if (bypassGate || session?.authenticated === true) {
      return
    }
    const settingsApi = window.api?.settings
    if (!settingsApi) {
      setSavedLanguage('none')
      return
    }
    let cancelled = false
    void settingsApi
      .get()
      .then((settings) => {
        if (cancelled) {
          return
        }
        if (settings?.theme) {
          applyDocumentTheme(settings.theme, { disableTransitions: false })
        }
        // Why: the app store hydrates only after login, so feed the saved language to I18nProvider directly.
        if (settings?.uiLanguage) {
          usePreAuthUiLanguage.setState({ uiLanguage: settings.uiLanguage })
        }
        setSavedLanguage(settings?.uiLanguage ? 'set' : 'none')
      })
      .catch(() => setSavedLanguage('none'))
    const offChanged = settingsApi.onChanged?.((updates) => {
      if (cancelled) {
        return
      }
      if (updates.theme) {
        applyDocumentTheme(updates.theme, { disableTransitions: false })
      }
      if (updates.uiLanguage) {
        usePreAuthUiLanguage.setState({ uiLanguage: updates.uiLanguage })
      }
    })
    return () => {
      cancelled = true
      offChanged?.()
    }
  }, [bypassGate, session?.authenticated])

  useEffect(() => {
    if (!bypassGate && session?.authenticated === false) {
      usernameInputRef.current?.focus()
    }
  }, [bypassGate, session?.authenticated])

  if (bypassGate) {
    return <>{children}</>
  }

  // Signed-in sessions skip the language wait: its settings read is cancelled once auth resolves.
  if (session?.authenticated) {
    return <>{children}</>
  }

  // Hold the blank shell until the saved language is applied so the form never flashes in English.
  if (
    session === null ||
    savedLanguage === 'pending' ||
    (savedLanguage === 'set' && !languageReady)
  ) {
    return (
      <div
        aria-busy="true"
        data-testid="desktop-login-gate-loading"
        className="fixed inset-0 z-[120] flex flex-col bg-background text-foreground"
      >
        <div className="h-[var(--app-header-height,36px)] w-full shrink-0 [-webkit-app-region:drag]" />
        {hasCustomTitleBar && <WindowControls closeOnly={false} />}
      </div>
    )
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault()
    if (submitting || !authApi) {
      return
    }
    if (!username.trim()) {
      setErrorField('username')
      usernameInputRef.current?.focus()
      return
    }
    if (!password.trim()) {
      setErrorField('password')
      passwordInputRef.current?.focus()
      return
    }
    setSubmitting(true)
    setErrorField(null)
    const result = await authApi.login(username, password).finally(() => setSubmitting(false))
    if (result.ok) {
      setSession(result.session)
      setPassword('')
    } else {
      setErrorField(result.field)
      if (result.field === 'username') {
        usernameInputRef.current?.focus()
      } else {
        passwordInputRef.current?.focus()
      }
    }
  }

  return (
    <div
      data-testid="desktop-login-gate"
      className="fixed inset-0 z-[120] flex flex-col bg-background text-foreground select-none"
    >
      {/* Keep the top titlebar draggable and clear of macOS traffic lights / window controls. */}
      <div className="h-[var(--app-header-height,36px)] w-full shrink-0 [-webkit-app-region:drag]" />

      <main className="flex flex-1 items-center justify-center p-6">
        <div className="w-full max-w-sm rounded-xl border border-border bg-card p-6 text-card-foreground shadow-xs">
          <div className="mb-6 space-y-1.5 text-center">
            <h1 className="text-lg font-semibold tracking-tight text-foreground">
              {t('auth.login.title', 'Sign in to Synapse Lab')}
            </h1>
            <p className="text-xs text-muted-foreground">
              {t('auth.login.subtitle', 'Enter your ID and password to continue.')}
            </p>
          </div>

          <form onSubmit={(event) => void handleSubmit(event)} noValidate className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor={usernameId}>{t('auth.login.usernameLabel', 'ID')}</Label>
              <Input
                ref={usernameInputRef}
                id={usernameId}
                type="text"
                autoComplete="username"
                autoFocus
                value={username}
                placeholder={t('auth.login.usernamePlaceholder', 'Enter your ID')}
                aria-invalid={errorField === 'username'}
                aria-describedby={errorField === 'username' ? usernameErrorId : undefined}
                disabled={submitting}
                onChange={(event) => {
                  setUsername(event.target.value)
                  if (errorField === 'username' && event.target.value.trim()) {
                    setErrorField(null)
                  }
                }}
              />
              {errorField === 'username' ? (
                <p
                  id={usernameErrorId}
                  role="alert"
                  data-testid="desktop-login-username-error"
                  className="text-xs text-destructive"
                >
                  {t('auth.login.usernameRequired', 'Please enter your ID.')}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor={passwordId}>{t('auth.login.passwordLabel', 'Password')}</Label>
              <Input
                ref={passwordInputRef}
                id={passwordId}
                type="password"
                autoComplete="current-password"
                value={password}
                placeholder={t('auth.login.passwordPlaceholder', 'Enter your password')}
                aria-invalid={errorField === 'password'}
                aria-describedby={errorField === 'password' ? passwordErrorId : undefined}
                disabled={submitting}
                onChange={(event) => {
                  setPassword(event.target.value)
                  if (errorField === 'password' && event.target.value.trim()) {
                    setErrorField(null)
                  }
                }}
              />
              {errorField === 'password' ? (
                <p
                  id={passwordErrorId}
                  role="alert"
                  data-testid="desktop-login-password-error"
                  className="text-xs text-destructive"
                >
                  {t('auth.login.passwordRequired', 'Please enter your password.')}
                </p>
              ) : null}
            </div>

            <Button
              type="submit"
              data-testid="desktop-login-submit"
              className="w-full"
              disabled={submitting}
            >
              {submitting ? <Loader2 className="size-4 animate-spin" /> : null}
              {t('auth.login.submit', 'Sign in')}
            </Button>
          </form>

          <div className="mt-4 flex items-center justify-between border-t border-border pt-4 text-xs text-muted-foreground">
            <button
              type="button"
              data-testid="desktop-login-signup-placeholder"
              onClick={() => {}}
              className="cursor-default rounded-sm px-1 py-0.5 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {t('auth.login.signUpPlaceholder', 'Sign up')}
            </button>
            <button
              type="button"
              data-testid="desktop-login-forgot-placeholder"
              onClick={() => {}}
              className="cursor-default rounded-sm px-1 py-0.5 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {t('auth.login.forgotPasswordPlaceholder', 'Forgot password?')}
            </button>
          </div>
        </div>
      </main>

      {/* Electron drag hit-testing follows DOM order, ignoring z-index; render controls last to keep them clickable. */}
      {hasCustomTitleBar && <WindowControls closeOnly={false} />}
    </div>
  )
}
