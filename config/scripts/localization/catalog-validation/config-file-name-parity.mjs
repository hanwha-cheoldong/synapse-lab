// Catalog copy must name the same repo config file as the source default and en.json. The extraction
// check can't see this: its brand normalization reads synapse-lab.yaml and orca.yaml as the same text.
const CONFIG_FILE_NAME_RE = /\b(?:synapse-lab|orca)\.yaml\b/gi

function namedConfigFiles(value) {
  const names = typeof value === 'string' ? (value.match(CONFIG_FILE_NAME_RE) ?? []) : []
  return [...new Set(names.map((name) => name.toLowerCase()))].sort().join(' + ') || '(none)'
}

/** Source defaults whose config file names differ from the en.json value that renders instead. */
export function collectSourceConfigFileNameDrift(references, enEntries) {
  return references
    .filter(
      ({ key, fallback }) =>
        typeof fallback === 'string' &&
        enEntries.has(key) &&
        namedConfigFiles(fallback) !== namedConfigFiles(enEntries.get(key))
    )
    .map(
      ({ filePath, line, key, fallback }) =>
        `${filePath}:${line} ${key}: source names ${namedConfigFiles(fallback)}, en.json names ${namedConfigFiles(enEntries.get(key))}`
    )
}

/** Translations whose config file names differ from en.json. */
export function collectLocaleConfigFileNameDrift(enEntries, localeEntries, localeFileName) {
  return [...localeEntries]
    .filter(
      ([key, value]) =>
        enEntries.has(key) && namedConfigFiles(value) !== namedConfigFiles(enEntries.get(key))
    )
    .map(
      ([key, value]) =>
        `${localeFileName} ${key}: names ${namedConfigFiles(value)}, en.json names ${namedConfigFiles(enEntries.get(key))}`
    )
}

export function reportConfigFileNameDrift(drift) {
  if (drift.length === 0) {
    return false
  }
  console.error('Localized copy names a different repo config file than its source.')
  console.error('')
  console.error(drift.slice(0, 40).join('\n'))
  if (drift.length > 40) {
    console.error(`...and ${drift.length - 40} more`)
  }
  return true
}
