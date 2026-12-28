export type MarkdownChunk = {
  body: string
  /** Whitespace that followed the chunk in the source, so joining restores the original layout. */
  separator: string
}

const BLOCK_SEPARATOR = /(\r?\n(?:[ \t]*\r?\n)+)/
const TOKEN_TAIL = /⟦[^⟧\s]{0,12}$/
const HEADING = /^#{1,6}\s/

function splitOversizedBlock(block: string, limit: number): string[] {
  const pieces: string[] = []
  let current = ''
  const flush = (): void => {
    if (current) {
      pieces.push(current)
      current = ''
    }
  }
  for (const line of block.split('\n')) {
    let rest = line
    while (rest.length > limit) {
      let cut = rest.lastIndexOf(' ', limit)
      if (cut <= 0) {
        cut = limit
      }
      const open = TOKEN_TAIL.exec(rest.slice(0, cut))
      if (open && open.index > 0) {
        cut = open.index
      }
      flush()
      pieces.push(rest.slice(0, cut))
      rest = rest.slice(cut)
    }
    if (current && current.length + 1 + rest.length > limit) {
      flush()
    }
    current = current ? `${current}\n${rest}` : rest
  }
  flush()
  return pieces
}

/** Cuts at blank lines (headings first); a block over the limit falls back to lines, then spaces. */
export function splitMarkdownForTranslation(text: string, limit: number): MarkdownChunk[] {
  const parts = text.split(BLOCK_SEPARATOR)
  const units: { body: string; separator: string }[] = []
  for (let i = 0; i < parts.length; i += 2) {
    const block = parts[i]
    const separator = parts[i + 1] ?? ''
    if (block.length <= limit) {
      units.push({ body: block, separator })
      continue
    }
    const pieces = splitOversizedBlock(block, limit)
    pieces.forEach((piece, index) =>
      units.push({ body: piece, separator: index === pieces.length - 1 ? separator : '\n' })
    )
  }
  const chunks: MarkdownChunk[] = []
  let current: MarkdownChunk | null = null
  for (const unit of units) {
    if (current) {
      const joined: string = current.body + current.separator + unit.body
      const breakAtHeading = HEADING.test(unit.body) && current.body.length >= limit / 2
      if (joined.length <= limit && !breakAtHeading) {
        current = { body: joined, separator: unit.separator }
        continue
      }
      chunks.push(current)
    }
    current = { ...unit }
  }
  if (current) {
    chunks.push(current)
  }
  return chunks
}

export function joinTranslatedChunks(chunks: readonly MarkdownChunk[]): string {
  return chunks.map((chunk) => chunk.body + chunk.separator).join('')
}

/** A translated body keeps the indentation and trailing line breaks its source had. */
export function adoptSourceWhitespace(source: string, translated: string): string {
  const lead = /^\s*/.exec(source)?.[0] ?? ''
  const tail = /\s*$/.exec(source)?.[0] ?? ''
  return lead + translated.trim() + tail
}
