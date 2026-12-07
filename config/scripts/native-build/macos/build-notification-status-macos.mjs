#!/usr/bin/env node
// Embed target CFBundleIdentifier in __TEXT,__info_plist so later release/ad-hoc codesign preserves the identifier macOS uses for notification records (native/notification-status-macos/main.swift).
import { execFileSync } from 'node:child_process'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

const repoRoot = path.resolve(import.meta.dirname, '../../../..')
const sourcePath = path.join(repoRoot, 'native', 'notification-status-macos', 'main.swift')
const defaultOutputPath = path.join(
  repoRoot,
  'native',
  'notification-status-macos',
  '.build',
  'release',
  'orca-notification-status'
)

if (process.platform !== 'darwin') {
  process.exit(0)
}

const args = process.argv.slice(2)
const bundleId = readArg('--bundle-id') ?? 'com.hanwha.synapselab'
const outputPath = readArg('--output') ?? defaultOutputPath
// Distributed apps are arm64 only; --single-arch keeps from-source dev runs on the host.
const singleArch = args.includes('--single-arch')

const workDir = path.join(tmpdir(), `orca-notification-status-${process.pid}`)
mkdirSync(workDir, { recursive: true })
try {
  const plistPath = path.join(workDir, 'Info.plist')
  writeFileSync(plistPath, embeddedInfoPlist(bundleId), 'utf8')
  const triple =
    singleArch && process.arch !== 'arm64' ? 'x86_64-apple-macosx' : 'arm64-apple-macosx'
  const built = path.join(workDir, `orca-notification-status-${triple}`)
  execFileSync(
    'swiftc',
    [
      '-O',
      sourcePath,
      '-target',
      triple.replace('-apple-macosx', '-apple-macosx11.0'),
      '-o',
      built,
      '-Xlinker',
      '-sectcreate',
      '-Xlinker',
      '__TEXT',
      '-Xlinker',
      '__info_plist',
      '-Xlinker',
      plistPath
    ],
    { stdio: 'inherit' }
  )
  mkdirSync(path.dirname(outputPath), { recursive: true })
  execFileSync('cp', [built, outputPath])
  execFileSync('chmod', ['755', outputPath])
} finally {
  rmSync(workDir, { recursive: true, force: true })
}

function readArg(name) {
  const index = args.indexOf(name)
  return index !== -1 ? args[index + 1] : undefined
}

function embeddedInfoPlist(identifier) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleIdentifier</key>
  <string>${identifier}</string>
  <key>CFBundleName</key>
  <string>orca-notification-status</string>
</dict>
</plist>
`
}
