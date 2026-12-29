// @protected-copy scope=file
import { useId } from 'react'
import { AlertTriangle, ShieldCheck } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useTranslate } from '@/i18n/use-translate'

function isPlainHttpUrl(rawUrl: string): boolean {
  try {
    return new URL(rawUrl.trim()).protocol === 'http:'
  } catch {
    return false
  }
}

export function ConfluenceServerUrlField({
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

export function ConfluenceCaFileField({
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

export function ConfluenceAuthFields({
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
