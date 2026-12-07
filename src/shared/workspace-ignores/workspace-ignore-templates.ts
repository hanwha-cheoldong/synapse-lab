export const WORKSPACE_IGNORE_FILES = [
  '.antigravityignore',
  '.claudeignore',
  '.cursorignore'
] as const

export type WorkspaceIgnoreFileName = (typeof WORKSPACE_IGNORE_FILES)[number]

export type WorkspaceStack = 'common' | 'js' | 'android' | 'ios'

const STACK_PATTERNS: Record<WorkspaceStack, readonly string[]> = {
  common: ['*.log', '*.snap'],
  js: [
    'node_modules/',
    'dist/',
    'dist-electron/',
    'build/',
    'out/',
    'release/',
    '.next/',
    '.vite/',
    '.turbo/',
    'coverage/',
    'playwright-report/',
    'test-results/',
    '*.asar',
    '*.min.js',
    '*.map',
    'package-lock.json',
    'pnpm-lock.yaml',
    'yarn.lock'
  ],
  android: ['.gradle/', 'build/', '*/build/', '.cxx/', '*.apk', '*.aab', '*.dex'],
  ios: [
    'DerivedData/',
    '.build/',
    'Pods/',
    'Carthage/',
    'xcuserdata/',
    '*.ipa',
    '*.dSYM*',
    '*.xcframework'
  ]
}

const JS_MARKERS = new Set([
  'package.json',
  'pnpm-workspace.yaml',
  'tsconfig.json',
  'yarn.lock',
  'pnpm-lock.yaml',
  'package-lock.json'
])

const ANDROID_MARKERS = new Set([
  'build.gradle',
  'build.gradle.kts',
  'settings.gradle',
  'settings.gradle.kts',
  'gradlew',
  'AndroidManifest.xml'
])

const IOS_MARKERS = new Set(['Package.swift', 'Podfile', 'Podfile.lock'])

export const STACK_SCAN_SKIP_DIRS = new Set([
  '.git',
  'node_modules',
  'dist',
  'dist-electron',
  'out',
  'release',
  'build',
  '.gradle',
  'Pods',
  'DerivedData',
  '.next',
  '.vite',
  '.turbo',
  'coverage',
  '.cxx',
  'Carthage'
])

function hasIosSuffix(name: string): boolean {
  return name.endsWith('.xcodeproj') || name.endsWith('.xcworkspace')
}

export function detectWorkspaceStacksFromEntries(
  rootEntries: readonly string[],
  subEntries: readonly (readonly string[])[] = []
): WorkspaceStack[] {
  const detected = new Set<WorkspaceStack>(['common'])
  const allEntries = [...rootEntries, ...subEntries.flat()]

  for (const name of allEntries) {
    if (JS_MARKERS.has(name)) {
      detected.add('js')
    }
    if (ANDROID_MARKERS.has(name)) {
      detected.add('android')
    }
    if (IOS_MARKERS.has(name) || hasIosSuffix(name)) {
      detected.add('ios')
    }
  }

  return (['common', 'js', 'android', 'ios'] as const).filter((stack) => detected.has(stack))
}

export function buildIgnoreFileContent(stacks: readonly WorkspaceStack[]): string {
  const seen = new Set<string>()
  const lines: string[] = []
  const ordered: WorkspaceStack[] = stacks.includes('common') ? [...stacks] : ['common', ...stacks]

  for (const stack of ordered) {
    for (const pattern of STACK_PATTERNS[stack]) {
      if (!seen.has(pattern)) {
        seen.add(pattern)
        lines.push(pattern)
      }
    }
  }

  return `${lines.join('\n')}\n`
}
