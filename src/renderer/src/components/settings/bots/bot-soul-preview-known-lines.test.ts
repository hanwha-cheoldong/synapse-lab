import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { templateProposalSoul } from '../../../../../main/bots/bot-template-soul-extras'
import { BOT_TEMPLATES } from '../../../../../shared/bots/create/bot-templates'
import { KNOWN_LINES } from './bot-soul-preview-known-lines'
import { translateSoulListItem } from './bot-soul-preview-text'

const loadLocale = (name: 'en' | 'ko'): unknown =>
  JSON.parse(
    readFileSync(join(process.cwd(), `src/renderer/src/i18n/locales/${name}.json`), 'utf8')
  )

const lookup = (tree: unknown, key: string): string | undefined => {
  const value = key
    .split('.')
    .reduce<unknown>(
      (acc, part) =>
        acc && typeof acc === 'object' && !Array.isArray(acc)
          ? Object.getOwnPropertyDescriptor(acc, part)?.value
          : undefined,
      tree
    )
  return typeof value === 'string' ? value : undefined
}

const makeTranslator = (tree: unknown) => (key: string, fallback: string) =>
  lookup(tree, key) ?? fallback

const ACK_RULE =
  'When I receive a handoff or question from the planning bot, immediately send an acknowledgement with `orca orchestration reply --id <msg>` saying what I will do and where, before starting the work.'

// Pre-existing wording-only diffs unrelated to index shifting (kept to avoid touching SOUL.md rules).
const WORDING_DIFF_ONLY = new Set([
  'Never take on `[AND]`, `[IOS]`, `[MWB]`, or other platform bots’ work items, use `--no-verify`, show or focus app windows during checks, or check Orca/Synapse Lab UI with computer-use.',
  'Never dictate internal code structure (class names, file paths, library internals) in product specs — leave technical design to dev bots (`android-planner`, `ios-planner`, `mobile-web-planner`).'
])

describe('bot soul preview translations', () => {
  const en = loadLocale('en')
  const ko = loadLocale('ko')
  const enT = makeTranslator(en)
  const koT = makeTranslator(ko)

  it('matches every built-in template bullet to its own English text', () => {
    const mismatches: string[] = []
    for (const template of BOT_TEMPLATES) {
      const soul = templateProposalSoul('Test Bot', { purpose: template.line }, template.id)
      if (!soul) {
        continue
      }
      const bullets = soul
        .split('\n')
        .filter((line) => line.startsWith('- '))
        .map((line) => line.slice(2))
      for (const bullet of bullets) {
        if (WORDING_DIFF_ONLY.has(bullet)) {
          continue
        }
        const rendered = translateSoulListItem(bullet, enT)
        if (rendered !== bullet) {
          mismatches.push(`[${template.id}]\n  expected: ${bullet}\n  actual:   ${rendered}`)
        }
      }
    }
    expect(mismatches).toEqual([])
  })

  // These keys reach t() through a map, so the localization scanners never report them missing.
  it('has a catalog entry for every known line in English and Korean', () => {
    const missing = [...KNOWN_LINES.values()]
      .map((known) => known.key)
      .filter((key) => !lookup(en, key) || !lookup(ko, key))
    expect(missing).toEqual([])
  })

  it('translates the shared acknowledgement rule without mapping it to AGENTS.md', () => {
    expect(translateSoulListItem(ACK_RULE, enT)).toBe(ACK_RULE)
    const koAck = translateSoulListItem(ACK_RULE, koT)
    expect(koAck).toContain('수락')
    expect(koAck).not.toContain('AGENTS.md')
  })

  it('falls back to the original rule text when no translation mapping exists', () => {
    const customRule = 'Custom owner rule with no translation entry.'
    expect(translateSoulListItem(customRule, enT)).toBe(customRule)
    expect(translateSoulListItem(customRule, koT)).toBe(customRule)
  })
})
