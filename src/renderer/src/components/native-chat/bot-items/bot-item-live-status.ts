// A chat card's item status, live: the bot's shared Items list answers while it holds the item; an
// item the list dropped (an older closed one) is read once. Missing or unreadable reads as 'gone'.
import { useEffect, useState } from 'react'
import type { Bot } from '../../../../../shared/bot-types'
import type { BotItemStatus } from '../../../../../shared/bots/bot-items'
import { showBotItem, useBotItems } from '@/components/bots/items/use-bot-items'

export type BotItemLiveStatus = BotItemStatus | 'loading' | 'gone'

export function useBotItemLiveStatus(bot: Bot | null, uid: string): BotItemLiveStatus {
  const { read, landed } = useBotItems(bot)
  const listed = read?.items.find((item) => item.uid === uid)
  const [fetched, setFetched] = useState<BotItemStatus | 'gone' | null>(null)
  const needsRead = bot !== null && landed && !listed
  const hostId = bot?.hostId
  const id = bot?.id
  useEffect(() => {
    if (!needsRead || !id || !hostId) {
      return
    }
    let live = true
    showBotItem({ hostId, id }, uid, { newest: true })
      .then((page) => page.item?.status ?? 'gone')
      .catch(() => 'gone' as const)
      .then((status) => {
        if (live) {
          setFetched(status)
        }
      })
    return () => {
      live = false
    }
  }, [needsRead, hostId, id, uid])
  if (listed) {
    return listed.status
  }
  return needsRead ? (fetched ?? 'loading') : 'loading'
}
