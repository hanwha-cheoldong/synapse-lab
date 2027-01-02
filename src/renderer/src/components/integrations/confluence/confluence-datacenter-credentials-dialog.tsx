import { useId, useState } from 'react'
import { AlertTriangle, LoaderCircle, Lock, ShieldCheck } from 'lucide-react'
import type { ConfluenceDataCenterAuthMode } from '#shared/confluence-datacenter/types'
import { useMountedRef } from '@/hooks/useMountedRef'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { preventOutsideDismissWhenDirty } from '@/lib/overlay-interaction/outside-dismiss-guard'
import { confluenceDataCenterErrorText } from '@/lib/integrations/confluence-datacenter-connect-error-copy'
import { useTranslate } from '@/i18n/use-translate'

type ConnectState = 'idle' | 'connecting' | 'error'

type ConfluenceDataCenterCredentialsDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialAuthMode?: ConfluenceDataCenterAuthMode | null
  initialBaseUrl?: string | null
  initialUsername?: string | null
  environmentManaged?: boolean
  onConnected?: () => void
}

function isPlainHttpUrl(rawUrl: string): boolean {
  try {
    return new URL(rawUrl.trim()).protocol === 'http:'
  } catch {
    return false
  }
}

export function ConfluenceDataCenterCredentialsDialog(
  props: ConfluenceDataCenterCredentialsDialogProps
): React.JSX.Element {
  const { open, onOpenChange } = props
  const [connecting, setConnecting] = useState(false)

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!connecting) {
          onOpenChange(next)
        }
      }}
    >
      {open ? (
        <ConfluenceCredentialsDialogBody {...props} onConnectingChange={setConnecting} />
      ) : null}
    </Dialog>
  )
}

function ConfluenceServerUrlField({
  baseUrl,
  disabled,
  onChange
}: {
  baseUrl: string
  disabled: boolean
  onChange: (value: string) => void
}): React.JSX.Element {
  const t = useTranslate()
  const baseUrlId = useId()
  return (
    <div className="space-y-1.5">
      <Label htmlFor={baseUrlId}>
        {t('integrations.confluenceDc.dialog.serverUrl', 'Server URL')}
      </Label>
      <Input
        id={baseUrlId}
        type="url"
        autoComplete="off"
        spellCheck={false}
        placeholder={t(
          'integrations.confluenceDc.dialog.serverUrlPlaceholder',
          'https://confluence.internal.corp/confluence'
        )}
        value={baseUrl}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
      />
      <p className="text-xs text-muted-foreground">
        {t(
          'integrations.confluenceDc.dialog.serverUrlHint',
          'Include any context path if configured (for example, /confluence). Credentials in the URL are not allowed.'
        )}
      </p>
      {isPlainHttpUrl(baseUrl) ? (
        <p
          role="alert"
          className="flex items-start gap-1.5 rounded-md border border-status-warning-border bg-status-warning-background px-2.5 py-2 text-xs text-status-warning-text"
        >
          <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
          <span>
            {t(
              'integrations.confluenceDc.dialog.httpWarning',
              'Warning: Plain HTTP sends credentials and wiki content without encryption. Use HTTPS whenever possible.'
            )}
          </span>
        </p>
      ) : null}
    </div>
  )
}

function ConfluenceCaFileField({
  caFile,
  disabled,
  onChange
}: {
  caFile: string
  disabled: boolean
  onChange: (value: string) => void
}): React.JSX.Element {
  const t = useTranslate()
  const caFileId = useId()
  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-1.5">
        <ShieldCheck className="size-3.5 text-muted-foreground" />
        <Label htmlFor={caFileId}>
          {t('integrations.confluenceDc.dialog.caFile', 'Internal CA PEM file (optional)')}
        </Label>
      </div>
      <Input
        id={caFileId}
        type="text"
        autoComplete="off"
        spellCheck={false}
        placeholder={t(
          'integrations.confluenceDc.dialog.caFilePlaceholder',
          '/path/to/internal-root-ca.pem'
        )}
        value={caFile}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
      />
      <p className="text-xs text-muted-foreground">
        {t(
          'integrations.confluenceDc.dialog.caFileHint',
          'Leave blank to use your OS trust store. Applies only to Confluence requests; TLS verification is never disabled.'
        )}
      </p>
    </div>
  )
}

function ConfluenceAuthFields({
  isTokenMode,
  accessToken,
  username,
  password,
  disabled,
  onAccessTokenChange,
  onUsernameChange,
  onPasswordChange
}: {
  isTokenMode: boolean
  accessToken: string
  username: string
  password: string
  disabled: boolean
  onAccessTokenChange: (value: string) => void
  onUsernameChange: (value: string) => void
  onPasswordChange: (value: string) => void
}): React.JSX.Element {
  const t = useTranslate()
  const accessTokenId = useId()
  const usernameId = useId()
  const passwordId = useId()

  if (isTokenMode) {
    return (
      <div className="space-y-1.5">
        <Label htmlFor={accessTokenId}>
          {t('integrations.confluenceDc.dialog.accessToken', 'Personal access token')}
        </Label>
        <Input
          id={accessTokenId}
          type="password"
          autoComplete="off"
          spellCheck={false}
          placeholder={t(
            'integrations.confluenceDc.dialog.accessTokenPlaceholder',
            'Enter your personal access token'
          )}
          value={accessToken}
          disabled={disabled}
          onChange={(event) => onAccessTokenChange(event.target.value)}
        />
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <Label htmlFor={usernameId}>
          {t('integrations.confluenceDc.dialog.username', 'Username')}
        </Label>
        <Input
          id={usernameId}
          type="text"
          autoComplete="username"
          spellCheck={false}
          placeholder={t(
            'integrations.confluenceDc.dialog.usernamePlaceholder',
            'Enter your username'
          )}
          value={username}
          disabled={disabled}
          onChange={(event) => onUsernameChange(event.target.value)}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={passwordId}>
          {t('integrations.confluenceDc.dialog.password', 'Password')}
        </Label>
        <Input
          id={passwordId}
          type="password"
          autoComplete="current-password"
          spellCheck={false}
          placeholder={t(
            'integrations.confluenceDc.dialog.passwordPlaceholder',
            'Enter your password'
          )}
          value={password}
          disabled={disabled}
          onChange={(event) => onPasswordChange(event.target.value)}
        />
      </div>
    </div>
  )
}

async function submitConfluenceConnect(args: {
  authMode: ConfluenceDataCenterAuthMode
  baseUrl: string
  accessToken: string
  username: string
  password: string
  caFile: string
  fallbackError: string
}): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const normalizedCaFile = args.caFile.trim() || null
    const result = await window.api.confluenceDataCenter.connect(
      args.authMode === 'basic'
        ? {
            baseUrl: args.baseUrl.trim(),
            authMode: 'basic',
            username: args.username.trim(),
            password: args.password,
            caFile: normalizedCaFile
          }
        : {
            baseUrl: args.baseUrl.trim(),
            authMode: 'token',
            accessToken: args.accessToken.trim(),
            caFile: normalizedCaFile
          }
    )
    if (result.ok) {
      return { ok: true }
    }
    return { ok: false, error: confluenceDataCenterErrorText(result) }
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : args.fallbackError
    }
  }
}

function ConfluenceCredentialsDialogBody({
  onOpenChange,
  initialAuthMode,
  initialBaseUrl,
  initialUsername,
  environmentManaged = false,
  onConnected,
  onConnectingChange
}: ConfluenceDataCenterCredentialsDialogProps & {
  onConnectingChange: (connecting: boolean) => void
}): React.JSX.Element {
  const t = useTranslate()
  const mountedRef = useMountedRef()
  const [authMode, setAuthMode] = useState<ConfluenceDataCenterAuthMode>(initialAuthMode ?? 'token')
  const [baseUrl, setBaseUrl] = useState(initialBaseUrl ?? '')
  const [accessToken, setAccessToken] = useState('')
  const [username, setUsername] = useState(initialUsername ?? '')
  const [password, setPassword] = useState('')
  const [caFile, setCaFile] = useState('')
  const [connectState, setConnectState] = useState<ConnectState>('idle')
  const [connectError, setConnectError] = useState<string | null>(null)

  const connecting = connectState === 'connecting'
  const disabled = environmentManaged || connecting
  const isTokenMode = authMode === 'token'
  const canSubmit =
    !disabled &&
    Boolean(baseUrl.trim()) &&
    (isTokenMode ? Boolean(accessToken.trim()) : Boolean(username.trim()) && Boolean(password))

  const clearError = (): void => {
    if (connectState === 'error') {
      setConnectState('idle')
      setConnectError(null)
    }
  }

  const guardOutsideDismiss = preventOutsideDismissWhenDirty(
    () =>
      baseUrl !== (initialBaseUrl ?? '') ||
      caFile !== '' ||
      (isTokenMode ? accessToken !== '' : username !== (initialUsername ?? '') || password !== '')
  )

  const handleConnect = async (): Promise<void> => {
    if (!canSubmit) {
      return
    }
    setConnectState('connecting')
    onConnectingChange(true)
    setConnectError(null)
    const outcome = await submitConfluenceConnect({
      authMode,
      baseUrl,
      accessToken,
      username,
      password,
      caFile,
      fallbackError: t(
        'integrations.confluenceDc.dialog.connectFailed',
        'Could not connect to Confluence Data Center.'
      )
    })
    if (!mountedRef.current) {
      return
    }
    onConnectingChange(false)
    if (outcome.ok) {
      setAccessToken('')
      setPassword('')
      setConnectState('idle')
      onOpenChange(false)
      onConnected?.()
      return
    }
    setConnectState('error')
    setConnectError(outcome.error)
  }

  return (
    <DialogContent
      className="sm:max-w-[460px]"
      onEscapeKeyDown={(event) => {
        if (connecting) {
          event.preventDefault()
        }
      }}
      onPointerDownOutside={guardOutsideDismiss}
      onInteractOutside={guardOutsideDismiss}
    >
      <DialogHeader>
        <DialogTitle>
          {initialBaseUrl
            ? t(
                'integrations.confluenceDc.dialog.editTitle',
                'Edit Confluence Data Center connection'
              )
            : t('integrations.confluenceDc.dialog.title', 'Connect Confluence Data Center')}
        </DialogTitle>
        <DialogDescription>
          {t(
            'integrations.confluenceDc.dialog.description',
            'Enter your self-hosted Confluence Data Center URL and sign in with a personal access token (PAT) or ID/password (REST API v1).'
          )}
        </DialogDescription>
      </DialogHeader>
      <form
        className="space-y-4 py-1"
        onSubmit={(event) => {
          event.preventDefault()
          void handleConnect()
        }}
      >
        <div className="space-y-1.5">
          <Label>{t('integrations.confluenceDc.dialog.authMethod', 'Auth method')}</Label>
          <ToggleGroup
            type="single"
            variant="outline"
            size="sm"
            className="w-full"
            value={authMode}
            disabled={disabled}
            onValueChange={(value) => {
              if (value === 'token' || value === 'basic') {
                setAuthMode(value)
                clearError()
              }
            }}
          >
            <ToggleGroupItem value="token" className="flex-1">
              {t('integrations.confluenceDc.dialog.authModeToken', 'PAT (Bearer)')}
            </ToggleGroupItem>
            <ToggleGroupItem value="basic" className="flex-1">
              {t('integrations.confluenceDc.dialog.authModeBasic', 'ID / Password')}
            </ToggleGroupItem>
          </ToggleGroup>
        </div>
        <ConfluenceServerUrlField
          baseUrl={baseUrl}
          disabled={disabled}
          onChange={(v) => {
            setBaseUrl(v)
            clearError()
          }}
        />
        <ConfluenceAuthFields
          isTokenMode={isTokenMode}
          accessToken={accessToken}
          username={username}
          password={password}
          disabled={disabled}
          onAccessTokenChange={(v) => {
            setAccessToken(v)
            clearError()
          }}
          onUsernameChange={(v) => {
            setUsername(v)
            clearError()
          }}
          onPasswordChange={(v) => {
            setPassword(v)
            clearError()
          }}
        />
        <ConfluenceCaFileField
          caFile={caFile}
          disabled={disabled}
          onChange={(v) => {
            setCaFile(v)
            clearError()
          }}
        />
        <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
          <Lock className="mt-0.5 size-3.5 shrink-0" />
          <span>
            {t(
              'integrations.confluenceDc.dialog.storageHint',
              'Credentials are stored encrypted on this machine and never returned to bots or the renderer.'
            )}
          </span>
        </p>
        {connectError ? (
          <p role="alert" className="text-xs text-destructive">
            {connectError}
          </p>
        ) : null}
        <DialogFooter>
          <Button
            type="button"
            variant="ghost"
            disabled={connecting}
            onClick={() => onOpenChange(false)}
          >
            {t('common.cancel', 'Cancel')}
          </Button>
          <Button type="submit" disabled={!canSubmit}>
            {connecting ? <LoaderCircle className="mr-1.5 size-3.5 animate-spin" /> : null}
            {t('integrations.confluenceDc.dialog.connect', 'Connect')}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  )
}
