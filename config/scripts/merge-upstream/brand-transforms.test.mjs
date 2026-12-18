import { strict as assert } from 'node:assert'
import { test } from 'vitest'

import { brandEnglish, brandKorean, cobotEnglish, cobotKorean } from './brand-transforms.mjs'

test('English branding keeps the cloud product, handles and identifiers', () => {
  assert.equal(
    brandEnglish('Sign in to Orca Cloud from Orca'),
    'Sign in to Orca Cloud from Synapse Lab'
  )
  assert.equal(
    brandEnglish('Ask @Orca about an Orca server'),
    'Ask @Orca about a Synapse Lab server'
  )
  assert.equal(brandEnglish('Open ~/.orca/Orca.json'), 'Open ~/.orca/Orca.json')
})

test('Korean branding swaps the particle for a consonant-final name', () => {
  assert.equal(brandKorean('Orca가 시작됩니다'), 'Synapse Lab이 시작됩니다')
  assert.equal(brandKorean('Orca로 이동'), 'Synapse Lab으로 이동')
  assert.equal(brandKorean('Orca Cloud에 연결'), 'Orca Cloud에 연결')
})

test('CoBot wording does not double-prefix or touch identifiers', () => {
  assert.equal(
    cobotEnglish('Ask the bot, then open bots.json'),
    'Ask the CoBot, then open bots.json'
  )
  assert.equal(cobotKorean('코봇과 봇'), '코봇과 코봇')
})
