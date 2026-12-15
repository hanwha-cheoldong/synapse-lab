import { randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import {
  UNAUTHENTICATED_DESKTOP_LOGIN_SESSION,
  type DesktopLoginResult,
  type DesktopLoginSession
} from '../../shared/auth/desktop-login-types'

export const DESKTOP_LOGIN_SESSION_FILE = 'synapse-login-session.json'

type DesktopLoginListener = (session: DesktopLoginSession) => void

function parseSessionRecord(raw: unknown): DesktopLoginSession {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return UNAUTHENTICATED_DESKTOP_LOGIN_SESSION
  }
  const authenticated = 'authenticated' in raw ? raw.authenticated : undefined
  if (authenticated !== true) {
    return UNAUTHENTICATED_DESKTOP_LOGIN_SESSION
  }
  const rawUsername = 'username' in raw ? raw.username : undefined
  const username = typeof rawUsername === 'string' ? rawUsername.trim() : ''
  if (!username) {
    return UNAUTHENTICATED_DESKTOP_LOGIN_SESSION
  }
  const rawDisplayName = 'displayName' in raw ? raw.displayName : undefined
  const displayName =
    typeof rawDisplayName === 'string' && rawDisplayName.trim() ? rawDisplayName.trim() : username
  const rawLoggedInAt = 'loggedInAt' in raw ? raw.loggedInAt : undefined
  const loggedInAt =
    typeof rawLoggedInAt === 'number' && Number.isFinite(rawLoggedInAt) ? rawLoggedInAt : null
  return {
    authenticated: true,
    username,
    displayName,
    loggedInAt
  }
}

export class DesktopLoginStore {
  private readonly getUserDataDir: () => string
  private readonly listeners = new Set<DesktopLoginListener>()
  private cachedSession: DesktopLoginSession | null = null

  constructor(userDataDirOrResolver: string | (() => string)) {
    this.getUserDataDir =
      typeof userDataDirOrResolver === 'function'
        ? userDataDirOrResolver
        : () => userDataDirOrResolver
  }

  private filePath(): string {
    return path.join(this.getUserDataDir(), DESKTOP_LOGIN_SESSION_FILE)
  }

  private readFromDisk(): DesktopLoginSession {
    const file = this.filePath()
    if (!existsSync(file)) {
      return UNAUTHENTICATED_DESKTOP_LOGIN_SESSION
    }
    try {
      const content = readFileSync(file, 'utf8')
      return parseSessionRecord(JSON.parse(content))
    } catch {
      return UNAUTHENTICATED_DESKTOP_LOGIN_SESSION
    }
  }

  private writeToDisk(session: DesktopLoginSession): void {
    const file = this.filePath()
    const dir = path.dirname(file)
    mkdirSync(dir, { recursive: true })
    const tmp = `${file}.${process.pid}.${randomUUID()}.tmp`
    writeFileSync(tmp, `${JSON.stringify(session, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 })
    renameSync(tmp, file)
  }

  private emit(session: DesktopLoginSession): void {
    for (const listener of this.listeners) {
      listener(session)
    }
  }

  getSession(): DesktopLoginSession {
    if (this.cachedSession === null) {
      this.cachedSession = this.readFromDisk()
    }
    return this.cachedSession
  }

  isAuthenticated(): boolean {
    return this.getSession().authenticated
  }

  login(username: string, password: string): DesktopLoginResult {
    const trimmedUsername = typeof username === 'string' ? username.trim() : ''
    if (!trimmedUsername) {
      return { ok: false, field: 'username', error: 'required' }
    }
    const trimmedPassword = typeof password === 'string' ? password.trim() : ''
    if (!trimmedPassword) {
      return { ok: false, field: 'password', error: 'required' }
    }
    // Never persist the password; only keep the non-secret display identity.
    const nextSession: DesktopLoginSession = {
      authenticated: true,
      username: trimmedUsername,
      displayName: trimmedUsername,
      loggedInAt: Date.now()
    }
    this.writeToDisk(nextSession)
    this.cachedSession = nextSession
    this.emit(nextSession)
    return { ok: true, session: nextSession }
  }

  logout(): DesktopLoginSession {
    this.writeToDisk(UNAUTHENTICATED_DESKTOP_LOGIN_SESSION)
    this.cachedSession = UNAUTHENTICATED_DESKTOP_LOGIN_SESSION
    this.emit(UNAUTHENTICATED_DESKTOP_LOGIN_SESSION)
    return UNAUTHENTICATED_DESKTOP_LOGIN_SESSION
  }

  onChanged(listener: DesktopLoginListener): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }
}

let activeStore: DesktopLoginStore | null = null

export function setActiveDesktopLoginStore(store: DesktopLoginStore | null): void {
  activeStore = store
}

export function getActiveDesktopLoginStore(): DesktopLoginStore | null {
  return activeStore
}

export function isDesktopLoginAuthenticated(): boolean {
  return activeStore ? activeStore.isAuthenticated() : true
}
