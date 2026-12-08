import { createReadStream } from 'node:fs'
import { access } from 'node:fs/promises'
import { join } from 'node:path'
import {
  PLUGIN_MANIFEST_FILENAMES,
  type PluginManifestFilename
} from '../../../shared/plugins/manifest/plugin-manifest'
import { withoutByteOrderMark } from '../../../shared/text/byte-order-mark'

// Bound startup/preview metadata reads independently of artifact payload sizes.
export const PLUGIN_MANIFEST_MAX_BYTES = 1024 * 1024

async function readBoundedFile(filePath: string, fileName: string): Promise<string> {
  const chunks: Buffer[] = []
  let totalBytes = 0
  const stream = createReadStream(filePath)
  for await (const chunk of stream) {
    const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    totalBytes += bytes.byteLength
    if (totalBytes > PLUGIN_MANIFEST_MAX_BYTES) {
      throw new Error(`${fileName} exceeds ${PLUGIN_MANIFEST_MAX_BYTES} bytes`)
    }
    chunks.push(bytes)
  }
  return Buffer.concat(chunks, totalBytes).toString('utf8')
}

/** `rawText` keeps any BOM, for strict checks that must reject what older Synapse Lab cannot read; `text` is parse-ready. */
export async function readPluginManifestFile(
  rootDir: string
): Promise<{ fileName: PluginManifestFilename; text: string; rawText: string }> {
  let lastError: unknown
  for (const fileName of PLUGIN_MANIFEST_FILENAMES) {
    try {
      const rawText = await readBoundedFile(join(rootDir, fileName), fileName)
      // Why strip: every caller parses this text as JSON, and an editor's BOM is not a syntax error.
      return { fileName, text: withoutByteOrderMark(rawText), rawText }
    } catch (error) {
      const code = error instanceof Error && 'code' in error ? error.code : undefined
      if (code === 'ENOENT') {
        lastError = error
        continue
      }
      throw error
    }
  }
  throw lastError
}

export async function missingPluginManifestMessage(rootDir: string): Promise<string | null> {
  for (const fileName of PLUGIN_MANIFEST_FILENAMES) {
    try {
      await access(join(rootDir, fileName))
      return null
    } catch {
      // try next candidate
    }
  }
  return `no ${PLUGIN_MANIFEST_FILENAMES.join(' or ')} found in ${rootDir}`
}

/** The manifest text with any BOM kept. */
export async function readPluginManifestFileText(rootDir: string): Promise<string> {
  return (await readPluginManifestFile(rootDir)).rawText
}

export async function readPluginManifestText(rootDir: string): Promise<string> {
  return (await readPluginManifestFile(rootDir)).text
}

export async function declaredPublisher(rootDir: string): Promise<string | undefined> {
  try {
    const raw: unknown = JSON.parse(await readPluginManifestText(rootDir))
    return raw && typeof raw === 'object' && 'publisher' in raw && typeof raw.publisher === 'string'
      ? raw.publisher
      : undefined
  } catch {
    // Why undefined: staging reports the unreadable manifest with its real error.
    return undefined
  }
}
