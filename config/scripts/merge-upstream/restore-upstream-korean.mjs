#!/usr/bin/env node
// Copies the upstream Korean translation over keys this fork still shows in English, then re-applies
// the Synapse Lab / CoBot wording where this fork's English copy differs from upstream's.
// Usage: node restore-upstream-korean.mjs [--ref origin/orca]
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { brandKorean, cobotKorean, countOrca } from './brand-transforms.mjs'
import {
  CATALOG_DIRS,
  findUntranslatedUpstreamKeys,
  flattenCatalog,
  readLocalCatalog,
  readRefCatalog,
  setCatalogPath
} from './korean-catalog-diff.mjs'

const refIndex = process.argv.indexOf('--ref')
const ref = refIndex !== -1 ? process.argv[refIndex + 1] : 'origin/orca'
const root = process.cwd()

for (const dir of CATALOG_DIRS) {
  const ko = readLocalCatalog(root, dir, 'ko')
  const ourEnglish = flattenCatalog(readLocalCatalog(root, dir, 'en'))
  const upstreamEnglish = flattenCatalog(readRefCatalog(root, ref, dir, 'en'))
  const upstreamKorean = flattenCatalog(readRefCatalog(root, ref, dir, 'ko'))
  const keys = findUntranslatedUpstreamKeys(root, ref, dir)
  for (const key of keys) {
    let value = upstreamKorean.get(key)
    const english = ourEnglish.get(key) ?? ''
    if (english !== upstreamEnglish.get(key)) {
      if (countOrca(upstreamEnglish.get(key)) > countOrca(english)) {
        value = brandKorean(value)
      }
      if (/CoBot/.test(english) && !/CoBot/.test(upstreamEnglish.get(key) ?? '')) {
        value = cobotKorean(value)
      }
    }
    setCatalogPath(ko, key, value)
  }
  writeFileSync(path.join(root, dir, 'ko.json'), `${JSON.stringify(ko, null, 2)}\n`)
  console.log(`${dir}: restored ${keys.length} Korean entries from ${ref}`)
}
