// The nine phases of a case, as the Department's flow sets them out. Some run side by side, so each phase has
// its own state instead of one marker that moves along a line. The case page, the phone and the lists read it.

import type { ChildCase, RoleId, Settings } from './types.ts'
import { sirFiled } from './records.ts'
import { STATUS_ORDER } from './types.ts'
import { committeeDates, departmentsOpen, livesIn, needsAdmission } from './workflow.ts'
import { addDays } from '../lib/format.ts'

/** none: this child does not need the phase, such as shelter for a child who went home. */
export type PhaseState = 'done' | 'now' | 'later' | 'none'

export const PHASE_KEYS = ['capture', 'routing', 'verify', 'shelter', 'sir', 'legal', 'order', 'departments', 'longterm'] as const
export type PhaseKey = (typeof PHASE_KEYS)[number]

/** Who does the work of each phase. */
export const PHASE_ROLES: Record<PhaseKey, RoleId[]> = {
  capture: ['leo'],
  routing: ['cwc', 'ls'],
  verify: ['cwc'],
  shelter: ['cci'],
  sir: ['dcpu'],
  legal: ['ls', 'leo', 'cid'],
  order: ['cwc'],
  departments: ['nodal_education', 'nodal_health', 'nodal_social'],
  longterm: ['cwc', 'cci', 'dcpu', 'dm'],
}

export interface CasePhase {
  key: PhaseKey
  state: PhaseState
  /** Last day allowed, when the phase has one and is not done. */
  dueOn: string
}

export function casePhases(childCase: ChildCase, settings: Settings): CasePhase[] {
  const reached = (status: ChildCase['status']) => STATUS_ORDER.indexOf(childCase.status) >= STATUS_ORDER.indexOf(status)
  const sent = reached('forwarded_locked')
  const verified = reached('ls_verified')
  const ordered = reached('cwc_ordered')
  const closed = childCase.status === 'closed'
  const filed = sirFiled(childCase.sir)
  const dates = committeeDates(childCase, settings)
  const legalOver = childCase.compensationStatus === 'paid' && ['convicted', 'acquitted'].includes(childCase.prosecutionStage)

  const state: Record<PhaseKey, PhaseState> = {
    capture: sent || childCase.status === 'registered' ? 'done' : 'now',
    routing: sent ? 'done' : childCase.status === 'registered' ? 'now' : 'later',
    verify: verified ? 'done' : sent ? 'now' : 'later',
    shelter: !verified ? 'later' : livesIn(childCase) || childCase.admission ? (closed || !livesIn(childCase) ? 'done' : 'now') : 'none',
    sir: filed || closed ? 'done' : verified ? 'now' : 'later',
    legal: !sent ? 'later' : legalOver ? 'done' : 'now',
    order: childCase.cwc?.cardApproved ? 'done' : ordered || (verified && filed) ? 'now' : 'later',
    departments: !ordered ? 'later' : closed || !departmentsOpen(childCase) ? 'done' : 'now',
    longterm: closed ? 'done' : childCase.cwc?.cardApproved ? 'now' : 'later',
  }
  const due: Partial<Record<PhaseKey, string>> = {
    verify: childCase.rescueDate ? addDays(childCase.rescueDate, 1) : '',
    shelter: needsAdmission(childCase) && childCase.producedOn ? addDays(childCase.producedOn, 1) : '',
    sir: dates?.report ?? '',
    order: dates?.order ?? '',
  }
  return PHASE_KEYS.map((key) => ({ key, state: state[key], dueOn: state[key] === 'done' || state[key] === 'none' ? '' : (due[key] ?? '') }))
}
