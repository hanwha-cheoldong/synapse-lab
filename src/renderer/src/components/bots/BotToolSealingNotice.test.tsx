// @vitest-environment happy-dom
// The one notice both screens show when saved values can't be sealed here or are on a remote host.
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { setRendererUiLanguage } from '@/i18n/i18n'
import { McpServersPaneBanners } from '@/components/settings/mcp-servers/McpServersPaneBanners'
import type { SecretSealing } from '../../../../shared/secure-storage/secret-store'
import { BotToolSealingNotice } from './BotToolSealingNotice'

afterEach(async () => {
  cleanup()
  await setRendererUiLanguage('en')
})

const UNAVAILABLE: SecretSealing = { kind: 'none', reason: 'Keyring unavailable' }
const REMOTE: SecretSealing = { kind: 'host-key', warning: 'Different protection level' }

it.each([
  ['en', /system keyring is unavailable/, /on this remote computer/],
  ['ko', /OS 보안 저장소를 사용할 수 없어/, /원격 컴퓨터/]
] as const)(
  'tells why values can’t be saved, and the remote notice (%s)',
  async (lang, no, far) => {
    await setRendererUiLanguage(lang)
    render(<BotToolSealingNotice sealing={UNAVAILABLE} />)
    expect(screen.getByRole('alert').textContent).toMatch(no)
    cleanup()
    render(
      <McpServersPaneBanners
        secretSealing={REMOTE}
        error={null}
        copyProgress={null}
        onRetry={() => {}}
      />
    )
    expect(screen.getByRole('status').textContent).toMatch(far)
  }
)
