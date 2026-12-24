import React from 'react'
import { Loader2, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { BotToolSealingNotice } from '@/components/bots/BotToolSealingNotice'
import { useTranslate } from '@/i18n/use-translate'
import type { SecretSealing } from '../../../../../shared/secure-storage/secret-store'

export function McpServersPaneBanners({
  secretSealing,
  error,
  copyProgress,
  onRetry
}: {
  secretSealing?: SecretSealing
  error: string | null
  copyProgress: { fromHost: string; done: number; total: number } | null
  onRetry: () => void
}): React.JSX.Element {
  const t = useTranslate()
  return (
    <>
      {secretSealing && secretSealing.kind !== 'os-keychain' ? (
        <BotToolSealingNotice sealing={secretSealing} />
      ) : null}
      {error ? (
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/40 bg-destructive/5 px-4 py-3"
          role="alert"
        >
          <p className="min-w-0 flex-1 text-sm text-destructive">{error}</p>
          <Button variant="outline" size="sm" onClick={onRetry}>
            <RefreshCw />
            {t('settings.mcpServers.retry', 'Retry')}
          </Button>
        </div>
      ) : null}
      {copyProgress ? (
        <div
          className="flex items-center gap-2 rounded-xl border border-border bg-card/50 px-4 py-3 text-sm text-muted-foreground"
          role="status"
        >
          <Loader2 className="size-4 shrink-0 animate-spin" />
          <span>
            {t(
              'settings.mcpServers.empty.copyProgress',
              'Copying servers from {{host}} ({{done}} of {{total}})… Saved keys and sign-ins aren’t copied.',
              {
                host: copyProgress.fromHost,
                done: copyProgress.done,
                total: copyProgress.total
              }
            )}
          </span>
        </div>
      ) : null}
    </>
  )
}
