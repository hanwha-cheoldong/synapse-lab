#!/usr/bin/env node
// Finds Korean strings that would show in English: keys the code uses but ko.json lacks, and keys
// upstream translated that this fork left in English. Exits 1 with --check when any exist.
// Usage: node audit-korean-english.mjs [--ref origin/orca] [--check] [--report <file>]
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import {
  CATALOG_DIRS,
  findUntranslatedUpstreamKeys,
  flattenCatalog,
  readLocalCatalog
} from './korean-catalog-diff.mjs'

const args = process.argv.slice(2)
const valueOf = (flag) => (args.includes(flag) ? args[args.indexOf(flag) + 1] : null)
const ref = valueOf('--ref') ?? 'origin/orca'
const reportPath = valueOf('--report')
const root = process.cwd()

const importFromRoot = (relative) => import(pathToFileURL(path.join(root, relative)).href)
const { collectLocalizationReferences } = await importFromRoot(
  'config/scripts/localization/catalog-validation/verify-localization-catalog.mjs'
)
const { LOCALIZATION_SURFACES } = await importFromRoot(
  'config/scripts/localization/catalog-validation/localization-surfaces.mjs'
)

const report = []
let problems = 0
for (const dir of CATALOG_DIRS) {
  const surface = Object.values(LOCALIZATION_SURFACES).find((entry) => entry.localesDir === dir)
  const koKeys = flattenCatalog(readLocalCatalog(root, dir, 'ko'))
  const references = surface ? await collectLocalizationReferences(root, surface.sourceRoots) : []
  const missing = [...new Set(references.map((reference) => reference.key))].filter(
    (key) => typeof key === 'string' && !koKeys.has(key)
  )
  const untranslated = findUntranslatedUpstreamKeys(root, ref, dir)
  problems += missing.length + untranslated.length
  console.log(
    `${dir}: ${missing.length} keys missing in ko.json, ${untranslated.length} keys English here but Korean upstream`
  )
  report.push(
    `## ${dir}`,
    '### missing in ko.json',
    ...missing,
    '### English here, Korean upstream',
    ...untranslated
  )
}
if (reportPath) {
  writeFileSync(reportPath, `${report.join('\n')}\n`)
}
if (problems > 0 && args.includes('--check')) {
  console.error(
    'Fix with: node config/scripts/merge-upstream/restore-upstream-korean.mjs, then translate the missing keys.'
  )
  process.exitCode = 1
}
