import { useContext, useMemo } from 'react'
import type { NativeChatMessage } from '../../../../../../src/shared/native-chat/native-chat-types'
import { nativeChatTurnMembership } from '../../../../../../src/shared/native-chat/transcript/turns/native-chat-turn-membership'
import { nativeChatLiteralFilePathLink } from '../../../../../../src/shared/native-chat/file-access/native-chat-file-link-existence'
import {
  filterNativeChatTurnDiffs,
  nativeChatTurnDiffs,
  type NativeChatTurnDiff
} from '../../../../../../src/shared/native-chat/tools/native-chat-turn-diffs'
import {
  MobileMarkdownLinksContext,
  useNativeChatFileLinkExistsFrom
} from '../../../../components/markdown/links/mobile-markdown-links-context'

const NO_TURN_DIFFS: ReadonlyMap<string, NativeChatTurnDiff> = new Map()

export function useMobileNativeChatTurnDiffs(
  rows: readonly NativeChatMessage[],
  structured: boolean,
  shown: boolean,
  turnKeys: readonly (string | undefined)[],
  partialTurnKey: string | undefined
) {
  const { diffs: rawDiffs, lastRows } = useMemo(() => {
    if (!shown) {
      return { diffs: NO_TURN_DIFFS, lastRows: new Map<string, string>() }
    }
    const keys = structured ? turnKeys : nativeChatTurnMembership(rows, null).turnKeys
    const diffs = nativeChatTurnDiffs(rows, keys, undefined, partialTurnKey)
    const last = new Map<string, string>()
    rows.forEach((row, index) => {
      const key = keys[index]
      if (key !== undefined) {
        last.set(key, row.id)
      }
    })
    return { diffs, lastRows: last }
  }, [shown, structured, partialTurnKey, rows, turnKeys])
  const links = useContext(MobileMarkdownLinksContext)
  const fileExists = useNativeChatFileLinkExistsFrom(
    links?.fileLinks ?? null,
    rawDiffs.size > 0,
    false
  )
  return useMemo(() => {
    if (!shown) {
      return new Map<string, NativeChatTurnDiff | undefined>()
    }
    const visibleDiffs = filterNativeChatTurnDiffs(
      rawDiffs,
      fileExists ? (path) => fileExists(nativeChatLiteralFilePathLink(path)) : undefined
    )
    return new Map(Array.from(lastRows, ([key, id]) => [id, visibleDiffs.get(key)]))
  }, [fileExists, lastRows, rawDiffs, shown])
}
