import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { pathToFileURL } from 'node:url'

// Fails when a change adds user-facing "Orca" wording (locale values, UI copy); increases only, existing lines are untouched.
// Not checked: CLI names, ORCA_* env, orca:// scheme, ~/.orca, IPC/socket names, package/module/i18n key names, identifiers.
const ORCA_WORD_RE = /\bOrca\b/
const ALLOWLIST_PATH = 'config/synapse-lab-ledger/orca-string-allowlist.json'
const LOCALE_JSON_RE =
  /^(src\/renderer\/src\/i18n\/(locales\/[^/]+|en-runtime-required)\.json|mobile\/src\/i18n\/locales\/[^/]+\.json)$/
const UI_COPY_RE = /^((src\/renderer\/src|mobile\/src)\/.+\.tsx|src\/main\/(menu|tray)\/.+\.ts)$/
const NOT_UI_COPY_RE = /\.(test|spec|fixture)\.(tsx?|mjs)$/
const UI_PATHSPECS = [
  'src/renderer/src/**/*.tsx',
  'mobile/src/**/*.tsx',
  'src/main/menu/**/*.ts',
  'src/main/tray/**/*.ts'
]

const countOrca = (text) => text.match(/\bOrca\b/g)?.length ?? 0

function collectStrings(node, keyPath, out) {
  if (typeof node === 'string') {
    out.set(keyPath, node)
  } else if (node && typeof node === 'object') {
    for (const [key, value] of Object.entries(node)) {
      collectStrings(value, keyPath ? `${keyPath}.${key}` : key, out)
    }
  }
  return out
}

export function findNewLocaleOrca(file, baseText, headText) {
  const base = baseText === null ? new Map() : collectStrings(JSON.parse(baseText), '', new Map())
  const head = collectStrings(JSON.parse(headText), '', new Map())
  const found = []
  for (const [key, value] of head) {
    if (countOrca(value) > countOrca(base.get(key) ?? '')) {
      found.push({ file, where: key, text: value })
    }
  }
  return found
}

function isComment(trimmed) {
  return /^(\/\/|\*|\/\*|\{\/\*)/.test(trimmed)
}

function showsAsCopy(line) {
  const trimmed = line.trim()
  if (isComment(trimmed) || /^(import|export)\b.*\bfrom\b/.test(trimmed)) {
    return false
  }
  const code = trimmed.replace(/\s\/\/\s.*$/, '')
  if (!ORCA_WORD_RE.test(code)) {
    return false
  }
  return (
    /(['"`])[^'"`]*\bOrca\b[^'"`]*\1/.test(code) ||
    /[>}][^<>{}]*\bOrca\b/.test(code) ||
    /^[A-Za-z][^(){};=]*\bOrca\b/.test(code)
  )
}

export function findNewUiCopyOrca(file, addedLines) {
  return addedLines
    .filter(showsAsCopy)
    .map((line) => ({ file, where: 'added line', text: line.trim() }))
}

export function parseAddedLinesByFile(diffText) {
  const byFile = new Map()
  let current = null
  for (const line of diffText.split('\n')) {
    if (line.startsWith('+++ ')) {
      current = line === '+++ /dev/null' ? null : line.slice(6)
      if (current && !byFile.has(current)) {
        byFile.set(current, [])
      }
    } else if (current && line.startsWith('+')) {
      byFile.get(current).push(line.slice(1))
    }
  }
  return byFile
}

export function applyAllowlist(violations, entries) {
  return violations.filter(
    (v) => !entries.some((e) => e.file === v.file && v.text.includes(e.contains))
  )
}

function git(root, args) {
  return execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 })
}

function gitOk(root, args) {
  try {
    return git(root, args).trim()
  } catch {
    return null
  }
}

export function resolveBase(root, env = process.env) {
  if (env.SYNAPSE_LAB_ORCA_CHECK_BASE) {
    return env.SYNAPSE_LAB_ORCA_CHECK_BASE
  }
  // A PR checkout is a merge commit; its first parent is the base branch tip.
  if (env.GITHUB_EVENT_NAME === 'pull_request') {
    const parents = git(root, ['rev-list', '--parents', '-n', '1', 'HEAD']).trim().split(/\s+/)
    if (parents.length >= 3) {
      return parents[1]
    }
  }
  return gitOk(root, ['merge-base', 'HEAD', 'origin/merge'])
}

export function main(root = process.cwd()) {
  const base = resolveBase(root)
  if (!base) {
    console.log('Synapse Lab new Orca strings skipped: no diff base (origin/merge not available).')
    return 0
  }
  const allowlist = JSON.parse(readFileSync(path.join(root, ALLOWLIST_PATH), 'utf8')).entries
  const missingReason = allowlist.filter((e) => !e.file || !e.contains || !e.reason)
  if (missingReason.length > 0) {
    console.error(`${ALLOWLIST_PATH}: every entry needs file, contains, and reason.`)
    return 1
  }

  const changed = git(root, ['diff', '--name-only', '--no-renames', '--diff-filter=ACM', base])
    .split('\n')
    .filter(Boolean)
  const violations = []
  for (const file of changed.filter((f) => LOCALE_JSON_RE.test(f))) {
    const headPath = path.join(root, file)
    if (!existsSync(headPath)) {
      continue
    }
    const baseText = gitOk(root, ['show', `${base}:${file}`])
    violations.push(...findNewLocaleOrca(file, baseText, readFileSync(headPath, 'utf8')))
  }
  if (changed.some((f) => UI_COPY_RE.test(f) && !NOT_UI_COPY_RE.test(f))) {
    const diff = git(root, [
      'diff',
      '-U0',
      '--no-renames',
      '--no-color',
      base,
      '--',
      ...UI_PATHSPECS
    ])
    for (const [file, lines] of parseAddedLinesByFile(diff)) {
      if (UI_COPY_RE.test(file) && !NOT_UI_COPY_RE.test(file)) {
        violations.push(...findNewUiCopyOrca(file, lines))
      }
    }
  }

  const remaining = applyAllowlist(violations, allowlist)
  if (remaining.length > 0) {
    console.error(
      `Synapse Lab new Orca strings failed: on-screen wording must say "Synapse Lab" (base ${base.slice(0, 12)}):\n${remaining
        .map((v) => `  - ${v.file} [${v.where}]: ${v.text}`)
        .join(
          '\n'
        )}\nReplace Orca with Synapse Lab, or add an allowlist entry with a reason in ${ALLOWLIST_PATH}.`
    )
    return 1
  }
  console.log(
    `Synapse Lab new Orca strings passed (${changed.length} changed files since ${base.slice(0, 12)}).`
  )
  return 0
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exit(main(process.cwd()))
}
