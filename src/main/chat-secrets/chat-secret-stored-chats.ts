/** Which chats ever stored a key: one empty file each, so a chat without keys is known as such even
 *  while the key file can't be read. */
import { createHash } from 'node:crypto'
import { mkdir, rm, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { isRecord } from '../../shared/validation/record'

export class ChatSecretStoredChats {
  constructor(private readonly directory: string) {}

  async add(chatId: string): Promise<void> {
    await mkdir(this.directory, { recursive: true })
    await writeFile(this.markOf(chatId), '')
  }

  /** False only when the mark is certainly absent. */
  async has(chatId: string): Promise<boolean> {
    try {
      await stat(this.markOf(chatId))
      return true
    } catch (error) {
      return !(isRecord(error) && error.code === 'ENOENT')
    }
  }

  async delete(chatId: string): Promise<void> {
    await rm(this.markOf(chatId), { force: true })
  }

  private markOf(chatId: string): string {
    return join(this.directory, createHash('sha256').update(chatId).digest('hex'))
  }
}
