// No imports: the renderer and phone bundle this without the YAML parser.
export const PREFERRED_REPO_CONFIG_FILE_NAME = 'synapse-lab.yaml'
/** Also what hosts that name no file read: they predate synapse-lab.yaml. */
export const LEGACY_REPO_CONFIG_FILE_NAME = 'orca.yaml'

/** Read order. The first present file wins whole: no merging, and a broken one is never skipped. */
export const REPO_CONFIG_FILE_NAMES = [
  PREFERRED_REPO_CONFIG_FILE_NAME,
  LEGACY_REPO_CONFIG_FILE_NAME
] as const

export type RepoConfigFileName = (typeof REPO_CONFIG_FILE_NAMES)[number]

export function selectRepoConfigFileName(
  isPresent: (fileName: RepoConfigFileName) => boolean
): RepoConfigFileName | null {
  return REPO_CONFIG_FILE_NAMES.find(isPresent) ?? null
}

export function isRepoConfigFileName(value: unknown): value is RepoConfigFileName {
  return REPO_CONFIG_FILE_NAMES.some((fileName) => fileName === value)
}

/** The name to show for config a host reported. */
export function reportedRepoConfigFileName(value: unknown): RepoConfigFileName {
  return isRepoConfigFileName(value) ? value : LEGACY_REPO_CONFIG_FILE_NAME
}
