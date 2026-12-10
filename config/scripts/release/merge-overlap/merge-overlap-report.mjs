import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { pathToFileURL } from 'node:url'

// Lists ledger files that an upstream merge changed, so the dev bot can re-check those Synapse Lab features by hand.
export const OVERLAP_MARKER = '<!-- synapse-lab-merge-overlap -->'

export function findOverlap(changedFiles, ledger) {
  const changed = new Set(changedFiles)
  const rows = []
  for (const feature of ledger.features) {
    const files = feature.files.filter((file) => changed.has(file))
    if (files.length > 0) {
      rows.push({ id: feature.id, title: feature.title, files })
    }
  }
  return rows
}

export function renderOverlapComment(rows, changedCount) {
  const lines = [OVERLAP_MARKER, '## Synapse Lab 기능 겹침 목록', '']
  if (rows.length === 0) {
    lines.push(
      `이 PR이 바꾼 ${changedCount}개 파일 중 기능 장부(\`docs/SYNAPSE_LAB_FEATURE_LEDGER.md\`)에 있는 파일은 없습니다.`
    )
  } else {
    lines.push(
      `이 PR이 바꾼 ${changedCount}개 파일 중 아래 파일은 Synapse Lab 기능이 들어 있는 파일입니다. 개발 봇은 각 파일에서 해당 기능이 살아있는지 확인하세요.`,
      '',
      '| 기능 | 파일 |',
      '|---|---|'
    )
    for (const row of rows) {
      lines.push(`| ${row.id} ${row.title} | ${row.files.map((f) => `\`${f}\``).join('<br>')} |`)
    }
  }
  lines.push(
    '',
    '`PR checks passed`의 `ratchets`가 기능 장부 문구·파일 잔존을 자동으로 검사합니다. 이 목록은 자동 검사가 못 보는 의미 변화를 사람이 확인하기 위한 것입니다.'
  )
  return lines.join('\n')
}

export function main(root, base, head) {
  const ledger = JSON.parse(
    readFileSync(path.join(root, 'config/synapse-lab-ledger/ledger.json'), 'utf8')
  )
  const changed = execFileSync(
    'git',
    ['diff', '--name-only', '--no-renames', `${base}...${head}`],
    {
      cwd: root,
      encoding: 'utf8',
      maxBuffer: 1 << 28
    }
  )
    .split('\n')
    .filter(Boolean)
  return renderOverlapComment(findOverlap(changed, ledger), changed.length)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [base, head] = process.argv.slice(2)
  if (!base || !head) {
    throw new Error('Usage: merge-overlap-report.mjs <base-sha> <head-sha>')
  }
  process.stdout.write(`${main(process.cwd(), base, head)}\n`)
}
