import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { pathToFileURL } from 'node:url'

// Guards against reintroducing the retired `Adehone` brand name in user-facing copy,
// i18n catalogs, issue templates, READMEs, and desktop packaging metadata.

const RETIRED_BRAND_RE = /\bAdehone\b/
const RETIRED_MAIN_REPO_SLUG_RE = /hanwha-cheoldong\/adehone(?![-\w])/
const RETIRED_DAILY_REPO_RE = /\badehone-daily\b/
const RETIRED_PUSH_ORIGIN_RE = /\bpush\.adehone\.dev\b/

function collectStringValues(node, keyPath = '', out = []) {
  if (typeof node === 'string') {
    out.push([keyPath, node])
    return out
  }
  if (Array.isArray(node)) {
    for (let i = 0; i < node.length; i += 1) {
      collectStringValues(node[i], `${keyPath}[${i}]`, out)
    }
    return out
  }
  if (node && typeof node === 'object') {
    for (const [key, value] of Object.entries(node)) {
      const next = keyPath ? `${keyPath}.${key}` : key
      collectStringValues(value, next, out)
    }
  }
  return out
}

function listFiles(dir, pattern) {
  return readdirSync(dir)
    .filter((name) => pattern.test(name))
    .sort()
    .map((name) => path.join(dir, name))
}

function listFilesRecursive(dir, pattern, ignoreDirs = new Set(['node_modules', '.next'])) {
  const out = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!ignoreDirs.has(entry.name)) {
        out.push(...listFilesRecursive(path.join(dir, entry.name), pattern, ignoreDirs))
      }
    } else if (pattern.test(entry.name)) {
      out.push(path.join(dir, entry.name))
    }
  }
  return out.sort()
}

export function main(root = process.cwd()) {
  const failures = []

  const i18nFiles = [
    path.join(root, 'src/renderer/src/i18n/en-runtime-required.json'),
    ...listFiles(path.join(root, 'src/renderer/src/i18n/locales'), /\.json$/),
    ...listFiles(path.join(root, 'mobile/src/i18n/locales'), /\.json$/)
  ]

  for (const absPath of i18nFiles) {
    const rel = path.relative(root, absPath).replace(/\\/g, '/')
    const data = JSON.parse(readFileSync(absPath, 'utf8'))
    for (const [keyPath, value] of collectStringValues(data)) {
      if (RETIRED_BRAND_RE.test(value)) {
        failures.push(`${rel}: ${keyPath} still references retired brand "Adehone": "${value}"`)
      }
    }
  }

  const staticTextFiles = [
    path.join(root, 'src/renderer/index.html'),
    path.join(root, 'README.md'),
    ...listFiles(path.join(root, 'docs/readme'), /^README\..+\.md$/),
    ...listFiles(path.join(root, '.github/ISSUE_TEMPLATE'), /\.ya?ml$/)
  ]

  for (const absPath of staticTextFiles) {
    const rel = path.relative(root, absPath).replace(/\\/g, '/')
    const content = readFileSync(absPath, 'utf8')
    if (RETIRED_BRAND_RE.test(content)) {
      failures.push(`${rel}: still references retired brand "Adehone"`)
    }
  }

  const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'))
  if (pkg.name !== 'synapse-lab') {
    failures.push(`package.json: expected name "synapse-lab", got "${pkg.name}"`)
  }
  if (pkg.productName !== 'Synapse Lab') {
    failures.push(`package.json: expected productName "Synapse Lab", got "${pkg.productName}"`)
  }
  if (pkg.homepage !== 'https://github.com/hanwha-cheoldong/synapse-lab') {
    failures.push(
      `package.json: expected homepage "https://github.com/hanwha-cheoldong/synapse-lab", got "${pkg.homepage}"`
    )
  }

  const builderConfig = readFileSync(path.join(root, 'config/electron-builder.config.cjs'), 'utf8')
  if (!/productName:\s*'Synapse Lab'/.test(builderConfig)) {
    failures.push('config/electron-builder.config.cjs: expected productName "Synapse Lab"')
  }
  if (!/repo:\s*devChannelRepo\s*\?\?\s*'synapse-lab'/.test(builderConfig)) {
    failures.push(
      'config/electron-builder.config.cjs: expected fallback publish repo "synapse-lab"'
    )
  }
  if (!/isDailyChannel\s*\?\s*'synapse-lab-daily'/.test(builderConfig)) {
    failures.push(
      'config/electron-builder.config.cjs: expected daily dev-channel repo "synapse-lab-daily"'
    )
  }
  if (RETIRED_BRAND_RE.test(builderConfig) || RETIRED_DAILY_REPO_RE.test(builderConfig)) {
    failures.push(
      'config/electron-builder.config.cjs: still references retired brand or daily repo'
    )
  }

  const devAppUpdate = readFileSync(path.join(root, 'config/dev-app-update.yml'), 'utf8')
  if (!/^repo:\s*synapse-lab$/m.test(devAppUpdate)) {
    failures.push('config/dev-app-update.yml: expected repo "synapse-lab"')
  }

  const releaseChannel = readFileSync(
    path.join(root, 'src/shared/updater/release-channel.ts'),
    'utf8'
  )
  if (
    !/export const MAIN_RELEASE_REPO\s*=\s*'hanwha-cheoldong\/synapse-lab'/.test(releaseChannel)
  ) {
    failures.push(
      'src/shared/updater/release-channel.ts: expected MAIN_RELEASE_REPO "hanwha-cheoldong/synapse-lab"'
    )
  }
  if (
    !/export const DAILY_RELEASE_REPO\s*=\s*'hanwha-cheoldong\/synapse-lab-daily'/.test(
      releaseChannel
    )
  ) {
    failures.push(
      'src/shared/updater/release-channel.ts: expected DAILY_RELEASE_REPO "hanwha-cheoldong/synapse-lab-daily"'
    )
  }

  const verifyDevChannel = readFileSync(
    path.join(
      root,
      'config/scripts/desktop-distribution/channel-policy/verify-dev-channel-packaging.mjs'
    ),
    'utf8'
  )
  if (!/daily:\s*'synapse-lab-daily'/.test(verifyDevChannel)) {
    failures.push(
      'config/scripts/desktop-distribution/channel-policy/verify-dev-channel-packaging.mjs: expected daily repo "synapse-lab-daily"'
    )
  }

  const feedbackIssue = readFileSync(
    path.join(root, 'src/shared/feedback/synapse-lab-feedback-issue.ts'),
    'utf8'
  )
  if (!/export const SYNAPSE_LAB_GITHUB_REPO\s*=\s*'synapse-lab'/.test(feedbackIssue)) {
    failures.push(
      'src/shared/feedback/synapse-lab-feedback-issue.ts: expected SYNAPSE_LAB_GITHUB_REPO "synapse-lab"'
    )
  }

  const pushOrigin = readFileSync(
    path.join(root, 'src/main/runtime/push/push-gateway-origin.ts'),
    'utf8'
  )
  if (
    RETIRED_PUSH_ORIGIN_RE.test(pushOrigin) ||
    !pushOrigin.includes('https://push.synapse-lab.dev')
  ) {
    failures.push(
      'src/main/runtime/push/push-gateway-origin.ts: expected default origin "https://push.synapse-lab.dev"'
    )
  }

  const repoSlugFiles = [
    path.join(root, '.github/SECURITY.md'),
    path.join(root, '.github/CONTRIBUTING.md'),
    path.join(root, '.github/pull_request_template.md'),
    ...listFiles(path.join(root, '.github/workflows'), /\.ya?ml$/),
    ...listFilesRecursive(path.join(root, 'docs/site'), /\.(?:mdx?|tsx?)$/)
  ]
  for (const absPath of repoSlugFiles) {
    const rel = path.relative(root, absPath).replace(/\\/g, '/')
    const content = readFileSync(absPath, 'utf8')
    if (RETIRED_MAIN_REPO_SLUG_RE.test(content)) {
      failures.push(`${rel}: still references retired main repo slug "hanwha-cheoldong/adehone"`)
    }
    if (RETIRED_DAILY_REPO_RE.test(content)) {
      failures.push(`${rel}: still references retired daily repo "adehone-daily"`)
    }
  }

  if (failures.length > 0) {
    console.error(
      `Synapse Lab brand ratchet failed:\n${failures.map((f) => `  - ${f}`).join('\n')}`
    )
    return 1
  }
  console.log(
    `Synapse Lab brand ratchet passed (${i18nFiles.length} i18n files, ${staticTextFiles.length} static files).`
  )
  return 0
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exit(main(process.cwd()))
}
