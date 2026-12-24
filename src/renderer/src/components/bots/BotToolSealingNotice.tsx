import React from 'react'
import { AlertTriangle, Info } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import type { SecretSealing } from '../../../../shared/secure-storage/secret-store'

/** Shows when new secret values can't be sealed or when a remote host uses different protection. */
export function BotToolSealingNotice({
  sealing,
  className
}: {
  sealing?: SecretSealing
  className?: string
}): React.JSX.Element | null {
  const t = useTranslate()
  if (!sealing || sealing.kind === 'os-keychain') {
    return null
  }
  if (sealing.kind === 'none') {
    return (
      <div
        role="alert"
        className={`flex items-start gap-2.5 rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-2.5 text-xs text-destructive ${className ?? ''}`}
      >
        <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        <p className="min-w-0 leading-relaxed">
          {t(
            'settings.mcpServers.sealing.unavailable',
            'The system keyring is unavailable, so environment variables and header values can’t be saved here. Make the keyring available and try again.'
          )}
        </p>
      </div>
    )
  }
  return (
    <div
      role="status"
      className={`flex items-start gap-2.5 rounded-lg border border-border bg-card/50 px-3 py-2.5 text-xs text-muted-foreground ${className ?? ''}`}
    >
      <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
      <p className="min-w-0 leading-relaxed">
        {t(
          'settings.mcpServers.sealing.remoteHost',
          'Saved values on this remote computer may have a different level of protection than on your computer. Keep the remote computer’s account and backups secure.'
        )}
      </p>
    </div>
  )
}
