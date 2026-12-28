// Owner notices (a banner here and a phone push) in this host's UI language, as its other
// notifications are; a headless host sends the English.
import { englishTranslate } from '../../../shared/i18n/english-translate'
import { getRuntimeDesktopSurface } from '../../runtime/construction/runtime-desktop-surface'

export const BOT_OWNER_NOTICE_COPY = {
  couldNotFinish: "{{bot}} couldn't finish",
  turnEnded: '"{{automation}}" ended before it finished.',
  notDelivered: '"{{automation}}" couldn\'t deliver its result.',
  folderMissing: '"{{automation}}" couldn\'t start because the CoBot\'s folder is missing.',
  sessionRefused: '"{{automation}}" couldn\'t start.',
  askedYou: '{{bot}} asked you',
  accessAsked: '{{person}} asked to use {{bot}}',
  webhookNeedsLook: "{{bot}}'s webhook needs a look",
  webhookRefusals:
    '"{{automation}}" refused {{refused}} calls in the last 10 minutes. If you don\'t expect them, pause it.',
  webhookHourlyCap:
    '"{{automation}}" reached its {{limit}} runs an hour; more calls wait. To stop them, pause it.',
  skillRenameTitle: '{{bot}}: some skill names need your attention',
  skillRenameNewNameTaken:
    '{{skill}}: not renamed, because {{where}} already uses the name {{newName}}. Move or rename that one, then restart the app.',
  skillRenameNameChanged:
    '{{skill}}: not renamed, because its SKILL.md name is {{name}}. Set the name back to {{skill}}, then restart the app.',
  skillRenameNotPlainSkill:
    '{{skill}}: not renamed, because its folder or SKILL.md is a link or can’t be read as a skill. Make it a normal folder whose SKILL.md has a name and description, then restart the app.',
  skillRenamePartly:
    '{{reason}} Some files or automations may already use the new name while the folder keeps the old one.',
  skillRenameOldNameStillLoads:
    '{{skill}}: renamed, but {{where}}, which the app didn’t make, still loads the old name. Move or rename it, then restart the app.',
  skillRenameLinkedFile:
    '{{where}} is a link, so it keeps the old skill names ({{skills}}). Edit the file it points to, then restart the app.',
  skillRenameFailed:
    'Renaming skills didn’t finish ({{error}}). Some files or automations may already use the new names while folders keep the old ones. Fix the cause, then restart the app to finish.'
} as const

export type BotOwnerNoticeCode = keyof typeof BOT_OWNER_NOTICE_COPY

export function botOwnerNoticeText(
  code: BotOwnerNoticeCode,
  values: Record<string, string | number>
): string {
  const english = BOT_OWNER_NOTICE_COPY[code]
  const translate = getRuntimeDesktopSurface().translateNotification
  return translate
    ? translate(`bots.notices.${code}`, english, values)
    : englishTranslate(code, english, values)
}
