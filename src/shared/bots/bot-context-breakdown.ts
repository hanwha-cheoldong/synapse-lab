export type BotContextBreakdownCategory = {
  id: 'systemAndTools' | 'soul' | 'memory' | 'templateRules' | 'skills' | 'mcp' | 'turnBlocks'
  label: string
  chars: number
  estimatedTokens: number
  detail?: string
}

export type BotContextBreakdown = {
  totalChars: number
  totalEstimatedTokens: number
  categories: BotContextBreakdownCategory[]
  measuredAt: number
}

/** Rough token estimate matching mixed ASCII/CJK text (~4 ASCII chars/token, ~1.5 non-ASCII chars/token). */
export function estimateContextTokens(text: string): number {
  if (!text) {
    return 0
  }
  let nonAscii = 0
  for (let i = 0; i < text.length; i += 1) {
    if (text.charCodeAt(i) > 0x7f) {
      nonAscii += 1
    }
  }
  const ascii = text.length - nonAscii
  return Math.round(ascii / 4 + nonAscii / 1.5)
}
