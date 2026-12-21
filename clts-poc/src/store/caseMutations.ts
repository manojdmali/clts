import type { AuditAction, AuditEntry, Channel, ChildCase, Persisted, RehabEntry, User } from './types.ts'
import { hydrateCase } from './hydrate.ts'
import { userById } from '../data/masters.ts'

const DEMO_IP = '127.0.0.1'

export function sessionMinutes(state: Persisted, now = Date.now()) {
  if (!state.session) return 0
  return Math.max(0, Math.round((now - new Date(state.session.startedAt).getTime()) / 60000))
}

export function withAudit(
  state: Persisted,
  user: User,
  action: AuditAction,
  summaryKey: string,
  summaryParams: Record<string, string>,
  entityId = '',
  channel: Channel = 'web',
): Persisted {
  const entry: AuditEntry = {
    id: `aud-${crypto.randomUUID()}`,
    at: new Date().toISOString(),
    userId: user.id,
    userName: user.name,
    role: user.role,
    action,
    entityId,
    summaryKey,
    summaryParams,
    ip: DEMO_IP,
    sessionMinutes: sessionMinutes(state),
    channel,
  }
  if (action === 'view') {
    const last = state.audit[0]
    if (
      last &&
      last.action === 'view' &&
      last.entityId === entityId &&
      last.userId === user.id &&
      Date.now() - new Date(last.at).getTime() < 1500
    ) {
      return state
    }
  }
  return { ...state, audit: [entry, ...state.audit].slice(0, 400) }
}

export function requireUser(state: Persisted) {
  if (!state.session) return null
  return userById(state.session.userId) ?? null
}

export function patchCase(state: Persisted, id: string, recipe: (childCase: ChildCase) => ChildCase) {
  return {
    ...state,
    cases: state.cases.map((childCase) => (childCase.id === id ? hydrateCase(recipe(childCase)) : childCase)),
  }
}

export function nextChildId(cases: ChildCase[]) {
  let max = 0
  for (const childCase of cases) {
    const value = Number(childCase.childId.split('-').at(-1))
    if (!Number.isNaN(value)) max = Math.max(max, value)
  }
  return `BR-CLTS-2026-${String(max + 1).padStart(5, '0')}`
}

export function mergeRehab(current: RehabEntry[], updates: RehabEntry[]) {
  return current.map((entry) => {
    const next = updates.find((item) => item.schemeId === entry.schemeId)
    return next ? { ...entry, ...next, recommended: entry.recommended } : entry
  })
}
