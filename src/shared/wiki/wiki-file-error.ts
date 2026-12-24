export type WikiFileErrorCode = 'invalid-path' | 'outside-wiki' | 'not-found' | 'changed-externally'

export class WikiFileError extends Error {
  constructor(
    readonly code: WikiFileErrorCode,
    /** Wiki-relative, so messages carry no absolute path. */
    readonly path: string
  ) {
    super(`Wiki file error (${code}): ${path}`)
    this.name = 'WikiFileError'
  }
}
