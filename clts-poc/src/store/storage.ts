import auditSeedJson from '../data/audit-seed.json'
import mobileConfig from '../data/mobile-app.json'
import type { AuditEntry, Channel, Locale, Persisted, QueuedRescue } from './types.ts'
import { freshCases } from './hydrate.ts'

/** Cases, audit, alerts and the field outbox: shared by the web portal and the mobile app. */
export const STORAGE_KEY = mobileConfig.storage.sharedKey
/** The mobile app signs in separately, so the phone and the portal can hold different users. */
export const MOBILE_SESSION_KEY = mobileConfig.storage.sessionKey

type Session = Persisted['session']

export function freshState(locale: Locale = 'hi'): Persisted {
  return {
    version: 1,
    cases: freshCases(),
    audit: structuredClone(auditSeedJson) as unknown as AuditEntry[],
    seenAlerts: [],
    fieldQueue: structuredClone(mobileConfig.seedOutbox) as QueuedRescue[],
    locale,
    session: null,
  }
}

/** Parses the shared record; returns null when it is missing or from another version. */
export function parsePersisted(raw: string | null): Persisted | null {
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as Persisted
    if (parsed.version !== 1 || !Array.isArray(parsed.cases)) return null
    return {
      version: 1,
      cases: parsed.cases,
      audit: Array.isArray(parsed.audit) ? parsed.audit : [],
      seenAlerts: Array.isArray(parsed.seenAlerts) ? parsed.seenAlerts : [],
      fieldQueue: Array.isArray(parsed.fieldQueue) ? parsed.fieldQueue : [],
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

function write(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key)
    // Writing an unchanged value is skipped, so two open tabs never echo each other.
    else if (localStorage.getItem(key) !== value) localStorage.setItem(key, value)
  } catch {
    // Storage full (photos) or blocked: keep working in memory for this session.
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

export function loadState(channel: Channel = 'web'): Persisted {
  const shared = mergeSeed(parsePersisted(read(STORAGE_KEY)) ?? freshState(readLocaleFallback()))
  if (channel === 'mobile') return { ...shared, session: parseSession(read(MOBILE_SESSION_KEY)) }
  return shared
}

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

export function saveState(state: Persisted, channel: Channel = 'web') {
  if (channel === 'mobile') {
    // Keep the phone's sign-in on its own key and leave the portal's sign-in untouched.
    write(MOBILE_SESSION_KEY, state.session ? JSON.stringify(state.session) : null)
    const portalSession = parsePersisted(read(STORAGE_KEY))?.session ?? null
    write(STORAGE_KEY, JSON.stringify({ ...state, session: portalSession }))
    return
  }
  write(STORAGE_KEY, JSON.stringify(state))
}
