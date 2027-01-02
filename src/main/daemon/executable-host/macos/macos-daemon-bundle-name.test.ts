import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createRequire } from 'node:module'
import { describe, expect, it } from 'vitest'
import { MAC_TERMINAL_HOST_BUNDLE, MAC_TERMINAL_HOST_EXECUTABLE } from './macos-daemon-bundle-names'
import { macDaemonJobLabel } from './macos-daemon-job-label'

const require = createRequire(import.meta.url)
const root = process.cwd()

const read = (path: string): string => readFileSync(join(root, path), 'utf8')

function readHostNameFromBuildScript(): string {
  const loaded: unknown = require(
    join(root, 'config/scripts/macos/terminal-host-bundle/macos-terminal-host-bundle.cjs')
  )
  if (
    typeof loaded !== 'object' ||
    loaded === null ||
    !('MAC_TERMINAL_HOST_NAME' in loaded) ||
    typeof loaded.MAC_TERMINAL_HOST_NAME !== 'string'
  ) {
    throw new Error(
      'Expected MAC_TERMINAL_HOST_NAME string export in macos-terminal-host-bundle.cjs'
    )
  }
  return loaded.MAC_TERMINAL_HOST_NAME
}

// Why: a helper bundle rename breaks launchd proof, provider spawn, and notarization if any caller keeps the old name.
describe('macOS daemon helper bundle name consistency', () => {
  const MAC_TERMINAL_HOST_NAME = readHostNameFromBuildScript()

  it('matches the build script bundle and executable name', () => {
    expect(MAC_TERMINAL_HOST_BUNDLE).toBe(`${MAC_TERMINAL_HOST_NAME}.app`)
    expect(MAC_TERMINAL_HOST_EXECUTABLE).toBe(MAC_TERMINAL_HOST_NAME)
  })

  it.each([
    '.github/workflows/publish-mac-daemon-jit-runtime.yml',
    'config/scripts/runtime-verification/macos-launchd-daemon/helper-copy-timing.mjs',
    'config/scripts/runtime-verification/macos-launchd-daemon/jit-proof-assets.mjs',
    'config/scripts/runtime-verification/macos-launchd-daemon/launchd-privacy-proof.ts',
    'config/scripts/runtime-verification/macos-launchd-daemon/macos-process-inspection.ts',
    'config/scripts/runtime-verification/macos-launchd-daemon/run-launchd-daemon-proof.mjs',
    'src/main/daemon/daemon-entry.ts',
    'src/main/daemon/daemon-relay-entry.ts'
  ])('%s does not hardcode the legacy Orca Agents name', (file) => {
    expect(read(file)).not.toContain('Orca Agents')
  })

  it.each([
    '.github/workflows/publish-mac-daemon-jit-runtime.yml',
    'config/scripts/runtime-verification/macos-launchd-daemon/helper-copy-timing.mjs',
    'config/scripts/runtime-verification/macos-launchd-daemon/jit-proof-assets.mjs',
    'config/scripts/runtime-verification/macos-launchd-daemon/launchd-privacy-proof.ts',
    'config/scripts/runtime-verification/macos-launchd-daemon/macos-process-inspection.ts',
    'config/scripts/runtime-verification/macos-launchd-daemon/run-launchd-daemon-proof.mjs'
  ])('%s references the current helper name', (file) => {
    expect(read(file)).toContain(MAC_TERMINAL_HOST_NAME)
  })

  it.each(['src/main/daemon/daemon-entry.ts', 'src/main/daemon/daemon-relay-entry.ts'])(
    '%s derives the helper path from zero-dependency macos-daemon-bundle-names constants',
    (file) => {
      const content = read(file)
      expect(content).toContain('MAC_TERMINAL_HOST_BUNDLE')
      expect(content).toContain('MAC_TERMINAL_HOST_EXECUTABLE')
      expect(content).toContain('macos-daemon-bundle-names')
      expect(content).not.toMatch(/from\s+['"]\.\/executable-host\/macos\/macos-daemon-bundle['"]/)
    }
  )

  it('keeps legacy Orca Agents.app recognition only in retirement cleanup', () => {
    expect(
      read('src/main/daemon/executable-host/macos/macos-daemon-bundle-retirement.ts')
    ).toContain("'Orca Agents.app'")
  })

  it('matches the launchd job label prefix between app registration and proof check', () => {
    const label = macDaemonJobLabel('/tmp/synapse-lab-profile', 1)
    const prefix = label.slice(0, label.indexOf('.terminal.') + '.terminal.'.length)
    const proof = read(
      'config/scripts/runtime-verification/macos-launchd-daemon/launchd-proof-app.ts'
    )
    expect(prefix).toBe('com.hanwha.synapselab.terminal.')
    expect(proof).toContain(`startsWith('${prefix}')`)
    expect(proof).not.toContain('com.stablyai.orca.terminal.')
  })
})
