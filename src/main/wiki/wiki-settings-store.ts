import { randomUUID } from 'node:crypto'
import { mkdir, readFile, rm } from 'node:fs/promises'
import { dirname } from 'node:path'
import { z } from 'zod'
import { isDefinitiveAbsence } from '../../shared/errors/definitive-filesystem-absence'
import { renameFileWithWindowsRetryAsync } from '../../shared/file-write/windows-retry-file-operations'
import { lazyZodSchema } from '../../shared/schema/lazy-zod-schema'
import { isWikiHistoryPath, normalizeWikiPath } from '../../shared/wiki/wiki-path-rules'
import type { WikiIncludeChange } from '../../shared/wiki/wiki-settings'
import { writeTempFileDurable } from '../filesystem/durable-file-write'

export type WikiSettings = {
  rootPath: string | null
  folders: string[]
  files: string[]
}

const SettingsSchema = lazyZodSchema(() =>
  z.object({
    rootPath: z.string().min(1).nullable(),
    folders: z.array(z.string()),
    files: z.array(z.string())
  })
)

const EMPTY: WikiSettings = { rootPath: null, folders: [], files: [] }

export class WikiSettingsStore {
  private writes: Promise<unknown> = Promise.resolve()

  constructor(private readonly file: string) {}

  /** null when the file exists but cannot be read or understood: nothing is included then. */
  async read(): Promise<WikiSettings | null> {
    try {
      const parsed = SettingsSchema.safeParse(JSON.parse(await readFile(this.file, 'utf-8')))
      return parsed.success ? parsed.data : null
    } catch (error) {
      return isDefinitiveAbsence(error) ? EMPTY : null
    }
  }

  /** A different folder starts with nothing included. */
  connect(rootPath: string): Promise<void> {
    return this.change((current) =>
      current.rootPath === rootPath ? current : { ...EMPTY, rootPath }
    )
  }

  disconnect(): Promise<void> {
    return this.change(() => EMPTY)
  }

  setIncluded({ rootPath, kind, path, included }: WikiIncludeChange): Promise<void> {
    const target = normalizeWikiPath(path)
    if (!target || (included && isWikiHistoryPath(target))) {
      return Promise.resolve()
    }
    return this.change((current) => {
      if (current.rootPath !== rootPath) {
        return current
      }
      // A folder choice replaces the choices inside it, so clearing it leaves nothing behind.
      const outside = (entry: string): boolean =>
        entry !== target && !(kind === 'folder' && entry.startsWith(`${target}/`))
      const folders = current.folders.filter(outside)
      const files = current.files.filter(outside)
      if (included) {
        ;(kind === 'folder' ? folders : files).push(target)
      }
      return { rootPath, folders, files }
    })
  }

  /** The only write allowed over an unreadable file, at the person's request. */
  reset(): Promise<void> {
    return this.enqueue(() => this.write(EMPTY))
  }

  private change(next: (current: WikiSettings) => WikiSettings): Promise<void> {
    return this.enqueue(async () => {
      const current = await this.read()
      if (!current) {
        throw new Error('Wiki settings cannot be read, so they were not changed.')
      }
      const updated = next(current)
      if (updated !== current) {
        await this.write(updated)
      }
    })
  }

  private async write(settings: WikiSettings): Promise<void> {
    await mkdir(dirname(this.file), { recursive: true })
    const tempPath = `${this.file}.${randomUUID()}.tmp`
    try {
      await writeTempFileDurable(tempPath, JSON.stringify(settings))
      await renameFileWithWindowsRetryAsync(tempPath, this.file)
    } finally {
      await rm(tempPath, { force: true })
    }
  }

  private enqueue(task: () => Promise<void>): Promise<void> {
    const result = this.writes.then(task)
    this.writes = result.catch(() => undefined)
    return result
  }
}
