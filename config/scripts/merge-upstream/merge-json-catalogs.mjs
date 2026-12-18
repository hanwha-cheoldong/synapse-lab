#!/usr/bin/env node
// Per-key 3-way merge of conflicted JSON locale catalogs, reading the :1/:2/:3 index stages.
// Usage: node merge-json-catalogs.mjs [--log <file>] <catalog.json>...
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { brandEnglish, countOrca } from './brand-transforms.mjs'

const args = process.argv.slice(2)
const logIndex = args.indexOf('--log')
const logPath = logIndex !== -1 ? args.splice(logIndex, 2)[1] : null
const files = args

const show = (stage, file) => {
  try {
    return JSON.parse(
      execFileSync('git', ['show', `:${stage}:${file}`], { encoding: 'utf8', maxBuffer: 1 << 28 })
    )
  } catch {
    return undefined
  }
}
const isObject = (value) => value && typeof value === 'object' && !Array.isArray(value)
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const notes = []

function brandFromTheirs(value, oursValue) {
  if (typeof value === 'string') {
    return countOrca(value) > countOrca(oursValue) ? brandEnglish(value) : value
  }
  if (isObject(value)) {
    return Object.fromEntries(
      Object.entries(value).map(([key, child]) => [
        key,
        brandFromTheirs(child, isObject(oursValue) ? oursValue[key] : undefined)
      ])
    )
  }
  return value
}

function mergeObjects(base, ours, theirs, path) {
  const baseObject = isObject(base) ? base : {}
  const keys = Object.keys(theirs)
  const oursKeys = Object.keys(ours)
  oursKeys.forEach((key, index) => {
    if (keys.includes(key) || key in baseObject) {
      return
    }
    let previous = index - 1
    while (previous >= 0 && !keys.includes(oursKeys[previous])) {
      previous--
    }
    keys.splice(previous >= 0 ? keys.indexOf(oursKeys[previous]) + 1 : 0, 0, key)
  })
  const out = {}
  for (const key of keys) {
    const inOurs = key in ours
    const inTheirs = key in theirs
    const inBase = key in baseObject
    if (inOurs && !inTheirs) {
      if (inBase) {
        if (!same(ours[key], baseObject[key])) {
          notes.push(`DROP(upstream deleted, ours changed) ${path}.${key}`)
        }
        continue
      }
      out[key] = ours[key]
    } else if (!inOurs && inTheirs) {
      if (!inBase) {
        out[key] = brandFromTheirs(theirs[key], undefined)
      }
    } else {
      const merged = mergeValues(baseObject[key], ours[key], theirs[key], `${path}.${key}`)
      if (merged !== undefined) {
        out[key] = merged
      }
    }
  }
  return out
}

function mergeValues(base, ours, theirs, path) {
  if (isObject(ours) && isObject(theirs)) {
    return mergeObjects(base, ours, theirs, path)
  }
  if (same(ours, theirs)) {
    return ours
  }
  if (same(ours, base)) {
    return brandFromTheirs(theirs, ours)
  }
  if (same(theirs, base)) {
    return ours
  }
  if (typeof base === 'string' && ours === brandEnglish(base) && typeof theirs === 'string') {
    return brandEnglish(theirs)
  }
  notes.push(
    `KEEP-OURS ${path}\n    ours:   ${JSON.stringify(ours)}\n    theirs: ${JSON.stringify(theirs)}`
  )
  return ours
}

for (const file of files) {
  const before = notes.length
  const merged = mergeValues(show(1, file), show(2, file), show(3, file), file)
  writeFileSync(file, `${JSON.stringify(merged, null, 2)}\n`)
  console.error(`${file}: ${notes.length - before} notes`)
}
if (logPath) {
  writeFileSync(logPath, `${notes.join('\n')}\n`)
}
