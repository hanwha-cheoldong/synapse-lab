import { useCallback, useEffect, useRef, useState } from 'react'
import { AlertTriangle, BookOpen, LoaderCircle, ShieldCheck, Unlink } from 'lucide-react'
import type { ConfluenceDataCenterConnectionStatus } from '#shared/confluence-datacenter/types'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { useMountedRef } from '@/hooks/useMountedRef'
import { readIpcErrorMessage } from '@/runtime/errors/ipc-error'
import { confluenceDataCenterErrorText } from '@/lib/integrations/confluence-datacenter-connect-error-copy'
import { UnsealedCredentialNotice } from '../../provider-accounts/UnsealedCredentialNotice'
import {
  IntegrationCardDetails,
  IntegrationCardShell
} from '../presentation/integration-card-shell'
import { useIntegrationSubordinateRowClass } from '../presentation/integration-card-presentation'
import { ConfluenceDataCenterCredentialsDialog } from './confluence-datacenter-credentials-dialog'
import { useTranslate } from '@/i18n/use-translate'
import type { SettingsHostScope } from '@/components/settings/host-scope/settings-host-scope'

type CardStatus = 'checking' | 'connected' | 'unavailable' | 'not-configured'

function resolveCardStatus(
  checking: boolean,
  loadFailed: boolean,
  connection: ConfluenceDataCenterConnectionStatus | null
): CardStatus {
  if (checking) {
    return 'checking'
  }
  if (loadFailed) {
    return 'unavailable'
  }
  return connection?.configured ? 'connected' : 'not-configured'
}

function getStatusLabel(status: CardStatus, t: ReturnType<typeof useTranslate>): string {
  switch (status) {
    case 'checking':
      return t('integrations.confluenceDc.status.checking', 'Checking')
    case 'connected':
      return t('integrations.confluenceDc.status.connected', 'Connected')
    case 'unavailable':
      return t('integrations.confluenceDc.status.unavailable', 'Unavailable')
    case 'not-configured':
      return t('integrations.confluenceDc.status.notConfigured', 'Not configured')
  }
}

async function runConfluenceConnectionTest(
  t: ReturnType<typeof useTranslate>
): Promise<{ ok: boolean; text: string }> {
  try {
    const result = await window.api.confluenceDataCenter.test()
    if (result.ok) {
      return {
        ok: true,
        text: t(
          'integrations.confluenceDc.card.testSuccess',
          'Connection verified ({{account}}).',
          { account: result.account ?? result.username ?? result.baseUrl }
        )
      }
    }
    return { ok: false, text: confluenceDataCenterErrorText(result) }
  } catch (error) {
    return {
      ok: false,
      text:
        readIpcErrorMessage(error) ??
        t(
          'integrations.confluenceDc.card.testFailed',
          'Could not verify the Confluence Data Center connection.'
        )
    }
  }
}

async function runConfluenceDisconnect(t: ReturnType<typeof useTranslate>): Promise<string | null> {
  try {
    await window.api.confluenceDataCenter.disconnect()
    return null
  } catch (error) {
    return (
      readIpcErrorMessage(error) ??
      t(
        'integrations.confluenceDc.card.disconnectFailed',
        'Could not remove the saved Confluence Data Center credential.'
      )
    )
  }
}

function ConfluenceConnectionRow({
  connection,
  disconnecting,
  onRequestDisconnect
}: {
  connection: ConfluenceDataCenterConnectionStatus
  disconnecting: boolean
  onRequestDisconnect: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const subordinateRowClass = useIntegrationSubordinateRowClass('flex items-center gap-3')
  const sourceLabel =
    connection.source === 'environment'
      ? t('integrations.confluenceDc.card.envSource', 'Environment variables')
      : connection.authMode === 'basic'
        ? t('integrations.confluenceDc.card.basicSaved', 'ID / Password saved')
        : t('integrations.confluenceDc.card.tokenSaved', 'PAT (Bearer) saved')

  return (
    <div className={subordinateRowClass}>
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <p className="truncate text-sm font-medium text-foreground">{connection.baseUrl}</p>
          {connection.isHttp ? (
            <Badge variant="warning">
              <AlertTriangle className="mr-1 size-3" />
              {t('integrations.confluenceDc.card.httpBadge', 'HTTP (unencrypted)')}
            </Badge>
          ) : null}
          {connection.caFileConfigured ? (
            <Badge variant="outline">
              <ShieldCheck className="mr-1 size-3" />
              {t('integrations.confluenceDc.card.caBadge', 'Custom CA PEM')}
            </Badge>
          ) : null}
        </div>
        <p className="truncate text-xs text-muted-foreground">
          {[
            connection.account ?? connection.username,
            connection.serverVersion ? `Confluence ${connection.serverVersion}` : null,
            sourceLabel
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
      </div>
      {connection.source === 'stored' ? (
        <button
          type="button"
          onClick={onRequestDisconnect}
          disabled={disconnecting}
          aria-label={t('integrations.confluenceDc.card.disconnect', 'Disconnect')}
          className="rounded-md p-1 text-muted-foreground/60 transition-colors hover:text-destructive"
        >
          <Unlink className="size-3.5" />
        </button>
      ) : null}
    </div>
  )
}

function ConfluenceDisconnectDialog({
  open,
  disconnecting,
  onOpenChange,
  onConfirm
}: {
  open: boolean
  disconnecting: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}): React.JSX.Element {
  const t = useTranslate()
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[400px]">
        <DialogHeader>
          <DialogTitle>
            {t('integrations.confluenceDc.disconnect.title', 'Disconnect Confluence Data Center?')}
          </DialogTitle>
          <DialogDescription>
            {t(
              'integrations.confluenceDc.disconnect.description',
              'This removes the saved Confluence Data Center credential from this computer.'
            )}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            type="button"
            variant="ghost"
            disabled={disconnecting}
            onClick={() => onOpenChange(false)}
          >
            {t('common.cancel', 'Cancel')}
          </Button>
          <Button type="button" variant="destructive" disabled={disconnecting} onClick={onConfirm}>
            {disconnecting ? <LoaderCircle className="mr-1.5 size-3.5 animate-spin" /> : null}
            {t('integrations.confluenceDc.card.disconnect', 'Disconnect')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function ConfluenceDataCenterIntegrationCard({
  hostScope
}: {
  hostScope?: SettingsHostScope
}): React.JSX.Element {
  const t = useTranslate()
  const mountedRef = useMountedRef()
  const [connection, setConnection] = useState<ConfluenceDataCenterConnectionStatus | null>(null)
  const [checking, setChecking] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [disconnectConfirmOpen, setDisconnectConfirmOpen] = useState(false)
  const [disconnecting, setDisconnecting] = useState(false)
  const [testing, setTesting] = useState(false)
  const [testMessage, setTestMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [disconnectError, setDisconnectError] = useState<string | null>(null)
  const [connectionLoadFailed, setConnectionLoadFailed] = useState(false)
  const generationRef = useRef(0)

  const loadConnection = useCallback(async () => {
    const generation = ++generationRef.current
    setChecking(true)
    let next: ConfluenceDataCenterConnectionStatus | null = null
    try {
      const statusApi = window.api?.confluenceDataCenter?.status
      next = statusApi ? await statusApi() : null
    } catch {
      next = null
    }
    if (!mountedRef.current || generation !== generationRef.current) {
      return
    }
    setConnection(next)
    setConnectionLoadFailed(next === null)
    setChecking(false)
  }, [mountedRef])

  useEffect(() => {
    void loadConnection()
  }, [loadConnection])

  const currentConnection = connectionLoadFailed ? null : connection
  const status = resolveCardStatus(checking, connectionLoadFailed, currentConnection)
  const connected = status === 'connected'

  const handleTestConnection = async (): Promise<void> => {
    setTesting(true)
    setTestMessage(null)
    const message = await runConfluenceConnectionTest(t)
    if (mountedRef.current) {
      setTestMessage(message)
      setTesting(false)
    }
  }

  const handleDisconnect = async (): Promise<void> => {
    setDisconnecting(true)
    setDisconnectError(null)
    const errorMessage = await runConfluenceDisconnect(t)
    if (mountedRef.current) {
      setDisconnectError(errorMessage)
      if (!errorMessage) {
        setDisconnectConfirmOpen(false)
        setTestMessage(null)
      }
      setDisconnecting(false)
    }
    void loadConnection()
  }

  const summaryDescription = connected
    ? [currentConnection?.account ?? currentConnection?.username, currentConnection?.baseUrl]
        .filter(Boolean)
        .join(' · ')
    : t(
        'integrations.confluenceDc.card.description',
        'Search, read, create, and update internal wiki pages on self-hosted Confluence Data Center (REST API v1).'
      )

  return (
    <IntegrationCardShell
      icon={<BookOpen className="size-5" />}
      name="Confluence Data Center"
      description={summaryDescription}
      checking={status === 'checking'}
      statusTone={connected ? 'connected' : 'attention'}
      statusLabel={getStatusLabel(status, t)}
      actions={
        status !== 'checking' ? (
          <Button
            variant={connected ? 'outline' : 'default'}
            size="sm"
            onClick={() => setDialogOpen(true)}
          >
            {connected
              ? t('integrations.confluenceDc.card.edit', 'Edit')
              : t('integrations.confluenceDc.card.connect', 'Connect')}
          </Button>
        ) : null
      }
    >
      {status !== 'checking' ? (
        <IntegrationCardDetails>
          {hostScope?.target.kind === 'environment' ? (
            <p className="text-xs text-muted-foreground">
              {t(
                'integrations.confluenceDc.card.localScopeNote',
                'This integration is managed locally on this desktop and is not substituted for SSH remote hosts.'
              )}
            </p>
          ) : null}
          <UnsealedCredentialNotice
            protection={currentConnection?.credentialProtection ?? null}
            credentialName={t(
              'integrations.confluenceDc.card.credentialName',
              'Your Confluence Data Center credential'
            )}
          />
          {connected && currentConnection ? (
            <ConfluenceConnectionRow
              connection={currentConnection}
              disconnecting={disconnecting}
              onRequestDisconnect={() => setDisconnectConfirmOpen(true)}
            />
          ) : null}
          {testMessage ? (
            <p
              role={testMessage.ok ? 'status' : 'alert'}
              className={
                testMessage.ok ? 'text-xs text-status-success' : 'text-xs text-destructive'
              }
            >
              {testMessage.text}
            </p>
          ) : null}
          {disconnectError ? <p className="text-xs text-destructive">{disconnectError}</p> : null}
          {connectionLoadFailed ? (
            <p role="alert" className="text-xs text-destructive">
              {t(
                'integrations.confluenceDc.card.statusLoadFailed',
                'Could not check for saved Confluence Data Center credentials.'
              )}
            </p>
          ) : null}
          {!connected && !connectionLoadFailed ? (
            <p className="text-xs text-muted-foreground">
              {t(
                'integrations.confluenceDc.card.hint',
                'Connect your internal Confluence Data Center server using a PAT or ID/password. Page creation and updates require explicit confirmation.'
              )}
            </p>
          ) : null}
          <div className="flex items-center gap-2">
            {connected ? (
              <Button
                variant="outline"
                size="sm"
                disabled={testing}
                onClick={() => void handleTestConnection()}
              >
                {testing ? <LoaderCircle className="mr-1.5 size-3.5 animate-spin" /> : null}
                {t('integrations.confluenceDc.card.testConnection', 'Test connection')}
              </Button>
            ) : null}
            <Button variant="ghost" size="sm" onClick={() => void loadConnection()}>
              {t('integrations.confluenceDc.card.recheck', 'Re-check')}
            </Button>
          </div>
        </IntegrationCardDetails>
      ) : null}
      <ConfluenceDataCenterCredentialsDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        initialAuthMode={currentConnection?.authMode ?? null}
        initialBaseUrl={currentConnection?.baseUrl ?? null}
        initialUsername={currentConnection?.username ?? null}
        environmentManaged={currentConnection?.source === 'environment'}
        onConnected={() => {
          setTestMessage(null)
          void loadConnection()
        }}
      />
      <ConfluenceDisconnectDialog
        open={disconnectConfirmOpen}
        disconnecting={disconnecting}
        onOpenChange={setDisconnectConfirmOpen}
        onConfirm={() => void handleDisconnect()}
      />
    </IntegrationCardShell>
  )
}
