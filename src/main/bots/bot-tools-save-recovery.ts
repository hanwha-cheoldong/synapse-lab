// Finishes a tools-file save that stopped half way, before the file is read: puts the moved-aside
// file back when nothing replaced it, and leaves no copy behind. Async so reads never block.
import { randomUUID } from 'node:crypto'
import { link, lstat, readdir, rename, rm, stat } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import { getGuardedOperationHeldPath } from '../filesystem/atomic-file-publication'
import { isHardLinkUnsupported } from '../filesystem/hard-link-unsupported-error'
import { botToolsPath } from './tools/bot-tools-path'

// A save takes milliseconds, so an older scratch file is left over even if its pid was reused.
const SAVE_STALE_MS = 60_000
const SCRATCH_SUFFIX = /^\.(\d+)\.[0-9a-f-]+\.(tmp|link-probe|recovering)$/

const codeOf = (error: unknown): unknown =>
  error instanceof Error && 'code' in error ? error.code : undefined

function isProcessAlive(pid: number): boolean {
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    return codeOf(error) === 'EPERM'
  }
}

/** Another process is saving right now. Ours never is: its saves don't yield to the event loop. */
async function isBeingSaved(path: string, pid: number): Promise<boolean> {
  if (pid === process.pid || !isProcessAlive(pid)) {
    return false
  }
  const modified = await stat(path).then(
    (stats) => stats.mtimeMs,
    () => 0
  )
  return Date.now() - modified < SAVE_STALE_MS
}

/** Publishes `source` as `target` unless a file is already there, then drops `source`. */
async function publishOrDrop(source: string, target: string): Promise<void> {
  try {
    await link(source, target)
  } catch (error) {
    if (codeOf(error) === 'ENOENT') {
      return
    }
    if (isHardLinkUnsupported(error)) {
      const taken = await lstat(target).then(
        () => true,
        () => false
      )
      if (!taken) {
        await rename(source, target)
      }
    } else if (codeOf(error) !== 'EEXIST') {
      throw error
    }
  }
  await rm(source, { force: true })
}

export async function recoverInterruptedBotToolsSave(folder: string): Promise<void> {
  const target = botToolsPath(folder)
  const dir = dirname(target)
  const name = basename(target)
  const heldPath = getGuardedOperationHeldPath(target)
  const names = await readdir(dir).catch((error: unknown): string[] => {
    if (codeOf(error) === 'ENOENT' || codeOf(error) === 'ENOTDIR') {
      return []
    }
    throw error
  })
  const scratch = names.flatMap((entry) => {
    const match = entry.startsWith(name) ? SCRATCH_SUFFIX.exec(entry.slice(name.length)) : null
    return match ? [{ path: join(dir, entry), pid: Number(match[1]), kind: match[2] }] : []
  })
  const held = names.includes(basename(heldPath))
  if (!held && scratch.length === 0) {
    return
  }
  for (const { path, pid, kind } of scratch) {
    if (kind !== 'recovering' && (await isBeingSaved(path, pid))) {
      return
    }
  }
  if (held) {
    // Claimed under a new name first, so a file another save moves aside later is never deleted.
    const claim = `${target}.${process.pid}.${randomUUID()}.recovering`
    const claimed = await rename(heldPath, claim).then(
      () => true,
      (error: unknown) => {
        if (codeOf(error) === 'ENOENT') {
          return false
        }
        throw error
      }
    )
    if (claimed) {
      await publishOrDrop(claim, target)
    }
  }
  for (const { path, kind } of scratch) {
    await (kind === 'recovering' ? publishOrDrop(path, target) : rm(path, { force: true }))
  }
}
