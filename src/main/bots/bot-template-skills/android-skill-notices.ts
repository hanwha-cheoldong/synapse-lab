// Attribution that travels into a bot's home with the android-dev skill text adapted from public repositories.
import { APACHE_LICENSE_TEXT } from './apache-license'

type Source = { repo: string; commit: string; adapted: string; copyright?: string }

const ANDROID_SKILLS = { repo: 'android/skills', commit: 'c3391a1fd074' }
const SILVERMOON = { repo: 'new-silvermoon/awesome-android-agent-skills', commit: '82900eacc8db' }
const SKYDOVES = 'Copyright 2026 Jaewoong Eum (skydoves)'

const APACHE_SOURCES: Record<string, readonly Source[]> = {
  'android-compose-patterns': [
    {
      ...ANDROID_SKILLS,
      adapted: '`system/edge-to-edge`, `jetpack-compose/adaptive`, `navigation/navigation-3`'
    },
    { ...SILVERMOON, adapted: '`android-accessibility`' }
  ],
  'kotlin-tdd-testing': [
    { ...ANDROID_SKILLS, adapted: '`testing/testing-setup`' },
    {
      repo: 'skydoves/android-testing-skills',
      commit: '8665ed59643c',
      adapted: 'Compose test structure, semantics, Hilt, and test clock skills',
      copyright: SKYDOVES
    }
  ],
  'android-clean-architecture': [
    { ...SILVERMOON, adapted: '`android-data-layer`, `android-retrofit`' }
  ],
  'android-compose-performance': [
    { ...ANDROID_SKILLS, adapted: '`jetpack-compose/jetpack-compose-performance`' },
    {
      repo: 'skydoves/compose-performance-skills',
      commit: '1b32f81724c0',
      adapted: '`audit/auditing-compose-performance`',
      copyright: SKYDOVES
    }
  ]
}

const MATERIAL3_NOTICE = `# Third-party notice

Parts of this skill are adapted from \`skills/material-3\` of https://github.com/hamen/material-3-skill (commit 14385f2bf380).

Modifications: rewritten as a concise Jetpack Compose summary in which the project's own design system takes precedence. No upstream files or scripts are copied.

MIT License

Copyright (c) 2026 CWTI Ltd

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
`

export function androidSkillNotices(skill: string): Readonly<Record<string, string>> {
  const sources = APACHE_SOURCES[skill]
  if (!sources) {
    return { 'references/third-party-notices.md': MATERIAL3_NOTICE }
  }
  const sections = sources.map(
    (source) =>
      `## ${source.repo} (commit ${source.commit})
- Source: https://github.com/${source.repo}
- License: Apache License 2.0 (full text in \`references/apache-2.0.txt\`; no \`NOTICE\` file at this commit)
${source.copyright ? `- ${source.copyright}\n` : ''}- Adapted: ${source.adapted}`
  )
  return {
    'references/third-party-notices.md': `# Third-party notices

Parts of this skill are adapted from the sources below. They were rewritten and condensed into short rules; no upstream files or scripts are copied, and upstream instructions to raise \`targetSdk\` are removed.

${sections.join('\n\n')}
`,
    'references/apache-2.0.txt': APACHE_LICENSE_TEXT
  }
}
