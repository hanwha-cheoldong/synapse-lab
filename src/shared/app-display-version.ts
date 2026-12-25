export const SYNAPSE_LAB_VERSION = '0.1.16'

// Legacy 2-part `0.1` prefix from pre-SemVer builds normalizes to 3-part SemVer `0.1.0` for other builds.
const LEGACY_TWO_PART_PREFIX = /^0\.1-(\d+\.\d+\.\d+.*)$/
const SEMVER_PREFIX = /^(\d+\.\d+\.\d+)-(\d+\.\d+\.\d+.*)$/

export type ParsedSynapseLabPrefixedVersion = {
  synapseLabVersion: string
  orcaVersion: string
}

export type TargetDisplayVersion = {
  brand: 'Synapse Lab' | 'Orca'
  version: string
  fullLabel: string
}

export type SplitSynapseLabDisplayVersion = {
  core: string
  suffix: string
  full: string
}

/** Parses `<synapseLabVersion>-<orcaVersion>` from a build version string, returning null for unprefixed Orca versions. */
export function parseSynapseLabPrefixedVersion(
  rawVersion: string
): ParsedSynapseLabPrefixedVersion | null {
  const trimmed = rawVersion.trim()
  const legacyMatch = LEGACY_TWO_PART_PREFIX.exec(trimmed)
  if (legacyMatch) {
    return { synapseLabVersion: '0.1.0', orcaVersion: legacyMatch[1] }
  }
  const semverMatch = SEMVER_PREFIX.exec(trimmed)
  if (semverMatch) {
    return { synapseLabVersion: semverMatch[1], orcaVersion: semverMatch[2] }
  }
  return null
}

/**
 * Formats the user-facing running Synapse Lab version alongside the underlying Orca version.
 * Internal comparisons and updater/daemon protocols continue using raw `app.getVersion()`.
 */
export function formatSynapseLabDisplayVersion(
  orcaVersion: string,
  currentSynapseLabVersion: string = SYNAPSE_LAB_VERSION
): string {
  const trimmed = orcaVersion.trim()
  if (!trimmed || trimmed === currentSynapseLabVersion || trimmed === '0.1') {
    return currentSynapseLabVersion
  }
  const prefixed = parseSynapseLabPrefixedVersion(trimmed)
  const underlying = prefixed ? prefixed.orcaVersion : trimmed
  return `${currentSynapseLabVersion} (Orca ${underlying})`
}

/** Splits the running display version so narrow cards keep `Synapse Lab <A>` whole (`shrink-0`) and truncate the `(Orca ...)` tail with a full `title`. */
export function splitSynapseLabDisplayVersion(
  rawVersion: string | null,
  currentSynapseLabVersion: string = SYNAPSE_LAB_VERSION
): SplitSynapseLabDisplayVersion {
  if (!rawVersion || !rawVersion.trim()) {
    return { core: '…', suffix: '', full: '…' }
  }
  const full = formatSynapseLabDisplayVersion(rawVersion, currentSynapseLabVersion)
  const markerIndex = full.indexOf(' (Orca ')
  if (markerIndex === -1) {
    return { core: full, suffix: '', full }
  }
  return {
    core: full.slice(0, markerIndex),
    suffix: full.slice(markerIndex),
    full
  }
}

/** Formats a non-running build (update target, remote server, picker entry) preserving its own Synapse Lab prefix or labeling unprefixed builds as `Orca <version>`. */
export function formatTargetDisplayVersion(rawVersion: string): TargetDisplayVersion {
  const trimmed = rawVersion.trim()
  const prefixed = parseSynapseLabPrefixedVersion(trimmed)
  if (prefixed) {
    const version = `${prefixed.synapseLabVersion} (Orca ${prefixed.orcaVersion})`
    return { brand: 'Synapse Lab', version, fullLabel: `Synapse Lab ${version}` }
  }
  return { brand: 'Orca', version: trimmed, fullLabel: `Orca ${trimmed}` }
}
