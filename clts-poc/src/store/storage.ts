import auditSeedJson from '../data/audit-seed.json'
import mobileConfig from '../data/mobile-app.json'
import { todayISO } from '../lib/format.ts'
import type { AuditEntry, Channel, Locale, Persisted, QueuedRescue, User } from './types.ts'
import { freshCases } from './hydrate.ts'
import { SCREEN_ACCESS } from '../app/access.ts'
import { upgradeChildIds } from '../lib/childId.ts'
import { readSettings } from './settings.ts'
import { seedUsers } from '../data/masters.ts'

/** Cases, audit, alerts and the field outbox: shared by the web portal and the mobile app. */
export const STORAGE_KEY = mobileConfig.storage.sharedKey
/** The mobile app signs in separately, so the phone and the portal can hold different users. */
export const MOBILE_SESSION_KEY = mobileConfig.storage.sessionKey
/**
 * Who is signed in to the portal. Kept apart from the records: every open tab saves the records, and a tab
 * holding an older copy must never bring back the officer who was signed in before.
 */
export const PORTAL_SESSION_KEY = mobileConfig.storage.portalSessionKey

export const sessionKeyOf = (channel: Channel) => (channel === 'mobile' ? MOBILE_SESSION_KEY : PORTAL_SESSION_KEY)

type Session = Persisted['session']

function freshAudit(cases: Persisted['cases']): AuditEntry[] {
  const today = todayISO()
  const lead = new Set(cases.filter((item) => item.demoLead).map((item) => item.id))
  return (structuredClone(auditSeedJson) as unknown as AuditEntry[]).map((entry) =>
    lead.has(entry.entityId) ? { ...entry, at: `${today}${entry.at.slice(10)}` } : entry,
  )
}

export function freshState(locale: Locale = 'hi'): Persisted {
  const cases = freshCases()
  return {
    version: 1,
    cases,
    audit: freshAudit(cases),
    seenAlerts: [],
    fieldQueue: structuredClone(mobileConfig.seedOutbox) as QueuedRescue[],
    users: structuredClone(seedUsers),
    settings: readSettings(null),
    locale,
    session: null,
  }
}

/** Records saved before accounts could be edited have no list of their own: they get the starting accounts. */
function readUsers(raw: unknown): User[] {
  const rows = Array.isArray(raw) ? (raw as User[]).filter((item) => item && typeof item.id === 'string' && typeof item.username === 'string' && item.role in SCREEN_ACCESS) : []
  if (rows.length === 0) return structuredClone(seedUsers)
  // Browsers used before the sample officers existed get them too, but never beside an account that already has the post.
  const known = new Set(rows.flatMap((item) => [item.id, item.username.toLowerCase(), `${item.role}:${item.districtId}`]))
  const extra = seedUsers.filter((item) => item.sample && !known.has(item.id) && !known.has(item.username) && !known.has(`${item.role}:${item.districtId}`))
  return extra.length > 0 ? [...rows, ...structuredClone(extra)] : rows
}

/** A starting account whose name changed. Browsers that saved the old name get the new one; a name the administrator typed stays. */
const RENAMED = { id: 'leo-gaya', name: 'Ramesh Kumar', nameHi: 'रमेश कुमार' }

function renameUsers(users: User[]): User[] {
  const seed = seedUsers.find((item) => item.id === RENAMED.id)
  if (!seed) return users
  return users.map((item) =>
    item.id === RENAMED.id
      ? { ...item, name: item.name === RENAMED.name ? seed.name : item.name, nameHi: item.nameHi === RENAMED.nameHi ? seed.nameHi : item.nameHi }
      : item,
  )
}

function renameAudit(audit: AuditEntry[]): AuditEntry[] {
  const seed = seedUsers.find((item) => item.id === RENAMED.id)
  if (!seed) return audit
  return audit.map((entry) =>
    entry.userId === RENAMED.id && entry.userName === RENAMED.name
      ? {
          ...entry,
          userName: seed.name,
          ...(entry.summaryParams?.name === RENAMED.name ? { summaryParams: { ...entry.summaryParams, name: seed.name } } : {}),
        }
      : entry,
  )
}

/** Parses the shared record; returns null when it is missing or from another version. */
export function parsePersisted(raw: string | null): Persisted | null {
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as Persisted
    if (parsed.version !== 1 || !Array.isArray(parsed.cases)) return null
    return {
      version: 1,
      ...upgradeChildIds(parsed.cases, Array.isArray(parsed.audit) ? renameAudit(parsed.audit) : []),
      seenAlerts: Array.isArray(parsed.seenAlerts) ? parsed.seenAlerts : [],
      fieldQueue: Array.isArray(parsed.fieldQueue) ? parsed.fieldQueue : [],
      users: renameUsers(readUsers(parsed.users)),
      settings: readSettings(parsed.settings),
      locale: parsed.locale === 'en' ? 'en' : 'hi',
      session: parsed.session ?? null,
    }
  } catch {
    return null
  }
}

export function parseSession(raw: string | null): Session {
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as Session
    return parsed && typeof parsed.userId === 'string' && typeof parsed.startedAt === 'string' ? parsed : null
  } catch {
    return null
  }
}

function read(key: string) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

/** Returns false when the browser refused to save (storage full of photographs, or blocked). */
function write(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key)
    // Writing an unchanged value is skipped, so two open tabs never echo each other.
    else if (localStorage.getItem(key) !== value) localStorage.setItem(key, value)
    return true
  } catch {
    return false
  }
}

function mergeSeed(state: Persisted): Persisted {
  const caseIds = new Set(state.cases.map((item) => item.id))
  const extraCases = freshCases().filter((item) => !caseIds.has(item.id))
  const auditIds = new Set(state.audit.map((item) => item.id))
  const extraAudit = (structuredClone(auditSeedJson) as unknown as AuditEntry[]).filter((item) => !auditIds.has(item.id))
  if (extraCases.length === 0 && extraAudit.length === 0) return state
  return {
    ...state,
    cases: [...state.cases, ...extraCases],
    audit: [...state.audit, ...extraAudit].sort((a, b) => b.at.localeCompare(a.at)),
  }
}

/** Sign-ins saved with the records by an earlier version move to their own key, once. */
function moveOldSession() {
  const old = parsePersisted(read(STORAGE_KEY))?.session
  if (old && read(PORTAL_SESSION_KEY) === null) saveSession('web', old)
}

export function loadState(channel: Channel = 'web'): Persisted {
  moveOldSession()
  const shared = mergeSeed(parsePersisted(read(STORAGE_KEY)) ?? freshState(readLocaleFallback()))
  return { ...shared, session: readSession(channel) }
}

/** The officer signed in at this moment, straight from storage. */
export function readSession(channel: Channel): Session {
  return parseSession(read(sessionKeyOf(channel)))
}

/** Saves a sign-in, or a sign-out (null), at once. */
export function saveSession(channel: Channel, session: Session) {
  const key = sessionKeyOf(channel)
  const value = session ? JSON.stringify(session) : null
  if (write(key, value)) return
  // Storage is full: give up the old sign-in first. A wrong officer must not be left behind.
  write(key, null)
  write(key, value)
}

/** The saved records as text, to notice whether another tab has changed them. */
export const readRaw = () => read(STORAGE_KEY)

export function readLocaleFallback(): Locale {
  try {
    const raw = read(STORAGE_KEY)
    if (!raw) return 'hi'
    const parsed = JSON.parse(raw) as { locale?: string }
    return parsed.locale === 'en' ? 'en' : 'hi'
  } catch {
    return 'hi'
  }
}

/** Saves the records, without the sign-in. Returns the text saved, or null when the browser refused. */
export function saveState(state: Persisted): string | null {
  const raw = JSON.stringify({ ...state, session: null })
  return write(STORAGE_KEY, raw) ? raw : null
}
