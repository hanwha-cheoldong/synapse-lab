import { useState } from 'react'
import { LoaderCircle, Lock } from 'lucide-react'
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
import { Label } from '@/components/ui/label'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { preventOutsideDismissWhenDirty } from '@/lib/overlay-interaction/outside-dismiss-guard'
import { confluenceDataCenterErrorText } from '@/lib/integrations/confluence-datacenter-connect-error-copy'
import { useTranslate } from '@/i18n/use-translate'
import {
  ConfluenceAuthFields,
  ConfluenceCaFileField,
  ConfluenceServerUrlField
} from './confluence-datacenter-credentials-fields'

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
