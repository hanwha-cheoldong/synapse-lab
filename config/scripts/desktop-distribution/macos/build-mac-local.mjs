import { execFileSync } from 'node:child_process'
import { existsSync, lstatSync, readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { readSynapseLabVersion } from '../../release/versioning/dev-channel-base-version.mjs'

export function findLocalSigningIdentity() {
  if (process.env.CSC_NAME) {
    return process.env.CSC_NAME
  }
  try {
    const output = execFileSync('security', ['find-identity', '-v', '-p', 'codesigning'], {
      encoding: 'utf8'
    })
    const releaseMatch =
      output.match(/"([^"]*Developer ID Application:[^"]+)"/) ??
      output.match(/"([^"]*Apple Distribution:[^"]+)"/)
    if (releaseMatch?.[1]) {
      return releaseMatch[1]
    }
    const devMatch = output.match(/"([^"]*Apple Development:[^"]+)"/)
    if (devMatch?.[1]) {
      return devMatch[1]
    }
  } catch (error) {
    if (error instanceof TypeError) {
      console.warn('[build:mac] TypeError querying signing identity:', error.message)
    } else if (error instanceof RangeError) {
      console.warn('[build:mac] RangeError querying signing identity:', error.message)
    } else if (error instanceof Error) {
      console.warn('[build:mac] Error querying signing identity:', error.message)
    } else {
      console.warn('[build:mac] Unknown exception querying signing identity')
    }
  }
  return null
}

export function createLocalBuildVersion(baseVersion, timestamp, commit, synapseLabVersion) {
  if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(baseVersion)) {
    throw new Error(`Package version is not valid semver: ${baseVersion}`)
  }
  if (!Number.isSafeInteger(timestamp) || timestamp <= 0) {
    throw new Error('Local build timestamp is invalid.')
  }
  const sanitizedCommit = commit.replace(/[^0-9A-Za-z-]/g, '').slice(0, 12)
  if (!sanitizedCommit) {
    throw new Error('Git commit identity is empty.')
  }
  const suffix = `local.${timestamp}.${sanitizedCommit}`
  const built = baseVersion.includes('-') ? `${baseVersion}.${suffix}` : `${baseVersion}-${suffix}`
  const prefix = synapseLabVersion ? `${synapseLabVersion}-` : ''
  return `${prefix}${built}`
}

export function getLocalBuildIdentity() {
  const packageJson = JSON.parse(readFileSync(resolve('package.json'), 'utf8'))
  const synapseLabVersion = readSynapseLabVersion(packageJson)
  const commit = execFileSync('git', ['rev-parse', '--short=12', 'HEAD'], {
    encoding: 'utf8'
  }).trim()
  return {
    commit,
    version: createLocalBuildVersion(packageJson.version, Date.now(), commit, synapseLabVersion)
  }
}

export function buildMacLocalElectronBuilderArgs({
  env = process.env,
  hostArch = process.arch,
  extraArgs = []
} = {}) {
  const args = [
    'exec',
    'electron-builder',
    '--config',
    'config/electron-builder.config.cjs',
    '--mac'
  ]
  const hasExplicitArch = extraArgs.some(
    (arg) => arg === '--x64' || arg === '--arm64' || arg === '--universal'
  )
  const configuredBunAot = env.ORCA_BUNDLED_BUN_AOT_RUNTIME?.trim()
  // Restrict to host arch unless the configured path explicitly provides both macOS slices.
  // Explicit target names (`dmg zip`) prevent electron-builder from expanding `mac.target` back to both arches.
  if (!hasExplicitArch && configuredBunAot && !configuredBunAot.includes('${arch}')) {
    const resolved = resolve(configuredBunAot)
    const hasBothMacSlices =
      existsSync(resolved) &&
      lstatSync(resolved).isDirectory() &&
      existsSync(join(resolved, 'orca-runtime-darwin-x64')) &&
      existsSync(join(resolved, 'orca-runtime-darwin-arm64'))
    if (!hasBothMacSlices && (hostArch === 'x64' || hostArch === 'arm64')) {
      args.push('dmg', 'zip', `--${hostArch}`)
    }
  }
  args.push(...extraArgs)
  return args
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename)) {
  const identity = getLocalBuildIdentity()
  const version = process.env.ORCA_LOCAL_BUILD_VERSION?.trim() || identity.version
  console.log(`[build:mac] local update version ${version}`)
  const passedArgs = process.argv.slice(2)
  const extraArgs = passedArgs.length > 0 ? passedArgs : ['dmg', 'zip', '--arm64']
  execFileSync(
    process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm',
    buildMacLocalElectronBuilderArgs({ extraArgs }),
    {
      env: {
        ...process.env,
        CSC_IDENTITY_AUTO_DISCOVERY: process.env.CSC_IDENTITY_AUTO_DISCOVERY ?? 'false',
        ORCA_BUILD_COMMIT: process.env.ORCA_BUILD_COMMIT?.trim() || identity.commit,
        ORCA_LOCAL_BUILD_VERSION: version
      },
      stdio: 'inherit'
    }
  )

  if (process.platform === 'darwin') {
    const signingIdentity = findLocalSigningIdentity()
    if (signingIdentity) {
      const distDir = resolve('dist')
      if (existsSync(distDir)) {
        const dmgFiles = readdirSync(distDir).filter((file) => {
          return file.endsWith('.dmg')
        })
        for (const dmg of dmgFiles) {
          const dmgPath = resolve(distDir, dmg)
          console.log(`[build:mac] sealing dmg signature: ${dmg} with ${signingIdentity}`)
          execFileSync(
            'codesign',
            ['--force', '--sign', signingIdentity, '--timestamp=none', dmgPath],
            { stdio: 'inherit' }
          )
        }
      }
    }
  }
}
