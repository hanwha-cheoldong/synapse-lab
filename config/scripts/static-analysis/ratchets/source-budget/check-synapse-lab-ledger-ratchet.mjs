import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { pathToFileURL } from 'node:url'

// Fails when a Synapse Lab feature in the ledger loses its file, phrase, or value (e.g. after an upstream merge).
const LEDGER_PATH = 'config/synapse-lab-ledger/ledger.json'
const LEDGER_DOC_PATH = 'docs/SYNAPSE_LAB_FEATURE_LEDGER.md'

function readJsonValue(data, dottedPath) {
  return dottedPath.split('.').reduce((node, key) => (node == null ? undefined : node[key]), data)
}

function evaluateCheck(root, check) {
  const absPath = path.join(root, check.file)
  if (check.type === 'file-absent') {
    return existsSync(absPath) ? `forbidden file ${check.file} exists` : null
  }
  if (!existsSync(absPath)) {
    return `missing file ${check.file}`
  }
  if (check.type === 'file-exists') {
    return null
  }
  if (check.type === 'file-sha256') {
    const actual = createHash('sha256').update(readFileSync(absPath)).digest('hex')
    return actual === check.sha256
      ? null
      : `${check.file} sha256 is ${actual}, expected ${check.sha256}`
  }
  const content = readFileSync(absPath, 'utf8')
  if (check.type === 'contains') {
    return content.includes(check.text) ? null : `${check.file} no longer contains "${check.text}"`
  }
  if (check.type === 'not-contains') {
    return content.includes(check.text) ? `${check.file} contains forbidden "${check.text}"` : null
  }
  if (check.type === 'json-value') {
    const actual = readJsonValue(JSON.parse(content), check.path)
    return actual === check.value
      ? null
      : `${check.file} ${check.path} is ${JSON.stringify(actual)}, expected ${JSON.stringify(check.value)}`
  }
  return `unknown check type "${check.type}" for ${check.file}`
}

export function evaluateLedger(root, ledger, docText = null) {
  const failures = []
  for (const feature of ledger.features) {
    if (feature.checks.length === 0) {
      failures.push(`${feature.id} ${feature.title}: no checks defined`)
    }
    for (const check of feature.checks) {
      const problem = evaluateCheck(root, check)
      if (problem) {
        failures.push(`${feature.id} ${feature.title}: ${problem}`)
      }
    }
    for (const testFile of feature.tests ?? []) {
      if (!existsSync(path.join(root, testFile))) {
        failures.push(`${feature.id} ${feature.title}: missing pinned test ${testFile}`)
      }
    }
    if (docText !== null && !new RegExp(`^\\|\\s*${feature.id}\\s*\\|`, 'm').test(docText)) {
      failures.push(`${feature.id}: not listed in ${LEDGER_DOC_PATH}`)
    }
  }
  return failures
}

export function main(root = process.cwd()) {
  const ledger = JSON.parse(readFileSync(path.join(root, LEDGER_PATH), 'utf8'))
  const docText = readFileSync(path.join(root, LEDGER_DOC_PATH), 'utf8')
  const failures = evaluateLedger(root, ledger, docText)
  if (failures.length > 0) {
    console.error(
      `Synapse Lab feature ledger failed (a fork feature was dropped or changed; restore it or update ${LEDGER_PATH}):\n${failures.map((f) => `  - ${f}`).join('\n')}`
    )
    return 1
  }
  console.log(`Synapse Lab feature ledger passed (${ledger.features.length} features).`)
  return 0
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exit(main(process.cwd()))
}
