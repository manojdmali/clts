// The time limit (SLA) of every case in one place: how long the present step may take, how much is left,
// and which department and officer must act. The case list, the case page, the overview and downloads all read it.

import type { ChildCase, RoleId, SchemeDept, Settings, User } from './types.ts'
import { todayISO } from '../lib/format.ts'
import { DEPARTMENT_OF, daysOnClock, isLate, nextVisitOn, stepClock, visitDue, waitingRoles, type ClockKind } from './workflow.ts'

/** visit: a follow-up visit is due. Follow-up runs on visit dates, not on a number of days. */
export type SlaState = 'late' | 'soon' | 'visit' | 'ok' | 'closed'

/** A case with this many days left, or fewer, is shown as nearly due. */
export const SOON_DAYS = 3

/** More than this many days late is a long delay. */
export const LONG_DELAY_DAYS = 30

/** How the lists are grouped, most urgent first. A late case is either a long delay or a recent one. */
export const SLA_GROUPS = ['long', 'recent', 'soon', 'visit', 'ok', 'closed'] as const
export type SlaGroup = (typeof SLA_GROUPS)[number]

export interface Sla {
  state: SlaState
  /** What the limit is for; null in follow-up and once closed. */
  kind: ClockKind | null
  /** Last day allowed (YYYY-MM-DD); empty when there is none. */
  dueOn: string
  /** Days allowed for this step; null in follow-up and once closed. */
  limit: number | null
  /** Days left; below zero when late. Null without a limit. */
  left: number | null
}

export function slaOf(childCase: ChildCase, settings: Settings, today = todayISO()): Sla {
  if (childCase.status === 'closed') return { state: 'closed', kind: null, dueOn: '', limit: null, left: null }
  const clock = stepClock(childCase, settings)
  if (!clock) return { state: visitDue(childCase, settings, today) ? 'visit' : 'ok', kind: null, dueOn: nextVisitOn(childCase, settings), limit: null, left: null }
  const { kind, dueOn, limit } = clock
  const left = limit - daysOnClock(childCase, settings)
  const state = isLate(childCase, settings) ? 'late' : left <= SOON_DAYS ? 'soon' : 'ok'
  return { state, kind, dueOn, limit, left }
}

export function slaGroup(sla: Sla): SlaGroup {
  if (sla.state !== 'late') return sla.state
  return (sla.left ?? 0) < -LONG_DELAY_DAYS ? 'long' : 'recent'
}

/** Sorts the most delayed first, then the nearest limit, then visits, then cases on time without a limit, closed last. */
export function slaRank(sla: Sla) {
  if (sla.left !== null) return sla.left
  return { late: 0, soon: 0, visit: 1000, ok: 2000, closed: 3000 }[sla.state]
}

/** The department each role answers to. The committee and the child protection unit work under Social Welfare. */
const ROLE_DEPARTMENT: Partial<Record<RoleId, SchemeDept>> = {
  ...DEPARTMENT_OF,
  leo: 'labour',
  cwc: 'social_welfare',
  dcpu: 'social_welfare',
}

export interface Responsible {
  role: RoleId
  department: SchemeDept
  /** Active accounts with this job in the child's district; empty when nobody is posted. */
  officers: User[]
}

/** Every department and officer the case waits for at this moment. Nobody once it is closed. */
export function responsibleFor(childCase: ChildCase, users: User[]): Responsible[] {
  return waitingRoles(childCase).map((role) => ({
    role,
    department: ROLE_DEPARTMENT[role] ?? 'social_welfare',
    officers: users.filter((item) => item.active && item.role === role && item.districtId === childCase.districtId),
  }))
}
