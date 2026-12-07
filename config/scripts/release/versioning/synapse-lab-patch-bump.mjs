import { execFileSync } from 'node:child_process'
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const SEMVER_TRIPLE = /^(\d+)\.(\d+)\.(\d+)$/
const SYNAPSE_LAB_VERSION_LINE = /^(export const SYNAPSE_LAB_VERSION = ')([^']+)(')$/m
const PACKAGE_SYNAPSE_LAB_VERSION_LINE = /^(\s*"synapseLabVersion":\s*")([^"]+)(".*)$/m

export function parseSynapseLabVersion(value) {
  const match = SEMVER_TRIPLE.exec(String(value ?? '').trim())
  if (!match) {
    throw new Error(`Invalid Synapse Lab version (expected major.minor.patch): ${value}`)
  }
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3])
  }
}

export function formatSynapseLabVersion(parts) {
  return `${parts.major}.${parts.minor}.${parts.patch}`
}

export function isManualMajorOrMinorBump(baseVersion, currentVersion) {
  if (!baseVersion) {
    return false
  }
  const base = parseSynapseLabVersion(baseVersion)
  const current = parseSynapseLabVersion(currentVersion)
  if (current.major > base.major) {
    return current.minor === 0 && current.patch === 0
  }
  if (current.major === base.major && current.minor > base.minor) {
    return current.patch === 0
  }
  return false
}

export function resolveNextSynapseLabVersion(currentVersion, baseVersion = null) {
  const current = parseSynapseLabVersion(currentVersion)
  if (isManualMajorOrMinorBump(baseVersion, currentVersion)) {
    return {
      version: formatSynapseLabVersion(current),
      bumped: false,
      reason: 'manual-major-minor-bump'
    }
  }
  return {
    version: formatSynapseLabVersion({
      major: current.major,
      minor: current.minor,
      patch: current.patch + 1
    }),
    bumped: true,
    reason: 'patch-bumped'
  }
}

export function formatBumpMarker(prNumber) {
  return `[synapse-lab-version-bump pr:#${prNumber}]`
}

export function syncSynapseLabVersionFiles(repoRoot, nextVersion, { dryRun = false } = {}) {
  parseSynapseLabVersion(nextVersion)
  const pkgPath = path.join(repoRoot, 'package.json')
  const displayPath = path.join(repoRoot, 'src/shared/app-display-version.ts')

  const pkgContent = readFileSync(pkgPath, 'utf8')
  const displayContent = readFileSync(displayPath, 'utf8')

  if (!PACKAGE_SYNAPSE_LAB_VERSION_LINE.test(pkgContent)) {
    throw new Error('Could not find synapseLabVersion field in package.json')
  }
  if (!SYNAPSE_LAB_VERSION_LINE.test(displayContent)) {
    throw new Error(
      'Could not find SYNAPSE_LAB_VERSION constant in src/shared/app-display-version.ts'
    )
  }

  const nextPkg = pkgContent.replace(PACKAGE_SYNAPSE_LAB_VERSION_LINE, `$1${nextVersion}$3`)
  const nextDisplay = displayContent.replace(SYNAPSE_LAB_VERSION_LINE, `$1${nextVersion}$3`)

  const pkgChanged = nextPkg !== pkgContent
  const displayChanged = nextDisplay !== displayContent

  if (!dryRun) {
    if (pkgChanged) {
      writeFileSync(pkgPath, nextPkg, 'utf8')
    }
    if (displayChanged) {
      writeFileSync(displayPath, nextDisplay, 'utf8')
    }
  }

  return { pkgChanged, displayChanged }
}

function readGitFile(repoRoot, ref, filePath) {
  return execFileSync('git', ['show', `${ref}:${filePath}`], {
    cwd: repoRoot,
    encoding: 'utf8'
  })
}

export function hasBumpMarkerInHistory(repoRoot, prNumber, mergeSha = '') {
  if (!prNumber) {
    return false
  }
  const markers = [formatBumpMarker(prNumber)]
  const hasRange = typeof mergeSha === 'string' && mergeSha.length > 0
  return markers.some((marker) => {
    const args = hasRange
      ? ['log', `${mergeSha}..HEAD`, '--fixed-strings', `--grep=${marker}`, '--format=%H']
      : ['log', '-n', '50', '--fixed-strings', `--grep=${marker}`, '--format=%H']
    const output = execFileSync('git', args, {
      cwd: repoRoot,
      encoding: 'utf8'
    }).trim()
    return output.length > 0
  })
}

export function runPatchBump({
  repoRoot = process.cwd(),
  prNumber = '',
  baseSha = '',
  mergeSha = '',
  dryRun = false
} = {}) {
  const pkgJson = JSON.parse(readFileSync(path.join(repoRoot, 'package.json'), 'utf8'))
  const currentVersion = pkgJson.synapseLabVersion
  parseSynapseLabVersion(currentVersion)

  if (prNumber && hasBumpMarkerInHistory(repoRoot, prNumber, mergeSha)) {
    const synced = syncSynapseLabVersionFiles(repoRoot, currentVersion, { dryRun })
    return {
      version: currentVersion,
      previousVersion: currentVersion,
      bumped: false,
      reason: 'already-bumped',
      ...synced
    }
  }

  const effectiveBaseRef =
    typeof baseSha === 'string' && baseSha.length > 0
      ? baseSha
      : typeof mergeSha === 'string' && mergeSha.length > 0
        ? `${mergeSha}^1`
        : ''
  let baseVersion = null
  if (effectiveBaseRef) {
    const basePkg = JSON.parse(readGitFile(repoRoot, effectiveBaseRef, 'package.json'))
    baseVersion = basePkg.synapseLabVersion ?? null
  }

  const resolved = resolveNextSynapseLabVersion(currentVersion, baseVersion)
  const synced = syncSynapseLabVersionFiles(repoRoot, resolved.version, { dryRun })

  return {
    version: resolved.version,
    previousVersion: currentVersion,
    bumped: resolved.bumped,
    reason: resolved.reason,
    ...synced
  }
}

function parseCliArgs(argv) {
  const options = {
    repoRoot: process.cwd(),
    prNumber: '',
    baseSha: '',
    mergeSha: '',
    dryRun: false
  }
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === '--pr-number') {
      options.prNumber = argv[++i] ?? ''
    } else if (arg === '--base-sha') {
      options.baseSha = argv[++i] ?? ''
    } else if (arg === '--merge-sha') {
      options.mergeSha = argv[++i] ?? ''
    } else if (arg === '--repo-root') {
      options.repoRoot = argv[++i] ?? process.cwd()
    } else if (arg === '--dry-run') {
      options.dryRun = true
    } else {
      throw new Error(`Unknown argument: ${arg}`)
    }
  }
  return options
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = runPatchBump(parseCliArgs(process.argv.slice(2)))
  if (process.env.GITHUB_OUTPUT) {
    const lines = [
      `version=${result.version}`,
      `previous_version=${result.previousVersion}`,
      `bumped=${result.bumped}`,
      `reason=${result.reason}`,
      `changed=${result.pkgChanged || result.displayChanged}`
    ].join('\n')
    appendFileSync(process.env.GITHUB_OUTPUT, `${lines}\n`, 'utf8')
  }
  console.log(JSON.stringify(result))
}
