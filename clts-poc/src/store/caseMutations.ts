import { makeChildId } from '../lib/childId.ts'
import type { AuditAction, AuditEntry, Channel, ChildCase, Persisted, RehabEntry, User, WorkLine } from './types.ts'
import { hydrateCase } from './hydrate.ts'
import { changesBetween } from './changes.ts'

const DEMO_IP = '127.0.0.1'

export function sessionMinutes(state: Persisted, now = Date.now()) {
  if (!state.session) return 0
  return Math.max(0, Math.round((now - new Date(state.session.startedAt).getTime()) / 60000))
}

/** Looking at a record is not work on it. */
const isWork = (entry: AuditEntry) => Boolean(entry.entityId) && !['view', 'export', 'navigate'].includes(entry.action)

function addLine(log: WorkLine[], entry: AuditEntry): WorkLine[] {
  const { id, at, userId, userName, role, action, summaryKey, summaryParams, channel } = entry
  const line: WorkLine = { id, at, userId, userName, role, action, summaryKey, summaryParams, channel }
  // Each registration step saves the draft: a run of saves by one officer is one line.
  const last = log[0]
  const repeat = action !== 'create' && summaryKey === 'audit.draft' && last?.summaryKey === 'audit.draft' && last.userId === userId
  return repeat ? [{ ...line, action: last.action }, ...log.slice(1)] : [line, ...log]
}

/** Records made before work was kept with the child take over what the activity log still knows about them. */
export function withWorkLogs(state: Persisted): Persisted {
  const oldestFirst = [...state.audit].reverse()
  return {
    ...state,
    cases: state.cases.map((childCase) => {
      if (childCase.workLog?.length) return childCase
      return { ...childCase, workLog: oldestFirst.filter((entry) => isWork(entry) && entry.entityId === childCase.id).reduce(addLine, [] as WorkLine[]) }
    }),
  }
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
  // Every change passes here, from the portal and the phone, so no officer's work can miss the child's record.
  const cases = isWork(entry) ? state.cases.map((item) => (item.id === entityId ? { ...item, workLog: addLine(item.workLog ?? [], entry) } : item)) : state.cases
  return { ...state, cases, audit: [entry, ...state.audit].slice(0, 600) }
}

export function requireUser(state: Persisted) {
  if (!state.session) return null
  // Switching an account off ends its session everywhere at once.
  return state.users.find((user) => user.id === state.session?.userId && user.active) ?? null
}

/** Every save of a case passes here, so a correction to a sent record always leaves its old value behind. */
export function patchCase(state: Persisted, id: string, recipe: (childCase: ChildCase) => ChildCase) {
  return {
    ...state,
    cases: state.cases.map((childCase) => {
      if (childCase.id !== id) return childCase
      const next = recipe(childCase)
      const moved = next.status !== childCase.status || next.districtId !== childCase.districtId
      const saved = hydrateCase(moved ? { ...next, statusSince: new Date().toISOString() } : next)
      const changes = changesBetween(childCase, saved, state.session?.userId ?? '')
      return changes.length > 0 ? { ...saved, changes: [...changes, ...childCase.changes] } : saved
    }),
  }
}

export function nextChildId(cases: ChildCase[], districtId: string, blockId: string) {
  let max = 0
  for (const childCase of cases) {
    const value = Number(childCase.childId.split('-').at(-1))
    if (!Number.isNaN(value)) max = Math.max(max, value)
  }
  return makeChildId(districtId, blockId, String(new Date().getFullYear()), String(max + 1).padStart(5, '0'))
}

export function mergeRehab(current: RehabEntry[], updates: RehabEntry[]) {
  return current.map((entry) => {
    const next = updates.find((item) => item.schemeId === entry.schemeId)
    return next ? { ...entry, ...next, recommended: entry.recommended } : entry
  })
}
