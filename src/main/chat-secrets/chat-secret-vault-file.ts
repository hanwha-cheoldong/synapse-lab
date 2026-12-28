/** Publishes the key file for this user only, without blocking the main thread. */
import { randomBytes } from 'node:crypto'
import { mkdir, open, rm } from 'node:fs/promises'
import { dirname } from 'node:path'
import { renameFileWithWindowsRetryAsync } from '../../shared/file-write/windows-retry-file-operations'
import { writeDurableSecureJsonFile } from '../../shared/secure-storage/secure-file-async-write'
import { restrictWindowsFile } from '../../shared/secure-storage/secure-path-windows-acl'

/** False when the file could not be restricted to this user; nothing was published then. */
export function publishChatSecretFile(path: string, value: unknown): Promise<boolean> {
  return process.platform === 'win32'
    ? publishOnWindows(path, JSON.stringify(value))
    : writeDurableSecureJsonFile(path, value)
}

async function publishOnWindows(path: string, contents: string): Promise<boolean> {
  await mkdir(dirname(path), { recursive: true })
  const staged = `${path}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`
  try {
    await (await open(staged, 'wx')).close()
    // Empty until restricted, so no other user can ever read the contents.
    if (!(await restrictWindowsFile(staged))) {
      return false
    }
    const handle = await open(staged, 'r+')
    try {
      await handle.writeFile(contents, 'utf8')
      await handle.sync()
    } finally {
      await handle.close()
    }
    return await renameFileWithWindowsRetryAsync(staged, path)
  } finally {
    await rm(staged, { force: true })
  }
}
