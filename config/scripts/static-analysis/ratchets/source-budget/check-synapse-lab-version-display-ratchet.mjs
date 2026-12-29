import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { pathToFileURL } from 'node:url'

// Guards against upstream merges adding new unformatted `Adehone/Orca <version>` UI sites or
// reverting branded i18n templates back to hardcoded `Adehone v{{...}}` / `Orca {{...}}`.

const BRANDED_TARGET_KEYS = new Set([
  'updates.automatic.downloading',
  'updates.automatic.installing',
  'updates.emergencyRequired.title',
  'updates.emergencyRequired.summary',
  'updates.teamRequired.title',
  'updates.teamRequired.summary',
  'macosUpdateRequirement.description',
  'macosUpdateRequirement.settingsStatus',
  'auto.components.UpdateCard.05ad78a6d1',
  'auto.components.UpdateCard.93794ea932',
  'auto.components.UpdateCard.6714206e5a',
  'auto.components.status.bar.UpdateStatusSegment.248ee5d8ef',
  'auto.components.status.bar.UpdateStatusSegment.9d13213a56',
  'sessionHistory.settings.serverVersion'
])

const UNBRANDED_TARGET_KEYS = new Set([
  'auto.components.settings.serverList.version',
  'auto.components.settings.serverList.newerThanApp',
  'auto.components.settings.serverList.updateAvailable'
])

const RUNNING_ONLY_BRANDED_KEYS = new Set([
  'settings.general.about.version',
  'settings.about.channel.unknownVersion'
])

const REGISTERED_VERSION_DISPLAY_FILES = [
  'src/renderer/src/components/settings/updates/UpdateStatusRow.tsx',
  'src/renderer/src/components/settings/updates/update-status-details-text.ts',
  'src/renderer/src/components/settings/updates/ReleaseChannelSection.tsx',
  'src/renderer/src/components/settings/updates/ReleaseBuildPicker.tsx',
  'src/renderer/src/app-shell/ipc-events/native-app/updater-status-ipc-bridge.ts',
  'src/renderer/src/components/maintenance/update-card/UpdateAvailableCardContent.tsx',
  'src/renderer/src/components/maintenance/update-card/UpdateDownloadCardContent.tsx',
  'src/renderer/src/components/maintenance/update-card/RequiredUpdateRestartContent.tsx',
  'src/renderer/src/components/maintenance/update-card/UpdateCardStateContent.tsx',
  'src/renderer/src/components/macos-update-requirement/MacosUpdateRequirementDialog.tsx',
  'src/renderer/src/components/status-bar/attention/attention-update-notices.tsx',
  'src/renderer/src/components/settings/runtime-environments/updates/remote-server-update-entry-copy.ts',
  'src/renderer/src/components/settings/updates/RemoteServerAboutRow.tsx',
  'src/renderer/src/components/settings/runtime-environments/server-rows/runtime-server-row-presentation.ts',
  'src/renderer/src/components/settings/session-history/SessionHistoryComputerRow.tsx',
  'src/main/startup/gpu-recovery/gpu-lifecycle.ts',
  'src/shared/feedback/client-environment-info.ts'
]

const REGISTERED_FILE_SET = new Set([
  ...REGISTERED_VERSION_DISPLAY_FILES,
  // Plugin compatibility requirement (`entry.minimumOrca`) intentionally displays Orca host version.
  'src/renderer/src/components/plugins/page/PluginDetailInfo.tsx'
])
const WATCHED_I18N_PREFIXES = [
  'updates.',
  'macosUpdateRequirement.',
  'settings.general.about.',
  'settings.about.',
  'auto.components.UpdateCard.',
  'auto.components.status.bar.UpdateStatusSegment.',
  'auto.components.settings.serverList.',
  'sessionHistory.settings.serverVersion'
]
const HARDCODED_BRAND_VERSION = /\b(?:Synapse Lab|Adehone|Orca|Orque)\s+v?\{\{[^}]+\}\}/
const NEW_SOURCE_VERSION_COPY = /['"`](?:Synapse Lab|Adehone|Orca)\s+v?\{\{(?:version|value0)\}\}/

function getAt(obj, keyPath) {
  return keyPath.split('.').reduce((o, k) => (o && typeof o === 'object' ? o[k] : undefined), obj)
}

function collectWatchedKeys(obj, prefix = '', out = []) {
  if (!obj || typeof obj !== 'object') {
    return out
  }
  for (const [key, value] of Object.entries(obj)) {
    const next = prefix ? `${prefix}.${key}` : key
    if (typeof value === 'string') {
      if (WATCHED_I18N_PREFIXES.some((p) => next.startsWith(p))) {
        out.push([next, value])
      }
    } else if (value && typeof value === 'object') {
      collectWatchedKeys(value, next, out)
    }
  }
  return out
}

function walkSourceFiles(dir, root, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      walkSourceFiles(full, root, out)
    } else if (
      /\.(?:ts|tsx)$/.test(entry.name) &&
      !entry.name.endsWith('.test.ts') &&
      !entry.name.endsWith('.test.tsx')
    ) {
      out.push(path.relative(root, full).replace(/\\/g, '/'))
    }
  }
  return out
}

export function main(root = process.cwd()) {
  const failures = []

  const localeDir = path.join(root, 'src/renderer/src/i18n/locales')
  const i18nFiles = [
    'src/renderer/src/i18n/en-runtime-required.json',
    ...readdirSync(localeDir)
      .filter((f) => f.endsWith('.json'))
      .sort()
      .map((f) => `src/renderer/src/i18n/locales/${f}`)
  ]

  for (const rel of i18nFiles) {
    const data = JSON.parse(readFileSync(path.join(root, rel), 'utf8'))
    for (const key of BRANDED_TARGET_KEYS) {
      const val = getAt(data, key)
      if (typeof val !== 'string') {
        if (rel !== 'src/renderer/src/i18n/en-runtime-required.json') {
          failures.push(`${rel}: missing ${key}`)
        }
        continue
      }
      if (!val.includes('{{brand}}') || HARDCODED_BRAND_VERSION.test(val)) {
        failures.push(`${rel}: ${key} must use {{brand}} without hardcoded brand/v: "${val}"`)
      }
    }
    for (const key of UNBRANDED_TARGET_KEYS) {
      const val = getAt(data, key)
      if (typeof val === 'string' && /\bv\{\{version\}\}/.test(val)) {
        failures.push(`${rel}: ${key} must not prepend v before {{version}}: "${val}"`)
      }
    }
    for (const [key, val] of collectWatchedKeys(data)) {
      if (
        !BRANDED_TARGET_KEYS.has(key) &&
        !UNBRANDED_TARGET_KEYS.has(key) &&
        !RUNNING_ONLY_BRANDED_KEYS.has(key) &&
        HARDCODED_BRAND_VERSION.test(val)
      ) {
        failures.push(`${rel}: unregistered branded version key ${key}: "${val}"`)
      }
    }
  }

  for (const rel of REGISTERED_VERSION_DISPLAY_FILES) {
    const content = readFileSync(path.join(root, rel), 'utf8')
    if (!content.includes('app-display-version')) {
      failures.push(`${rel}: must format versions via shared/app-display-version`)
    }
  }

  for (const rel of walkSourceFiles(path.join(root, 'src'), root)) {
    if (REGISTERED_FILE_SET.has(rel)) {
      continue
    }
    const content = readFileSync(path.join(root, rel), 'utf8')
    if (NEW_SOURCE_VERSION_COPY.test(content)) {
      failures.push(
        `${rel}: unregistered Adehone/Orca version copy; format via app-display-version and register in ratchet`
      )
    }
  }

  if (failures.length > 0) {
    console.error(
      `Synapse Lab version display ratchet failed:\n${failures.map((f) => `  - ${f}`).join('\n')}`
    )
    return 1
  }
  console.log(
    `Synapse Lab version display ratchet passed (${i18nFiles.length} i18n files, ${REGISTERED_VERSION_DISPLAY_FILES.length} display sites).`
  )
  return 0
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exit(main(process.cwd()))
}
