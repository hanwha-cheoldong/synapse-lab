#!/usr/bin/env node
// Resolves each conflict hunk of one file by strategy, optionally branding string literals taken from theirs.
// Usage: node resolve-conflict-hunks.mjs <file> <strategy[,strategy...]> [--brand] [--cobot] [--prose]
//   strategy per hunk (the last repeats): ours | theirs | ot (ours then theirs) | to (theirs then ours)
import { readFileSync, writeFileSync } from 'node:fs'
import { brandEnglish, cobotEnglish } from './brand-transforms.mjs'

const [file, strategyArg, ...flags] = process.argv.slice(2)
const brand = flags.includes('--brand')
const cobot = flags.includes('--cobot')
const prose = flags.includes('--prose')
const strategies = strategyArg.split(',')
const STRING_LITERAL = /'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/g

function transformText(text) {
  return text
    .split(/(\{\{[^}]*\}\}|\$\{[^}]*\}|`[^`]*`)/)
    .map((part) => {
      if (
        part.startsWith('{{') ||
        part.startsWith('${') ||
        (part.startsWith('`') && part.length > 1)
      ) {
        return part
      }
      let next = brand ? brandEnglish(part) : part
      if (cobot) {
        next = cobotEnglish(next)
      }
      return next
    })
    .join('')
}

function transformLine(line) {
  if (/^\s*(\/\/|\*|\/\*)/.test(line)) {
    return line
  }
  return line.replace(STRING_LITERAL, (literal) => {
    const body = literal.slice(1, -1)
    return body.includes(' ') ? literal[0] + transformText(body) + literal[0] : literal
  })
}

function transformBlock(lines) {
  if (!brand && !cobot) {
    return lines
  }
  if (prose) {
    return lines.map((line) => (/Telegram|BotFather|bot:</.test(line) ? line : transformText(line)))
  }
  return lines.map(transformLine)
}

const source = readFileSync(file, 'utf8').split('\n')
const out = []
let hunks = 0
for (let index = 0; index < source.length; index++) {
  if (!source[index].startsWith('<<<<<<< ')) {
    out.push(source[index])
    continue
  }
  const ours = []
  const theirs = []
  let current = ours
  for (index++; !source[index].startsWith('>>>>>>> '); index++) {
    if (source[index].startsWith('||||||| ')) {
      current = []
    } else if (source[index] === '=======') {
      current = theirs
    } else {
      current.push(source[index])
    }
  }
  const strategy = strategies[Math.min(hunks++, strategies.length - 1)]
  const branded = transformBlock(theirs)
  out.push(
    ...{ ours, theirs: branded, ot: [...ours, ...branded], to: [...branded, ...ours] }[strategy]
  )
}
writeFileSync(file, out.join('\n'))
console.log(`${file}: ${hunks} hunks`)
