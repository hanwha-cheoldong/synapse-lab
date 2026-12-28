import { createHash } from 'node:crypto'

/** Names the connected folder, so an edit cannot land in one chosen afterwards. */
export function wikiRootKey(rootPath: string): string {
  return createHash('sha256').update(rootPath).digest('hex').slice(0, 16)
}

/** null for bytes that saving as UTF-8 would not reproduce. A byte order mark is kept. */
export function decodeUtf8Exactly(bytes: Uint8Array): string | null {
  try {
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes)
  } catch {
    return null
  }
}
