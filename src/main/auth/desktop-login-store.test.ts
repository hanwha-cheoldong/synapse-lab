import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { DESKTOP_LOGIN_SESSION_FILE, DesktopLoginStore } from './desktop-login-store'

const tempDirs: string[] = []

function makeTempDir(): string {
  const dir = mkdtempSync(path.join(tmpdir(), 'synapse-login-store-'))
  tempDirs.push(dir)
  return dir
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()
    if (dir) {
      rmSync(dir, { recursive: true, force: true })
    }
  }
})

describe('DesktopLoginStore', () => {
  it('starts unauthenticated when session file does not exist and rejects blank credentials', () => {
    const dir = makeTempDir()
    const store = new DesktopLoginStore(dir)

    expect(store.getSession()).toEqual({
      authenticated: false,
      username: null,
      displayName: null,
      loggedInAt: null
    })
    expect(store.login('   ', 'secret')).toEqual({
      ok: false,
      field: 'username',
      error: 'required'
    })
    expect(store.login('alice', '   ')).toEqual({
      ok: false,
      field: 'password',
      error: 'required'
    })
    expect(store.isAuthenticated()).toBe(false)
  })

  it('persists trimmed identity without storing password and survives restart until logout', () => {
    const dir = makeTempDir()
    const store = new DesktopLoginStore(dir)

    const result = store.login('  alice  ', 'my-secret-pw')
    expect(result.ok).toBe(true)
    if (!result.ok) {
      return
    }
    expect(result.session.authenticated).toBe(true)
    expect(result.session.username).toBe('alice')
    expect(result.session.displayName).toBe('alice')

    const rawFile = readFileSync(path.join(dir, DESKTOP_LOGIN_SESSION_FILE), 'utf8')
    expect(rawFile).not.toContain('my-secret-pw')

    // Re-read from a fresh store instance to simulate app restart.
    const restarted = new DesktopLoginStore(dir)
    expect(restarted.isAuthenticated()).toBe(true)
    expect(restarted.getSession().displayName).toBe('alice')

    restarted.logout()
    expect(restarted.isAuthenticated()).toBe(false)
    expect(new DesktopLoginStore(dir).isAuthenticated()).toBe(false)
  })
})
