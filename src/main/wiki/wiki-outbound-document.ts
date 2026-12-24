import { readFile } from 'node:fs/promises'
import { errnoCodeOrUnknown } from '../../shared/errors/errno-code'
import { WikiFileError } from '../../shared/wiki/wiki-file-error'
import { redactWikiDocumentForSending } from '../../shared/wiki/wiki-outbound-redaction'
import { isWikiPathSendable, normalizeWikiPath } from '../../shared/wiki/wiki-path-rules'
import type { WikiSendSelection } from '../../shared/wiki/wiki-path-rules'
import { resolveWikiPath } from './wiki-path-resolution'

/** Both the name asked for and the file it really is must be included. */
async function sendableDiskPath(
  root: string,
  path: string,
  selection: WikiSendSelection
): Promise<string | null> {
  if (!isWikiPathSendable(path, selection)) {
    return null
  }
  try {
    const resolved = await resolveWikiPath(root, path)
    return resolved.exists && isWikiPathSendable(resolved.realRelativePath, selection)
      ? resolved.diskPath
      : null
  } catch (error) {
    // A link out of the wiki, or a path running through a file, is simply not included.
    if (error instanceof WikiFileError || errnoCodeOrUnknown(error) === 'ENOTDIR') {
      return null
    }
    throw error
  }
}

/** The only way a wiki document is prepared for an external AI. null means do not send. */
export async function readWikiDocumentForSending(
  root: string,
  path: string,
  selection: WikiSendSelection
): Promise<{ path: string; content: string } | null> {
  const diskPath = await sendableDiskPath(root, path, selection)
  const logical = normalizeWikiPath(path)
  if (!diskPath || !logical) {
    return null
  }
  const content = await readFile(diskPath, 'utf-8')
  // First pass collects the link targets, so only those are looked up on disk.
  const targets = new Set<string>()
  redactWikiDocumentForSending(content, logical, (target) => {
    targets.add(target)
    return false
  })
  const included = new Set<string>()
  for (const target of targets) {
    if (await sendableDiskPath(root, target, selection)) {
      included.add(target)
    }
  }
  return {
    path: logical,
    content: redactWikiDocumentForSending(content, logical, (target) => included.has(target))
  }
}
