import type { AuditAction, AuditEntry, Channel, ChildCase, Persisted, RehabEntry, User } from './types.ts'
import { hydrateCase } from './hydrate.ts'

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
  if (action === 'navigate') {
    // One line per visit: skip a repeat of the same section by the same person.
    const lastVisit = state.audit.find((item) => item.userId === user.id && item.action === 'navigate')
    if (lastVisit && lastVisit.summaryParams.section === summaryParams.section && Date.now() - new Date(lastVisit.at).getTime() < 60_000) {
      return state
    }
  }
  return { ...state, audit: [entry, ...state.audit].slice(0, 600) }
}

export function requireUser(state: Persisted) {
  if (!state.session) return null
  // Switching an account off ends its session everywhere at once.
  return state.users.find((user) => user.id === state.session?.userId && user.active) ?? null
}

export function patchCase(state: Persisted, id: string, recipe: (childCase: ChildCase) => ChildCase) {
  return {
    ...state,
    cases: state.cases.map((childCase) => {
      if (childCase.id !== id) return childCase
      const next = recipe(childCase)
      const moved = next.status !== childCase.status || next.districtId !== childCase.districtId
      return hydrateCase(moved ? { ...next, statusSince: new Date().toISOString() } : next)
    }),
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
