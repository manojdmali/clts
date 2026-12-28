import type { ChildCase, RoleId, Settings, User } from './types.ts'
import { schemeById } from '../lib/schemes.ts'
import { slaGroup, slaOf } from './sla.ts'
import { sirFiled } from './records.ts'
import { DEPARTMENT_OF, awaitsProduction, canViewCase, careNoteDue, droppedOut, failureOpen, isLate, isPastDay, needsAdmission, nextVisitOn, schemeWaiting, stepClock, toAnswer, visitDue, waitingRoles, workQueue } from './workflow.ts'

export type AlertKind = 'cwc_overdue' | 'cwc_due' | 'inquiry_pending' | 'rehab_pending' | 'dbt_pending' | 'step_late' | 'sir_due' | 'sir_late' | 'order_late' | 'admission_due' | 're_rescue' | 'dropout' | 'visit_due' | 'care_due' | 'recommendation'

export interface AlertItem {
  id: string
  caseId: string
  childId: string
  kind: AlertKind
  tone: 'danger' | 'warn' | 'info'
  at: string
}

/** long and recent: past the time allowed. now: something to do now. track: under way and within time. */
export const ALERT_GROUPS = ['long', 'recent', 'now', 'track'] as const
export type AlertGroup = (typeof ALERT_GROUPS)[number]

export function alertGroup(alert: AlertItem, childCase: ChildCase | undefined, settings: Settings): AlertGroup {
  if (alert.tone === 'danger') return childCase && slaGroup(slaOf(childCase, settings)) === 'long' ? 'long' : 'recent'
  return ['sir_due', 'inquiry_pending', 'rehab_pending', 'dbt_pending'].includes(alert.kind) ? 'track' : 'now'
}

function deriveAlerts(user: User, cases: ChildCase[], settings: Settings): AlertItem[] {
  const alerts: AlertItem[] = []
  for (const childCase of cases) {
    // Runs until the committee records the production, even after the record is verified.
    if (awaitsProduction(childCase)) {
      const overdue = isPastDay(childCase)
      alerts.push({
        id: `${childCase.id}:${overdue ? 'cwc_overdue' : 'cwc_due'}`,
        caseId: childCase.id,
        childId: childCase.childId,
        kind: overdue ? 'cwc_overdue' : 'cwc_due',
        tone: overdue ? 'danger' : 'warn',
        at: childCase.rescueDate,
      })
    }
    // Past the time limit that runs now. While the child waits to be produced, the 24-hour rule above already says it.
    const late = !awaitsProduction(childCase) && isLate(childCase, settings)
    const clock = stepClock(childCase, settings)
    const add = (kind: AlertKind, tone: AlertItem['tone'], at: string, key = kind as string) =>
      alerts.push({ id: `${childCase.id}:${key}`, caseId: childCase.id, childId: childCase.childId, kind, tone, at })
    if (late && clock?.kind === 'sir') add('sir_late', 'danger', clock.dueOn)
    else if (late && clock?.kind === 'order') add('order_late', 'danger', clock.dueOn)
    else if (late) add('step_late', 'danger', childCase.statusSince, `step_late:${childCase.status}`)
    const visitOn = nextVisitOn(childCase, settings)
    if (visitDue(childCase, settings)) add('visit_due', 'warn', visitOn || childCase.statusSince, `visit_due:${visitOn || 'first'}`)
    if (careNoteDue(childCase, settings)) add('care_due', 'warn', childCase.cwc?.orderDate ?? childCase.updatedAt, `care_due:${childCase.cciNotes.length}`)
    if (needsAdmission(childCase)) add('admission_due', 'warn', childCase.cwc?.orderDate || childCase.producedOn)
    if (failureOpen(childCase)) add('re_rescue', 'warn', childCase.rescueDate)
    if (droppedOut(childCase)) add('dropout', 'warn', childCase.followUps[0].date, `dropout:${childCase.followUps[0].id}`)
    const unanswered = user.role === 'admin' && childCase.status !== 'closed' ? childCase.recommendations.filter((item) => !item.answer) : toAnswer(user, childCase)
    for (const item of unanswered) add('recommendation', 'warn', item.date, item.id)
    if (childCase.status === 'ls_verified' && !awaitsProduction(childCase) && !late) {
      const kind = sirFiled(childCase.sir) ? 'inquiry_pending' : 'sir_due'
      alerts.push({
        id: `${childCase.id}:${kind}`,
        caseId: childCase.id,
        childId: childCase.childId,
        kind,
        tone: 'warn',
        at: childCase.producedOn || childCase.rescueDate,
      })
    }
    const rehabOpen = ['cwc_ordered', 'rehab_in_progress'].includes(childCase.status)
    if (rehabOpen && !late && childCase.rehab.some((entry) => entry.recommended && !entry.enrolled)) {
      alerts.push({
        id: `${childCase.id}:rehab_pending`,
        caseId: childCase.id,
        childId: childCase.childId,
        kind: 'rehab_pending',
        tone: 'info',
        at: childCase.cwc?.orderDate || childCase.rescueDate,
      })
    }
    const dbtOpen = ['rehab_in_progress', 'card_issued', 'monitoring'].includes(childCase.status)
    if (dbtOpen && childCase.rehab.some((entry) => entry.enrolled && !entry.completed && entry.dbtStatus === 'pending')) {
      alerts.push({
        id: `${childCase.id}:dbt_pending`,
        caseId: childCase.id,
        childId: childCase.childId,
        kind: 'dbt_pending',
        tone: 'warn',
        at: childCase.updatedAt,
      })
    }
  }
  return alerts.sort((a, b) => (a.tone === 'danger' ? -1 : 1) - (b.tone === 'danger' ? -1 : 1))
}

/** Whether this role is the one that can act on the alert. Supervisors get only what is already late; the administrator watches all of them. */
function concerns(user: Pick<User, 'role'>, alert: AlertItem, childCase: ChildCase) {
  if (user.role === 'admin') return true
  const department = DEPARTMENT_OF[user.role]
  // The labour officer brings the child; once the record is sent, the committee has to hear the child.
  const producers: RoleId[] = childCase.status === 'draft' || childCase.status === 'registered' ? ['leo'] : ['leo', 'cwc']
  switch (alert.kind) {
    case 'cwc_overdue':
      if (['dm', 'lc', 'scps'].includes(user.role)) return true
      return producers.includes(user.role)
    case 'cwc_due':
      return producers.includes(user.role)
    case 'sir_due':
      return user.role === 'dcpu'
    case 'sir_late':
      return ['dm', 'lc', 'scps', 'cwc', 'dcpu'].includes(user.role)
    case 'admission_due':
      return user.role === 'cci'
    case 're_rescue':
      return ['dm', 'lc', 'scps', 'cwc', 'dcpu'].includes(user.role)
    case 'dropout':
      return ['dm', 'cwc', 'dcpu', 'nodal_education'].includes(user.role)
    case 'order_late':
      return ['dm', 'lc', 'scps', 'cwc'].includes(user.role)
    case 'inquiry_pending':
      return user.role === 'cwc'
    case 'rehab_pending':
      return user.role === 'dcpu' || Boolean(department && schemeWaiting(childCase, department))
    case 'step_late':
      if (['dm', 'lc', 'scps'].includes(user.role)) return true
      if (['draft', 'registered'].includes(childCase.status)) return user.role === 'leo'
      return user.role === 'dcpu' || (user.role === 'cwc' && !childCase.cwc?.cardApproved) || Boolean(department && schemeWaiting(childCase, department))
    case 'visit_due':
      return ['dcpu', 'cwc', 'cci', 'dm'].includes(user.role)
    case 'care_due':
      return user.role === 'cci'
    case 'recommendation':
      return true // only made for the officer who has to answer
    case 'dbt_pending':
      return (
        user.role === 'dcpu' ||
        childCase.rehab.some((entry) => entry.enrolled && !entry.completed && entry.dbtStatus === 'pending' && department && schemeById(entry.schemeId)?.department === department)
      )
  }
}

/** The alerts this officer can act on, in the cases they may see. Used by the portal and the phone. */
export function alertsFor(user: User, cases: ChildCase[], settings: Settings): AlertItem[] {
  const visible = new Map(cases.filter((item) => canViewCase(user, item)).map((item) => [item.id, item]))
  return deriveAlerts(user, [...visible.values()], settings).filter((alert) => {
    const childCase = visible.get(alert.caseId)
    return childCase ? concerns(user, alert, childCase) : false
  })
}

/** The roles that do the daily work on a child. The others watch over it. */
export const DOERS: RoleId[] = ['leo', 'ls', 'cwc', 'cci', 'dcpu', 'nodal_education', 'nodal_health', 'nodal_social', 'cid']

/** Who has to act on an alert, shown to those who watch over the work. */
export function alertOwners(alert: AlertItem, childCase: ChildCase): RoleId[] {
  if (alert.kind === 'recommendation') {
    const item = childCase.recommendations.find((entry) => alert.id === `${childCase.id}:${entry.id}`)
    return item?.to === 'labour' ? ['ls'] : ['dcpu']
  }
  const owners = DOERS.filter((role) => concerns({ role }, alert, childCase))
  return alert.kind === 'visit_due' ? [...owners, 'dm'] : owners
}

export interface OfficerLoad {
  officer: User
  /** Children waiting for this officer to do something. */
  work: number
  alerts: number
  /** Children with an alert that is already past its time. */
  late: number
}

/** The work and alerts of every active officer the viewer may watch, the most delayed first. */
export function officerLoads(viewer: User, users: User[], cases: ChildCase[], settings: Settings): OfficerLoad[] {
  return users
    .filter((item) => item.active && DOERS.includes(item.role) && (!viewer.districtId || item.districtId === viewer.districtId))
    .map((officer) => {
      const alerts = alertsFor(officer, cases, settings)
      return {
        officer,
        work: workQueue(officer, cases).length,
        alerts: alerts.length,
        late: new Set(alerts.filter((item) => item.tone === 'danger').map((item) => item.caseId)).size,
      }
    })
    .sort((a, b) => b.late - a.late || b.alerts - a.alerts || b.work - a.work || a.officer.name.localeCompare(b.officer.name))
}

export interface DistrictGap {
  districtId: string
  children: number
  roles: RoleId[]
}

/** Districts where children wait for an officer who has no active account. */
export function districtGaps(viewer: User, users: User[], cases: ChildCase[]): DistrictGap[] {
  const staffed = new Set(users.filter((item) => item.active).map((item) => `${item.role}:${item.districtId}`))
  const gaps = new Map<string, { children: number; roles: Set<RoleId> }>()
  for (const childCase of cases) {
    if (!canViewCase(viewer, childCase)) continue
    const missing = waitingRoles(childCase).filter((role) => !staffed.has(`${role}:${childCase.districtId}`))
    if (missing.length === 0) continue
    const entry = gaps.get(childCase.districtId) ?? { children: 0, roles: new Set<RoleId>() }
    entry.children += 1
    missing.forEach((role) => entry.roles.add(role))
    gaps.set(childCase.districtId, entry)
  }
  return [...gaps]
    .map(([districtId, entry]) => ({ districtId, children: entry.children, roles: DOERS.filter((role) => entry.roles.has(role)) }))
    .sort((a, b) => b.children - a.children || a.districtId.localeCompare(b.districtId))
}
