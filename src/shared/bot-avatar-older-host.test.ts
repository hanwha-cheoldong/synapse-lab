import { describe, expect, it } from 'vitest'
import { botAvatarForHost, pickableBotMascotIds, randomMascotAvatar } from './bot-avatar'

// An older host refuses a bots.create or bots.update naming a mascot it doesn't know.
describe('mascots sent to an older host', () => {
  it('sends the stand-in, and never offers or picks the newer ids', () => {
    expect(botAvatarForHost('mascot:UXD', false)).toBe('mascot:D1')
    expect(botAvatarForHost('mascot:PLN', false)).toBe('mascot:O1')
    expect(botAvatarForHost('mascot:ELC', false)).toBe('mascot:T1')
    expect(botAvatarForHost('mascot:PLN', true)).toBe('mascot:PLN')
    expect(botAvatarForHost('mascot:AND', false)).toBe('mascot:AND')
    expect(pickableBotMascotIds(false)).not.toContain('PLN')
    expect(pickableBotMascotIds(false)).not.toContain('ELC')
    // The picker saves a choice by index, so the older list must be the newer one's start.
    const older = pickableBotMascotIds(false)
    expect(pickableBotMascotIds(true).slice(0, older.length)).toEqual(older)
    expect(randomMascotAvatar(null, () => 0.9999, false)).toBe('mascot:MWB')
  })
})
