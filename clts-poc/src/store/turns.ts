// Whose turn it is on one child. Several officers can act at the same time, each on a job of their own.
// Read from the same rule that opens each officer's form, so this list and the forms always agree.

import type { ChildCase, RoleId, Settings, User } from './types.ts'
import { todayISO, daysBetween } from '../lib/format.ts'
import { PHASE_KEYS, PHASE_ROLES, casePhases, type PhaseKey } from './phases.ts'
import { sirFiled } from './records.ts'
import { DEPARTMENT_OF, holderOf, livesIn, nextVisitOn, primaryDuty, roleDuties, stepClock, type DutyKind } from './workflow.ts'

/** The officers who do the work on a child, in the order of the nine steps. */
const DOERS: RoleId[] = ['leo', 'cwc', 'ls', 'cci', 'dcpu', 'nodal_education', 'nodal_health', 'nodal_social', 'dm']

/** The step of the nine that each form belongs to. */
export const STEP_OF_DUTY: Partial<Record<DutyKind, PhaseKey>> = {
  edit: 'capture',
  forward: 'routing',
  return: 'verify',
  verify: 'verify',
  production: 'verify',
  admission: 'shelter',
  care: 'shelter',
  sir: 'sir',
  fir: 'legal',
  legal: 'legal',
  compensation: 'legal',
  relief: 'legal',
  order: 'order',
  transfer: 'order',
  card: 'order',
  schemes: 'departments',
  followup: 'longterm',
  failure: 'longterm',
  close: 'longterm',
}

export const stepNumber = (key: PhaseKey) => PHASE_KEYS.indexOf(key) + 1

export interface Turn {
  role: RoleId
  kind: DutyKind
  /** Last day allowed; empty when this job has none. */
  dueOn: string
  /** Days until then; below zero when late. Null without a date. */
  left: number | null
  /** Active accounts that hold this post for the child; empty when nobody is posted. */
  officers: User[]
}

/** The last day for this officer's present job. */
export function jobDueOn(childCase: ChildCase, role: RoleId, kind: DutyKind, settings: Settings) {
  if (kind === 'admission') return casePhases(childCase, settings).find((phase) => phase.key === 'shelter')?.dueOn ?? ''
  if (kind === 'followup') return nextVisitOn(childCase, settings)
  const holder = holderOf(childCase)
  const holds = holder === role || (holder === 'departments' && role !== 'ls' && (Boolean(DEPARTMENT_OF[role]) || kind === 'card'))
  return holds && kind !== 'close' && kind !== 'failure' ? (stepClock(childCase, settings)?.dueOn ?? '') : ''
}

export function turnsNow(childCase: ChildCase, users: User[], settings: Settings): Turn[] {
  if (childCase.status === 'closed') return []
  const home = livesIn(childCase)
  return DOERS.flatMap((role) => {
    if (role === 'cci' && !home) return []
    // The post itself, so a job is listed even where nobody is posted.
    const post = { id: '', role, districtId: childCase.districtId, ...(role === 'cci' ? { institutionId: home } : {}) } as User
    const duty = primaryDuty(post, childCase, roleDuties(post, childCase), settings)
    if (!duty || duty.kind === 'review' || duty.kind === 'wait') return []
    const dueOn = jobDueOn(childCase, role, duty.kind, settings)
    const officers = users.filter((item) => item.active && item.role === role && (role === 'cci' ? item.institutionId === home : item.districtId === childCase.districtId))
    return [{ role, kind: duty.kind, dueOn, left: dueOn ? daysBetween(todayISO(), dueOn) : null, officers }]
  })
}

/** The next of the nine steps in which this officer has work. Null when no more is to come. */
export function nextOwnStep(childCase: ChildCase, role: RoleId, settings: Settings): PhaseKey | null {
  // Step 2 is done by the system.
  return casePhases(childCase, settings).find((phase) => phase.key !== 'routing' && phase.state === 'later' && PHASE_ROLES[phase.key].includes(role))?.key ?? null
}

/** Whether a job is finished. Null for the forms that are used again and again, or only when needed. */
export function jobDone(childCase: ChildCase, kind: DutyKind): boolean | null {
  switch (kind) {
    case 'fir':
      return Boolean(childCase.firNo)
    case 'legal':
      return ['convicted', 'acquitted'].includes(childCase.prosecutionStage)
    case 'compensation':
      return childCase.compensationStatus === 'paid'
    case 'relief':
      return childCase.relief.packageProvided
    case 'production':
      return Boolean(childCase.producedOn)
    case 'sir':
      return sirFiled(childCase.sir)
    default:
      return null
  }
}
