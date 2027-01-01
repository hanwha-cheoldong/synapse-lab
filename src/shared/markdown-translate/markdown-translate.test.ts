import { describe, expect, it } from 'vitest'
import {
  frontmatterAsCodeBlock,
  hasTranslatableText,
  protectMarkdown,
  restoreMarkdown,
  tokensPreserved
} from './markdown-translate-protect'
import {
  adoptSourceWhitespace,
  joinTranslatedChunks,
  splitMarkdownForTranslation
} from './markdown-translate-chunks'

const DOC = [
  '---',
  'title: Hello',
  '---',
  '',
  '# Heading with `code`',
  '',
  'See [the docs](https://example.com/a_(b) "T") and ![logo](./img/logo.png).',
  'Bare https://example.com/path. <b class="x">bold</b> <https://auto.link>',
  '',
  '```js',
  'const a = 1',
  '',
  '// not translated',
  '```',
  '',
  '[ref]: https://ref.example/x',
  '',
  '| a | b |',
  '| - | - |',
  '| `x` | y |'
].join('\n')

describe('markdown translation protection', () => {
  it('restores the exact source after protect', () => {
    const { text, segments } = protectMarkdown(DOC)
    expect(restoreMarkdown(text, segments)).toBe(DOC)
  })

  it('removes every protected construct from the translatable text', () => {
    const { text } = protectMarkdown(DOC)
    for (const hidden of ['title: Hello', 'example.com', 'logo.png', 'const a', '<b', '`code`']) {
      expect(text).not.toContain(hidden)
    }
    expect(text).toContain('Heading with')
    expect(text).toContain('the docs')
    expect(text).toContain('logo')
  })

  it('treats a source containing token brackets as plain text', () => {
    const source = 'a ⟦P0⟧ b'
    const { text, segments } = protectMarkdown(source)
    expect(restoreMarkdown(text, segments)).toBe(source)
  })

  it('detects a translation that dropped or duplicated a token', () => {
    const { text } = protectMarkdown('x `a` y `b`')
    expect(tokensPreserved(text, text.toUpperCase())).toBe(true)
    expect(tokensPreserved(text, text.replace('⟦P1⟧', ''))).toBe(false)
    expect(tokensPreserved(text, `${text} ⟦P0⟧`)).toBe(false)
  })

  it('turns only a leading frontmatter block into a yaml code block', () => {
    expect(frontmatterAsCodeBlock('---\na: 1\n---\n\n# T\n')).toBe(
      '```yaml\n---\na: 1\n---\n```\n\n# T\n'
    )
    expect(frontmatterAsCodeBlock('# T\n\n---\na: 1\n---\n')).toBe('# T\n\n---\na: 1\n---\n')
  })

  it('skips chunks that hold only protected text', () => {
    expect(hasTranslatableText(protectMarkdown('```\ncode\n```').text)).toBe(false)
    expect(hasTranslatableText(protectMarkdown('Hello `x`').text)).toBe(true)
  })

  it('protects indented code blocks without masking nested list content', () => {
    const source = [
      'Intro paragraph.',
      '',
      '    const hidden = 42',
      '    return hidden',
      '',
      '- List item',
      '    continued list text',
      '',
      'After paragraph.'
    ].join('\n')
    const { text, segments } = protectMarkdown(source)
    expect(text).not.toContain('const hidden = 42')
    expect(text).toContain('continued list text')
    expect(restoreMarkdown(text, segments)).toBe(source)
  })

  it('accepts spaced/lowercased tokens and rejects mangled tokens', () => {
    const { text } = protectMarkdown('a `one` b `two`')
    expect(tokensPreserved(text, 'a ⟦ p 0 ⟧ b ⟦P1⟧')).toBe(true)
    expect(tokensPreserved(text, 'a [P0] b ⟦P1⟧')).toBe(false)
    expect(tokensPreserved(text, 'a ⟦P0⟧ b ⟦P0⟧')).toBe(false)
  })

  it('keeps frontmatter and fenced code blocks intact when splitting after protect', () => {
    const bigDoc = [
      '---',
      `title: ${'long '.repeat(200)}`,
      '---',
      '',
      'Intro text here.',
      '',
      '```ts',
      'const x = 1\n'.repeat(120),
      '```',
      '',
      'Ending text here.'
    ].join('\n')
    const { text, segments } = protectMarkdown(bigDoc)
    const chunks = splitMarkdownForTranslation(text, 200)
    expect(restoreMarkdown(joinTranslatedChunks(chunks), segments)).toBe(bigDoc)
    for (const chunk of chunks) {
      expect((chunk.body.match(/⟦/g) ?? []).length).toBe((chunk.body.match(/⟧/g) ?? []).length)
    }
  })
})

describe('markdown translation chunks', () => {
  const long = Array.from({ length: 40 }, (_, i) => `## Section ${i}\n\nParagraph ${i} text.`).join(
    '\n\n\n'
  )

  it('rejoins to the exact source at any limit', () => {
    for (const limit of [20, 80, 300, 100_000]) {
      const chunks = splitMarkdownForTranslation(long, limit)
      expect(joinTranslatedChunks(chunks)).toBe(long)
    }
  })

  it('keeps every chunk within the limit, even for one long line', () => {
    const line = 'word '.repeat(200)
    const chunks = splitMarkdownForTranslation(line, 100)
    expect(chunks.every((chunk) => chunk.body.length <= 100)).toBe(true)
    expect(joinTranslatedChunks(chunks).replace(/\s+/g, ' ')).toBe(line.replace(/\s+/g, ' '))
  })

  it('never cuts inside a token', () => {
    const source = `${'a '.repeat(10)}⟦P12⟧${' b'.repeat(10)}`
    for (const chunk of splitMarkdownForTranslation(source, 24)) {
      expect((chunk.body.match(/⟦/g) ?? []).length).toBe((chunk.body.match(/⟧/g) ?? []).length)
    }
  })

  it('starts a chunk at a heading once the current one is half full', () => {
    const chunks = splitMarkdownForTranslation(`${'x'.repeat(60)}\n\n# Next\n\nbody`, 100)
    expect(chunks.map((chunk) => chunk.body.startsWith('# Next'))).toEqual([false, true])
  })

  it('keeps source indentation and trailing line breaks on a translated body', () => {
    expect(adoptSourceWhitespace('  a\n', 'b')).toBe('  b\n')
  })
})
