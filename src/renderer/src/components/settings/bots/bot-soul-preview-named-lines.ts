// Lines keyed by name (not position) so rule reordering cannot shift i18n keys.
import {
  GENERATE_ICONS_RULE,
  WEB_DESIGN_CRAFT_RULE
} from '../../../../../shared/bots/design-reference-rule'
import { PRODUCT_RESEARCH_RULE } from '../../../../../shared/bots/product-research-rule'
import {
  ANDROID_COMPOSE_PERFORMANCE_RULE,
  ANDROID_MATERIAL3_RULE
} from '../../../../../shared/bots/android-skill-load-rules'
import {
  KOREA_SI_CLIENT_RULE,
  KOREA_SI_PLANNING_RULE
} from '../../../../../shared/bots/korea-si-rules'

const line = (key: string, rule: string): [string, { key: string; fallback: string }] => {
  const text = rule.slice('- '.length)
  return [text, { key, fallback: text }]
}

export const NAMED_KNOWN_LINES = [
  line(
    'bots.soul.readOnlyStart',
    '- Change anything (comments, labels, pull requests, posts anywhere but here) until my owner says I can. I start by reading and reporting only.'
  ),
  line('bots.soul.webDesignCraft', WEB_DESIGN_CRAFT_RULE),
  line('bots.soul.generateIcons', GENERATE_ICONS_RULE),
  line('bots.soul.productResearch', PRODUCT_RESEARCH_RULE),
  line('bots.soul.koreaSiClient', KOREA_SI_CLIENT_RULE),
  line('bots.soul.koreaSiPlanning', KOREA_SI_PLANNING_RULE),
  line('bots.soul.androidComposePerformance', ANDROID_COMPOSE_PERFORMANCE_RULE),
  line('bots.soul.androidMaterial3', ANDROID_MATERIAL3_RULE)
]
