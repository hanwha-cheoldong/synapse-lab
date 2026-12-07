import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  statSync,
  writeFileSync
} from 'node:fs'
import { join } from 'node:path'
import { buildCli } from '../../cli-build/build-cli.mjs'
import { verifyPackageCliBin } from '../../cli-build/verify-cli-bin.mjs'

const SNAPSHOT_FILENAME = '.orca-dev-cli-inputs.json'
const INPUT_PATHS = [
  'package.json',
  'config/tsconfig.cli.json',
  'config/tsconfig.build.cli.json',
  'src/cli',
  'src/shared',
  'src/main'
]

const EXCLUDED_RELATIVE_PATHS = new Set([
  'src/cli/bot-automation-eval',
  'src/cli/bot-orchestration-eval'
])

const TEST_SOURCE_PATTERN = /\.(?:test|spec)\.[cm]?[jt]sx?$/

function normalizeRelativePath(value) {
  return value.replaceAll('\\', '/')
}

function collectInputs(targetPath, relativePath, files) {
  const normalized = normalizeRelativePath(relativePath)
  if (EXCLUDED_RELATIVE_PATHS.has(normalized)) {
    return 0
  }
  let stat
  try {
    stat = statSync(targetPath, { bigint: true })
  } catch {
    return 0
  }
  const mtimeMs = Number(stat.mtimeNs) / 1e6
  if (!stat.isDirectory()) {
    files.push([
      normalized,
      ...[stat.mtimeNs, stat.ctimeNs, stat.dev, stat.ino, stat.size].map(String)
    ])
    return mtimeMs
  }
  let latest = mtimeMs
  for (const entry of readdirSync(targetPath, { withFileTypes: true }).sort((a, b) =>
    a.name < b.name ? -1 : a.name > b.name ? 1 : 0
  )) {
    if (
      entry.name === 'node_modules' ||
      entry.name.startsWith('.') ||
      (!entry.isDirectory() && TEST_SOURCE_PATTERN.test(entry.name))
    ) {
      continue
    }
    latest = Math.max(
      latest,
      collectInputs(join(targetPath, entry.name), join(relativePath, entry.name), files)
    )
  }
  return latest
}

export function captureDevCliInputs(root) {
  const files = []
  const latestMtime = Math.max(
    ...INPUT_PATHS.map((input) => collectInputs(join(root, input), input, files))
  )
  return {
    signature: createHash('sha256').update(JSON.stringify(files)).digest('hex'),
    latestMtime
  }
}

function outputIdentity(root) {
  const cliEntryPath = join(root, 'out', 'cli', 'index.js')
  const outPackageJsonPath = join(root, 'out', 'package.json')
  const sharedOutDir = join(root, 'out', 'shared')
  if (!existsSync(sharedOutDir)) {
    throw new Error('out/shared missing')
  }
  const entryStat = statSync(cliEntryPath)
  const pkgStat = statSync(outPackageJsonPath)
  const pkg = JSON.parse(readFileSync(outPackageJsonPath, 'utf8'))
  if (pkg.type !== 'commonjs') {
    throw new Error('out/package.json type is not commonjs')
  }
  return [entryStat.mtimeMs, entryStat.size, pkgStat.mtimeMs, pkgStat.size]
}

function snapshotPath(root) {
  return join(root, 'out', 'cli', SNAPSHOT_FILENAME)
}

export function recordDevCliInputs(root, inputs) {
  try {
    const target = snapshotPath(root)
    mkdirSync(join(root, 'out', 'cli'), { recursive: true })
    const tmpPath = `${target}.${process.pid}.tmp`
    writeFileSync(
      tmpPath,
      JSON.stringify({ version: 1, output: outputIdentity(root), signature: inputs.signature })
    )
    renameSync(tmpPath, target)
  } catch {
    // A missing cache must never prevent dev startup.
  }
}

export function isDevCliFresh(root) {
  let output
  try {
    output = outputIdentity(root)
  } catch {
    return false
  }
  if (output[0] === 0) {
    return false
  }
  const inputs = captureDevCliInputs(root)
  try {
    const previous = JSON.parse(readFileSync(snapshotPath(root), 'utf8'))
    if (previous.version === 1 && JSON.stringify(previous.output) === JSON.stringify(output)) {
      return previous.signature === inputs.signature
    }
  } catch {
    // Existing standalone CLI builds can be adopted without rebuilding when newer than inputs.
  }
  if (inputs.latestMtime > output[0]) {
    return false
  }
  recordDevCliInputs(root, inputs)
  return true
}

function tryResolveBuildSourceCommit(repoRoot) {
  try {
    const commit = execFileSync('git', ['-C', repoRoot, 'rev-parse', 'HEAD'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore']
    }).trim()
    return /^[0-9a-f]{40}$/.test(commit) ? commit : undefined
  } catch {
    return undefined
  }
}

export async function ensureDevCliFresh({
  repoRoot,
  build = buildCli,
  verify = verifyPackageCliBin,
  resolveCommit = tryResolveBuildSourceCommit,
  log = console.error
}) {
  if (isDevCliFresh(repoRoot)) {
    return { rebuilt: false }
  }
  const inputs = captureDevCliInputs(repoRoot)
  log('[orca-dev] Building CLI (out/cli, out/shared) because output is missing or stale...')
  await build({ root: repoRoot })
  verify({
    projectDir: repoRoot,
    fixExecutable: true,
    fixPackageJson: true,
    sourceCommit: resolveCommit(repoRoot)
  })
  recordDevCliInputs(repoRoot, inputs)
  return { rebuilt: true }
}
