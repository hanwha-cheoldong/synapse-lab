// Lines keyed by name (not position) so rule reordering cannot shift i18n keys.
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
  line('bots.soul.koreaSiClient', KOREA_SI_CLIENT_RULE),
  line('bots.soul.koreaSiPlanning', KOREA_SI_PLANNING_RULE)
]
