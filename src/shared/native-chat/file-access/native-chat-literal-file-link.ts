import type { ParsedTerminalFileLink } from '../../terminal/links/terminal-links'

/** Wrap a literal file path for existence lookup without re-parsing line/column suffixes. */
export function nativeChatLiteralFilePathLink(path: string): ParsedTerminalFileLink {
  return {
    pathText: path,
    line: null,
    column: null,
    startIndex: 0,
    endIndex: path.length,
    displayText: path
  }
}
