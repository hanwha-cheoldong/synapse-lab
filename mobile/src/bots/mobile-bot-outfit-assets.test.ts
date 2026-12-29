import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { BOT_MASCOT_IDS } from '../../../src/shared/bot-avatar'
import { BOT_AVATAR_OUTFITS } from '../../../src/shared/bots/avatars/bot-avatar-outfit'
import {
  mobileBotDrawnOutfit,
  OUTFIT_SHEET_COLUMNS,
  OUTFIT_SHEET_ROWS
} from './avatars/mobile-bot-outfit-assets'

/** Canvas size from a WebP's extended (VP8X) header. */
function sheetSize(outfit: string): [number, number] {
  const bytes = readFileSync(
    new URL(`../../../src/shared/bot-mascots/outfits/${outfit}.webp`, import.meta.url)
  )
  return [bytes.readUIntLE(24, 3) + 1, bytes.readUIntLE(27, 3) + 1]
}

// A cell outside the sheet draws nothing, and the reviewer replaces the picture: a blank avatar.
describe('phone outfit sheets', () => {
  it('draws an outfit only on a mascot with a cell in that sheet', () => {
    for (const outfit of BOT_AVATAR_OUTFITS) {
      const [width, height] = sheetSize(outfit)
      expect(height / width).toBe(OUTFIT_SHEET_ROWS / OUTFIT_SHEET_COLUMNS)
      const rows = height / (width / 5)
      for (const [index, id] of BOT_MASCOT_IDS.entries()) {
        if (mobileBotDrawnOutfit(outfit, id)) {
          expect(index).toBeLessThan(rows * 5)
        }
      }
      for (const id of ['AND', 'APL', 'MWB', 'PLN', 'ELC', 'SRV', 'UXD'] as const) {
        expect(mobileBotDrawnOutfit(outfit, id)).toBeUndefined()
      }
      expect(mobileBotDrawnOutfit(outfit, 'T1')).toBe(outfit)
    }
  })
})
