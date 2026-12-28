// Translates known template/proposal SOUL.md headings and lines for the read-only preview.
import { botTemplateText } from '../../../../../shared/bots/create/bot-template-text'
import { KNOWN_LINES } from './bot-soul-preview-known-lines'

type Translate = (key: string, fallback: string, values?: Record<string, unknown>) => string

const STARTED_FROM_TEMPLATE = /^Started from the (.+) template\.$/

const LABELED_PREFIXES: readonly {
  prefix: string
  key: string
  labelFallback: string
  translateValue: boolean
}[] = [
  {
    prefix: 'Watches: ',
    key: 'bots.soul.labels.watches',
    labelFallback: 'Watches',
    translateValue: true
  },
  { prefix: 'Does: ', key: 'bots.soul.labels.does', labelFallback: 'Does', translateValue: true },
  {
    prefix: 'Reports: ',
    key: 'bots.soul.labels.reports',
    labelFallback: 'Reports',
    translateValue: true
  },
  {
    prefix: 'Automations to set up once my owner agrees: ',
    key: 'bots.soul.labels.automations',
    labelFallback: 'Automations to set up once my owner agrees',
    translateValue: false
  }
]

export function translateSoulHeading(text: string, level: 1 | 2 | 3, t: Translate): string {
  if (level === 1) {
    return botTemplateText(text, t)
  }
  if (level === 2) {
    if (text === 'How I work') {
      return t('bots.soul.sections.howIWork', 'How I work')
    }
    if (text === 'Never') {
      return t('bots.soul.sections.never', 'Never')
    }
  }
  return text
}

export function translateSoulParagraph(text: string, t: Translate): string {
  return botTemplateText(text, t)
}

export function translateSoulListItem(line: string, t: Translate): string {
  const known = KNOWN_LINES.get(line)
  if (known) {
    return t(known.key, known.fallback)
  }
  const startedFrom = STARTED_FROM_TEMPLATE.exec(line)
  if (startedFrom) {
    return t('bots.soul.startedFromTemplate', 'Started from the {{template}} template.', {
      template: botTemplateText(startedFrom[1], t)
    })
  }
  for (const entryItem of LABELED_PREFIXES) {
    if (line.startsWith(entryItem.prefix)) {
      const value = line.slice(entryItem.prefix.length)
      const label = t(entryItem.key, entryItem.labelFallback)
      return `${label}: ${entryItem.translateValue ? botTemplateText(value, t) : value}`
    }
  }
  return botTemplateText(line, t)
}
