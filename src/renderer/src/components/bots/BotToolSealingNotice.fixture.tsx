import { defineFixture } from '../../component-fixtures/component-fixture'
import { getDefaultSettings } from '../../../../shared/orca-profiles/constants'
import { i18n, loadRendererUiLanguage } from '@/i18n/i18n'
import { BotToolEditor } from './tools/BotToolEditor'
import type { BotToolDetails } from '../../../../shared/bot-tools'

const savedCommand: BotToolDetails = {
  version: 'b'.repeat(64),
  server: {
    name: 'sonarqube-fake',
    command: 'npx',
    args: ['-y', '@example/mcp-server'],
    env: [{ key: 'SONAR_TOKEN', configured: true }]
  }
}

async function setLanguage(lang: 'en' | 'ko'): Promise<void> {
  await i18n.changeLanguage(await loadRendererUiLanguage(lang))
}

function Frame({ sealing }: { sealing: 'none' | 'host-key' }): React.JSX.Element {
  const secretSealing =
    sealing === 'none'
      ? ({ kind: 'none', reason: 'Keyring unavailable' } as const)
      : ({ kind: 'host-key', warning: 'Different protection level' } as const)
  return (
    <div className="space-y-4 rounded-xl border border-border bg-card p-6">
      <BotToolEditor
        context={{
          agent: 'codex',
          platform: 'darwin',
          folder: '/preview/.orca/bots/atlas',
          secretSealing
        }}
        host={sealing === 'host-key' ? 'remote-dev' : null}
        saved={savedCommand}
        taken={new Set()}
        onSave={async () => {}}
        onCancel={() => {}}
      />
    </div>
  )
}

export const unavailableEn = defineFixture({
  width: 560,
  store: { settings: { ...getDefaultSettings('/tmp'), uiLanguage: 'en' } },
  setup: () => setLanguage('en'),
  render: () => <Frame sealing="none" />
})

export const unavailableKo = defineFixture({
  width: 560,
  store: { settings: { ...getDefaultSettings('/tmp'), uiLanguage: 'ko' } },
  setup: () => setLanguage('ko'),
  render: () => <Frame sealing="none" />
})

export const remoteHostEn = defineFixture({
  width: 560,
  store: { settings: { ...getDefaultSettings('/tmp'), uiLanguage: 'en' } },
  setup: () => setLanguage('en'),
  render: () => <Frame sealing="host-key" />
})

export const remoteHostKo = defineFixture({
  width: 560,
  store: { settings: { ...getDefaultSettings('/tmp'), uiLanguage: 'ko' } },
  setup: () => setLanguage('ko'),
  render: () => <Frame sealing="host-key" />
})
