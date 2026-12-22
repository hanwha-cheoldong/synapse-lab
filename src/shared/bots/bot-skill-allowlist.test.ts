import { describe, expect, it } from 'vitest'
import { defaultAllowedGlobalSkills } from './bot-skill-allowlist'
import { BOT_TEMPLATES } from './bot-templates'

const COMMON_ORCA_SKILLS = [
  'orca-cli',
  'orchestration',
  'orca-per-workspace-env',
  'orca-computer-use'
]

const EXPECTED_SKILLS_BY_TEMPLATE: Record<string, readonly string[]> = {
  'product-planning': [...COMMON_ORCA_SKILLS, 'orca-jira', 'jira-tickets'],
  'android-dev': [
    ...COMMON_ORCA_SKILLS,
    'orca-emulator-android',
    'code-review',
    'simplify',
    'security-review',
    'run'
  ],
  'ios-dev': [
    ...COMMON_ORCA_SKILLS,
    'orca-emulator',
    'code-review',
    'simplify',
    'security-review',
    'run'
  ],
  'mobile-web-dev': [
    ...COMMON_ORCA_SKILLS,
    'orca-emulator',
    'orca-emulator-android',
    'code-review',
    'simplify',
    'security-review',
    'run'
  ],
  'synapse-lab-dev': [
    ...COMMON_ORCA_SKILLS,
    'orca-plugin-authoring',
    'code-review',
    'simplify',
    'security-review',
    'run'
  ],
  'server-dev': [...COMMON_ORCA_SKILLS, 'code-review', 'simplify', 'security-review', 'run'],
  'pr-review': [...COMMON_ORCA_SKILLS, 'code-review', 'security-review'],
  'unreviewed-work': [...COMMON_ORCA_SKILLS, 'code-review', 'security-review'],
  'security-check': [...COMMON_ORCA_SKILLS, 'code-review', 'security-review'],
  'bug-investigation': [...COMMON_ORCA_SKILLS, 'run'],
  'dependency-updates': [...COMMON_ORCA_SKILLS, 'run'],
  'workspace-cleanup': [...COMMON_ORCA_SKILLS, 'run'],
  'ci-failures': [...COMMON_ORCA_SKILLS, 'run'],
  release: [...COMMON_ORCA_SKILLS, 'run'],
  'release-notes': COMMON_ORCA_SKILLS,
  'deploy-watch': COMMON_ORCA_SKILLS,
  support: COMMON_ORCA_SKILLS,
  feedback: COMMON_ORCA_SKILLS,
  'bug-intake': COMMON_ORCA_SKILLS,
  'issue-triage': COMMON_ORCA_SKILLS,
  briefing: COMMON_ORCA_SKILLS,
  'docs-upkeep': COMMON_ORCA_SKILLS,
  'spec-drafts': COMMON_ORCA_SKILLS,
  'backlog-cleanup': COMMON_ORCA_SKILLS,
  'incident-notes': COMMON_ORCA_SKILLS,
  'oncall-handoff': COMMON_ORCA_SKILLS,
  followup: COMMON_ORCA_SKILLS,
  standup: COMMON_ORCA_SKILLS,
  'email-digest': COMMON_ORCA_SKILLS,
  'meeting-prep': COMMON_ORCA_SKILLS
}

describe('defaultAllowedGlobalSkills', () => {
  it('covers all 30 built-in templates with exact Orca and Claude built-in skills', () => {
    expect(BOT_TEMPLATES).toHaveLength(30)
    expect(Object.keys(EXPECTED_SKILLS_BY_TEMPLATE).sort()).toEqual(
      BOT_TEMPLATES.map((template) => template.id).sort()
    )

    for (const template of BOT_TEMPLATES) {
      const actual = defaultAllowedGlobalSkills(template.id)
      expect(actual).toEqual(EXPECTED_SKILLS_BY_TEMPLATE[template.id])
      expect(actual).not.toContain('orca-linear')
      expect(actual).not.toContain('linear-tickets')
    }
  })

  it('grants only common Orca skills for custom or templateless bots', () => {
    expect(defaultAllowedGlobalSkills(undefined)).toEqual(COMMON_ORCA_SKILLS)
    expect(defaultAllowedGlobalSkills('custom-template')).toEqual(COMMON_ORCA_SKILLS)
  })
})
