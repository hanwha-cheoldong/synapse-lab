import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { Bot } from '../../shared/bot-types'
import { generatedBotHomeFiles, localBotHomeFilesystem, writeBotHome } from './workspaces/bot-home'
import { templateProposalSoul } from './bot-template-soul-extras'
import { SKILL as WORK_BREAKDOWN_SKILL } from './bot-template-skills/work-breakdown'
import { SKILL as PRD_AUTHORING_SKILL } from './bot-template-skills/prd-authoring'
import { SKILL as PRODUCT_CAPABILITY_SKILL } from './bot-template-skills/product-capability'
import { MOBILE_WEB_THIRD_PARTY_NOTICES } from './bot-template-skills/mobile-web-third-party-notices'
import { SKILL as MOBILE_WEB_DESIGN_A11Y_SKILL } from './bot-template-skills/mobile-web-design-a11y'
import { SKILL as MOBILE_WEB_PLANNER_SKILL } from './bot-template-skills/mobile-web-planner'
import { SKILL as MOBILE_WEB_TDD_TESTING_SKILL } from './bot-template-skills/mobile-web-tdd-testing'
import { SKILL as MOBILE_WEB_VERIFICATION_LOOP_SKILL } from './bot-template-skills/mobile-web-verification-loop'

const DEV_TEMPLATE_IDS = [
  'synapse-lab-dev',
  'android-dev',
  'ios-dev',
  'mobile-web-dev',
  'server-dev'
] as const

describe('token and quota rules delivery', () => {
  const RULE_PHRASES = [
    'inspect or summarize only failures, key errors, and stack traces',
    'keep standing rule files concise (within 50-100 lines)'
  ]
  const bot = (templateId: string): Bot => ({
    id: 'bot-1',
    name: 'Test Bot',
    hostId: 'local',
    folder: 'test-bot',
    folderWorkspaceId: 'fw-1',
    agent: 'claude',
    avatar: null,
    paused: false,
    permissionMode: 'ask',
    notifications: { needsPermission: true, taskComplete: true, couldNotFinish: true },
    members: [],
    slack: null,
    chatSessionId: null,
    linear: null,
    github: null,
    createdAt: 1,
    updatedAt: 1,
    templateId
  })
  const agentsMd = (templateId: string) =>
    generatedBotHomeFiles(bot(templateId)).find((file) => file.path === 'AGENTS.md')?.text ?? ''

  it.each(DEV_TEMPLATE_IDS)('%s keeps the rules out of SOUL.md and in AGENTS.md', (templateId) => {
    const soul = templateProposalSoul('Test Bot', { purpose: 'Test purpose' }, templateId)
    for (const phrase of RULE_PHRASES) {
      expect(soul).not.toContain(phrase)
      expect(agentsMd(templateId)).toContain(phrase)
    }
  })

  it('product-planning AGENTS.md has no token and quota rules', () => {
    for (const phrase of RULE_PHRASES) {
      expect(agentsMd('product-planning')).not.toContain(phrase)
    }
  })
})

describe('bot template owner-question relay rules', () => {
  it.each(DEV_TEMPLATE_IDS)(
    '%s SOUL includes routing owner decisions to the planning bot found via bot list and keeping technical decisions',
    (templateId) => {
      const soul = templateProposalSoul('Test Bot', { purpose: 'Test purpose' }, templateId)
      expect(soul).toBeDefined()
      expect(soul).toContain(
        'orca orchestration send --to "bot:<planning bot name or id>" --type question'
      )
      expect(soul).toContain('orca bot list')
      expect(soul).toContain(
        'to answer a message it sent, use `orca orchestration reply --id <msg>`'
      )
      expect(soul).toContain('the `bot:<id>` address the planning bot wrote in the delegation body')
      expect(soul).toContain('"For:" description in `orca bot list`')
      expect(soul).toContain('needs-you')
      expect(soul).toContain('make technical decisions that do not need owner input yourself')
    }
  )

  it.each(DEV_TEMPLATE_IDS)(
    '%s SOUL routes planning-bot questions and reports to the handoff chat',
    (templateId) => {
      const soul = templateProposalSoul('Test Bot', { purpose: 'Test purpose' }, templateId)
      expect(soul).toContain(
        'add `--to bot:<planning bot> --chat <id>` to `orca orchestration send`'
      )
      expect(soul).toContain('the chat ID written in the handoff message I received')
      expect(soul).toContain('If the handoff has no chat ID, ask the planning bot for it first')
    }
  )

  it('product-planning SOUL includes the 2-reply owner-question relay rule and no-invention guard', () => {
    const soul = templateProposalSoul('제품 기획', { purpose: 'Test purpose' }, 'product-planning')
    expect(soul).toBeDefined()
    expect(soul).toContain('소유자 확인 중')
    expect(soul).toContain('orca orchestration reply --id <msg>')
    expect(soul).toContain('Needs you')
    expect(soul).toContain("--ask '<question?>'")
    expect(soul).toContain("--option '<choice> | <detail>'")
    expect(soul).toContain('without altering or adding to it')
    expect(soul).toContain('Never invent an owner decision on my own')
    expect(soul).toContain('Never set an item to `needs-you` with only `--comment`')
  })

  it('product-planning SOUL includes ask_question choice buttons for handoff approval while keeping existing guards', () => {
    const soul = templateProposalSoul('제품 기획', { purpose: 'Test purpose' }, 'product-planning')
    expect(soul).toBeDefined()
    expect(soul).toContain('ask_question')
    expect(soul).toContain('clickable choice buttons')
    expect(soul).toContain('approve/decline options')
    expect(soul).toContain('chosen dev bots, and reasons')
    expect(soul).toContain('Send nothing to any dev bot until they agree')
    expect(soul).toContain(
      'One approval covers pre-implementation review (`--type question`) through implementation (`--type handoff`)'
    )
  })

  it('product-planning SOUL and skills include clickable choice guidance with TBD/OPEN and fallback rules', () => {
    const soul = templateProposalSoul('제품 기획', { purpose: 'Test purpose' }, 'product-planning')
    expect(soul).toBeDefined()
    expect(soul).toContain('merging a PR, closing an issue, scope or wording choices')
    expect(soul).toContain('never append a plain-sentence question to an answer')
    expect(soul).toContain('keep unknowns `TBD` or `OPEN`')
    expect(soul).toContain('when cards are unsupported or the run is automated/background')
    expect(PRD_AUTHORING_SKILL).toContain(
      'clickable choice buttons when offering options in active chat'
    )
    expect(PRODUCT_CAPABILITY_SKILL).toContain('present clickable options')
  })

  it('product-planning SOUL requires PR merge/close reporting in handoff specs and points PR status checks to gh', () => {
    const soul = templateProposalSoul('제품 기획', { purpose: 'Test purpose' }, 'product-planning')
    expect(soul).toBeDefined()
    expect(soul).toContain('When the PR is merged or closed, report the result to the planning bot')
    expect(soul).toContain(
      'orca orchestration reply --id <msg>` or `orca orchestration send --type handoff'
    )
    expect(soul).toContain('blocked or dropped')
    expect(soul).toContain('write my own id address (`bot:<id>`) in the delegation body')
    expect(soul).toContain('gh pr view')
    expect(soul).not.toContain('watch-pr')
  })

  it('work-breakdown skill documents the owner-decision question relay rule', () => {
    expect(WORK_BREAKDOWN_SKILL).toContain(
      'orca orchestration send --to "bot:<planning bot name or id>" --type question'
    )
    expect(WORK_BREAKDOWN_SKILL).toContain('소유자 확인 중')
    expect(WORK_BREAKDOWN_SKILL).toContain('orca orchestration reply --id <msg>')
  })

  it('prd-authoring and work-breakdown skills include R1-R4 planning checks', () => {
    expect(PRD_AUTHORING_SKILL).toContain('## Size the Work First')
    expect(PRD_AUTHORING_SKILL).toContain('one owner confirmation covers all phases')
    expect(PRD_AUTHORING_SKILL).toContain(
      'For **Project** and **Several projects** work, each phase is a single gate'
    )
    expect(PRD_AUTHORING_SKILL).toContain('For **Small** work, use one confirmation')
    expect(PRD_AUTHORING_SKILL).toContain('Look before asking')
    expect(PRD_AUTHORING_SKILL).toContain('Play it back')
    expect(PRD_AUTHORING_SKILL).not.toContain(
      'Restate the idea in one sentence and confirm alignment.'
    )
    expect(PRD_AUTHORING_SKILL).toContain('## Request Playback')
    expect(PRD_AUTHORING_SKILL).toContain('## Approaches')
    expect(PRD_AUTHORING_SKILL).toContain('| Option | What the user gets | Trade-offs |')
    expect(PRD_AUTHORING_SKILL).toContain('Chosen: ... / Decided by: ... / Reason: ...')
    expect(PRD_AUTHORING_SKILL).toContain('1. **R1 [Flow/Requirement]**')
    expect(PRD_AUTHORING_SKILL).toContain('file paths, and function signatures with dev bots')
    expect(WORK_BREAKDOWN_SKILL).toContain('## 3. Coverage Check')
    expect(WORK_BREAKDOWN_SKILL).toContain('| Requirement | Work item | Acceptance criterion |')
    expect(WORK_BREAKDOWN_SKILL).toContain('Checked — none')
    expect(WORK_BREAKDOWN_SKILL).toContain('mark it `OPEN`')
  })

  it('writes the updated SOUL.md to disk when creating a new bot home from a template', async () => {
    const root = await mkdtemp(join(tmpdir(), 'orca-bot-relay-home-'))
    const makeBot = (id: string, name: string): Bot => ({
      id,
      name,
      hostId: 'local',
      folder: id,
      folderWorkspaceId: 'fw-1',
      agent: 'claude',
      avatar: null,
      paused: false,
      permissionMode: 'ask',
      notifications: { needsPermission: true, taskComplete: true, couldNotFinish: true },
      members: [],
      slack: null,
      chatSessionId: null,
      linear: null,
      github: null,
      createdAt: 1,
      updatedAt: 1
    })

    try {
      const devDir = join(root, 'dev-bot')
      await writeBotHome(
        localBotHomeFilesystem,
        devDir,
        makeBot('dev-1', 'Dev Bot'),
        templateProposalSoul('Dev Bot', { purpose: 'Dev purpose' }, 'synapse-lab-dev')
      )
      const devSoul = await readFile(join(devDir, 'SOUL.md'), 'utf8')
      expect(devSoul).toContain(
        'orca orchestration send --to "bot:<planning bot name or id>" --type question'
      )
      expect(devSoul).toContain('needs-you')

      const ppDir = join(root, 'pp-bot')
      await writeBotHome(
        localBotHomeFilesystem,
        ppDir,
        makeBot('pp-1', '제품 기획'),
        templateProposalSoul('제품 기획', { purpose: 'Plan purpose' }, 'product-planning')
      )
      const ppSoul = await readFile(join(ppDir, 'SOUL.md'), 'utf8')
      expect(ppSoul).toContain('소유자 확인 중')
      expect(ppSoul).toContain('orca orchestration reply --id <msg>')
      expect(ppSoul).toContain('ask_question')
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })
})

describe('screen text language rules', () => {
  it.each(DEV_TEMPLATE_IDS)('%s SOUL requires English and Korean checks with screenshots', (id) => {
    const soul = templateProposalSoul('Test Bot', { purpose: 'Test purpose' }, id)
    expect(soul).toContain('support English and Korean by default')
    expect(soul).toContain('never report done with a screenshot of only one language')
  })

  it('product-planning SOUL puts English and Korean screenshots in acceptance criteria', () => {
    const soul = templateProposalSoul('Test Bot', { purpose: 'Test purpose' }, 'product-planning')
    expect(soul).toContain('put English and Korean support in its default acceptance criteria')
    expect(soul).toContain('screenshots showing the real screen in Korean and in English')
  })
})

describe('template i18n soulDo/soulDont isolation', () => {
  const MOBILE_WEB_DEPLOY_ONLY_PHRASES = [
    'mobile-web-deploy-ops',
    'CDN cache purges',
    'CDN 캐시 삭제',
    'no performance regression',
    '성능 저하 없음'
  ]
  const ANDROID_RELEASE_ONLY_PHRASES = [
    'android-release-ops',
    'Play Store/test-track uploads',
    'Play cannot downgrade installed users',
    'Play 스토어·테스트 트랙 업로드',
    'Google Play에서 이미 설치된 버전을'
  ]
  const IOS_RELEASE_ONLY_PHRASES = [
    'ios-release-ops',
    'App Store/TestFlight uploads',
    'App Store cannot downgrade installed users',
    'App Store·TestFlight 업로드',
    '30일 이내 일시 중지'
  ]

  it.each(DEV_TEMPLATE_IDS)(
    '%s keeps en.json and ko.json soul keys aligned and isolates deploy/release rules',
    async (templateId) => {
      const enTemplates = JSON.parse(
        await readFile(join(process.cwd(), 'src/renderer/src/i18n/locales/en.json'), 'utf8')
      ).bots.templates
      const koTemplates = JSON.parse(
        await readFile(join(process.cwd(), 'src/renderer/src/i18n/locales/ko.json'), 'utf8')
      ).bots.templates
      const mwbSoul =
        templateProposalSoul('Test Bot', { purpose: 'Test purpose' }, 'mobile-web-dev') ?? ''
      const andSoul =
        templateProposalSoul('Test Bot', { purpose: 'Test purpose' }, 'android-dev') ?? ''
      const iosSoul = templateProposalSoul('Test Bot', { purpose: 'Test purpose' }, 'ios-dev') ?? ''

      for (const section of ['soulDo', 'soulDont'] as const) {
        const enSection: Record<string, string> = enTemplates[templateId]?.[section] ?? {}
        const koSection: Record<string, string> = koTemplates[templateId]?.[section] ?? {}
        expect(Object.keys(koSection)).toEqual(Object.keys(enSection))

        for (const [index, text] of Object.entries(enSection)) {
          if (templateId === 'mobile-web-dev') {
            expect(mwbSoul, `${templateId}.${section}.${index}`).toContain(text)
          } else {
            for (const phrase of MOBILE_WEB_DEPLOY_ONLY_PHRASES) {
              expect(text, `en ${templateId}.${section}.${index}`).not.toContain(phrase)
            }
          }
          if (templateId === 'android-dev') {
            if (Number(index) >= 5) {
              expect(andSoul, `${templateId}.${section}.${index}`).toContain(text)
            }
          } else {
            for (const phrase of ANDROID_RELEASE_ONLY_PHRASES) {
              expect(text, `en ${templateId}.${section}.${index}`).not.toContain(phrase)
            }
          }
          if (templateId === 'ios-dev') {
            if (Number(index) >= 5) {
              expect(iosSoul, `${templateId}.${section}.${index}`).toContain(text)
            }
          } else {
            for (const phrase of IOS_RELEASE_ONLY_PHRASES) {
              expect(text, `en ${templateId}.${section}.${index}`).not.toContain(phrase)
            }
          }
        }
        for (const [index, text] of Object.entries(koSection)) {
          if (templateId !== 'mobile-web-dev') {
            for (const phrase of MOBILE_WEB_DEPLOY_ONLY_PHRASES) {
              expect(text, `ko ${templateId}.${section}.${index}`).not.toContain(phrase)
            }
          }
          if (templateId !== 'android-dev') {
            for (const phrase of ANDROID_RELEASE_ONLY_PHRASES) {
              expect(text, `ko ${templateId}.${section}.${index}`).not.toContain(phrase)
            }
          }
          if (templateId !== 'ios-dev') {
            for (const phrase of IOS_RELEASE_ONLY_PHRASES) {
              expect(text, `ko ${templateId}.${section}.${index}`).not.toContain(phrase)
            }
          }
        }
      }
    }
  )

  it('mobile-web-dev includes desktop responsive rules (8-11) and Impeccable Apache-2.0 notice', () => {
    const mwbSoul =
      templateProposalSoul('Test Bot', { purpose: 'Test purpose' }, 'mobile-web-dev') ?? ''
    expect(mwbSoul).toContain('Responsive Layout section of `mobile-web-design-a11y`')
    expect(MOBILE_WEB_DESIGN_A11Y_SKILL).toContain('## 3. Responsive Layout (Mobile to Desktop)')
    expect(MOBILE_WEB_DESIGN_A11Y_SKILL).toContain('Fit the Container First')
    expect(MOBILE_WEB_DESIGN_A11Y_SKILL).toContain('In-Between Widths & Orientation')
    expect(MOBILE_WEB_PLANNER_SKILL).toContain('before coding, list per width what changes')
    expect(MOBILE_WEB_TDD_TESTING_SKILL).toContain('Screenshots prove layout, not gestures.')
    expect(MOBILE_WEB_VERIFICATION_LOOP_SKILL).toContain('Responsive Layout (Tablet / Desktop):')
    expect(MOBILE_WEB_THIRD_PARTY_NOTICES).toContain('Impeccable (commit 35ee6dac)')
    expect(MOBILE_WEB_THIRD_PARTY_NOTICES).toContain('Apache License 2.0')
  })
})
