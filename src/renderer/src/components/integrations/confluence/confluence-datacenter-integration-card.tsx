import { useCallback, useEffect, useRef, useState } from 'react'
import { AlertTriangle, BookOpen, LoaderCircle, ShieldCheck, Unlink } from 'lucide-react'
import type { ConfluenceDataCenterConnectionStatus } from '../../../../../shared/confluence-datacenter/types'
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
import type { SettingsHostScope } from '@/runtime/hosts/selection/settings-host-scope'

export function ConfluenceDataCenterIntegrationCard({
  hostScope
}: {
  hostScope?: SettingsHostScope
}): React.JSX.Element {
  const t = useTranslate()
  const mountedRef = useMountedRef()
  const subordinateRowClass = useIntegrationSubordinateRowClass('flex items-center gap-3')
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

  const isRemoteScope = hostScope?.target.kind === 'environment'

  const loadConnection = useCallback(async () => {
    const generation = ++generationRef.current
    setChecking(true)
    try {
      const next = await window.api.confluenceDataCenter.status()
      if (mountedRef.current && generation === generationRef.current) {
        setConnection(next)
        setConnectionLoadFailed(false)
        setChecking(false)
      }
    } catch {
      if (mountedRef.current && generation === generationRef.current) {
        setConnectionLoadFailed(true)
        setChecking(false)
      }
    }
  }, [mountedRef])

  useEffect(() => {
    void loadConnection()
  }, [loadConnection])

  const currentConnection = connectionLoadFailed ? null : connection
  const status = checking
    ? 'checking'
    : connectionLoadFailed
      ? 'unavailable'
      : currentConnection?.configured
        ? 'connected'
        : 'not-configured'
  const connected = status === 'connected'

  const statusLabel =
    status === 'checking'
      ? t('integrations.confluenceDc.status.checking', 'Checking')
      : status === 'connected'
        ? t('integrations.confluenceDc.status.connected', 'Connected')
        : status === 'unavailable'
          ? t('integrations.confluenceDc.status.unavailable', 'Unavailable')
          : t('integrations.confluenceDc.status.notConfigured', 'Not configured')

  const handleTestConnection = async (): Promise<void> => {
    setTesting(true)
    setTestMessage(null)
    try {
      const result = await window.api.confluenceDataCenter.test()
      if (!mountedRef.current) {
        return
      }
      if (result.ok) {
        setTestMessage({
          ok: true,
          text: t(
            'integrations.confluenceDc.card.testSuccess',
            'Connection verified ({{account}}).',
            { account: result.account ?? result.username ?? result.baseUrl }
          )
        })
      } else {
        setTestMessage({ ok: false, text: confluenceDataCenterErrorText(result) })
      }
    } catch (error) {
      if (mountedRef.current) {
        setTestMessage({
          ok: false,
          text:
            readIpcErrorMessage(error) ??
            t(
              'integrations.confluenceDc.card.testFailed',
              'Could not verify the Confluence Data Center connection.'
            )
        })
      }
    } finally {
      if (mountedRef.current) {
        setTesting(false)
      }
    }
  }

  const handleDisconnect = async (): Promise<void> => {
    setDisconnecting(true)
    setDisconnectError(null)
    try {
      await window.api.confluenceDataCenter.disconnect()
      if (mountedRef.current) {
        setDisconnectConfirmOpen(false)
        setTestMessage(null)
      }
    } catch (error) {
      if (mountedRef.current) {
        setDisconnectError(
          readIpcErrorMessage(error) ??
            t(
              'integrations.confluenceDc.card.disconnectFailed',
              'Could not remove the saved Confluence Data Center credential.'
            )
        )
      }
    } finally {
      if (mountedRef.current) {
        setDisconnecting(false)
      }
      void loadConnection()
    }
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
      statusLabel={statusLabel}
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
          {isRemoteScope ? (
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
            <div className={subordinateRowClass}>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <p className="truncate text-sm font-medium text-foreground">
                    {currentConnection.baseUrl}
                  </p>
                  {currentConnection.isHttp ? (
                    <Badge
                      variant="outline"
                      className="border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                    >
                      <AlertTriangle className="mr-1 size-3" />
                      {t('integrations.confluenceDc.card.httpBadge', 'HTTP (unencrypted)')}
                    </Badge>
                  ) : null}
                  {currentConnection.caFileConfigured ? (
                    <Badge variant="outline">
                      <ShieldCheck className="mr-1 size-3" />
                      {t('integrations.confluenceDc.card.caBadge', 'Custom CA PEM')}
                    </Badge>
                  ) : null}
                </div>
                <p className="truncate text-xs text-muted-foreground">
                  {[
                    currentConnection.account ?? currentConnection.username,
                    currentConnection.serverVersion
                      ? `Confluence ${currentConnection.serverVersion}`
                      : null,
                    currentConnection.source === 'environment'
                      ? t('integrations.confluenceDc.card.envSource', 'Environment variables')
                      : currentConnection.authMode === 'basic'
                        ? t('integrations.confluenceDc.card.basicSaved', 'ID / Password saved')
                        : t('integrations.confluenceDc.card.tokenSaved', 'PAT (Bearer) saved')
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>
              {currentConnection.source === 'stored' ? (
                <button
                  type="button"
                  onClick={() => setDisconnectConfirmOpen(true)}
                  disabled={disconnecting}
                  aria-label={t('integrations.confluenceDc.card.disconnect', 'Disconnect')}
                  className="rounded-md p-1 text-muted-foreground/60 transition-colors hover:text-destructive"
                >
                  <Unlink className="size-3.5" />
                </button>
              ) : null}
            </div>
          ) : null}

          {testMessage ? (
            <p
              role={testMessage.ok ? 'status' : 'alert'}
              className={
                testMessage.ok
                  ? 'text-xs text-emerald-700 dark:text-emerald-400'
                  : 'text-xs text-destructive'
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

      <Dialog open={disconnectConfirmOpen} onOpenChange={setDisconnectConfirmOpen}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle>
              {t(
                'integrations.confluenceDc.disconnect.title',
                'Disconnect Confluence Data Center?'
              )}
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
              onClick={() => setDisconnectConfirmOpen(false)}
            >
              {t('common.cancel', 'Cancel')}
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={disconnecting}
              onClick={() => void handleDisconnect()}
            >
              {disconnecting ? <LoaderCircle className="mr-1.5 size-3.5 animate-spin" /> : null}
              {t('integrations.confluenceDc.card.disconnect', 'Disconnect')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </IntegrationCardShell>
  )
}
