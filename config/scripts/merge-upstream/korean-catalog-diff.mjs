import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { hasHangul } from './brand-transforms.mjs'

export const CATALOG_DIRS = ['src/renderer/src/i18n/locales', 'mobile/src/i18n/locales']

export function flattenCatalog(value, prefix = '', out = new Map()) {
  for (const [key, child] of Object.entries(value)) {
    const full = prefix ? `${prefix}.${key}` : key
    if (child && typeof child === 'object') {
      flattenCatalog(child, full, out)
    } else {
      out.set(full, child)
    }
  }
  return out
}

export function setCatalogPath(catalog, dottedKey, value) {
  const parts = dottedKey.split('.')
  let node = catalog
  for (const part of parts.slice(0, -1)) {
    node = node[part]
  }
  node[parts.at(-1)] = value
}

export const readLocalCatalog = (root, dir, locale) =>
  JSON.parse(readFileSync(path.join(root, dir, `${locale}.json`), 'utf8'))

export function readRefCatalog(root, ref, dir, locale) {
  const text = execFileSync('git', ['show', `${ref}:${dir}/${locale}.json`], {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 1 << 28
  })
  return JSON.parse(text)
}

/** Keys the upstream ref translated into Korean that this tree still shows in English. */
export function findUntranslatedUpstreamKeys(root, ref, dir) {
  const ours = flattenCatalog(readLocalCatalog(root, dir, 'ko'))
  const upstream = flattenCatalog(readRefCatalog(root, ref, dir, 'ko'))
  return [...ours]
    .filter(([key, value]) => {
      const translated = upstream.get(key)
      return typeof translated === 'string' && hasHangul(translated) && !hasHangul(String(value))
    })
    .map(([key]) => key)
}
