// How far one child is on each task of the flow across the offices (see data/flowMap.ts).

import type { FlowTaskKey, LaneKey } from '../data/flowMap.ts'
import { schemeById } from '../lib/schemes.ts'
import type { WorkState } from './childWork.ts'
import { sirFiled, sirProgress } from './records.ts'
import type { ChildCase, SchemeDept, Settings, User } from './types.ts'
import { STATUS_ORDER } from './types.ts'
import { DEPARTMENT_OF, caseView, livesIn, needsAdmission, visitDue } from './workflow.ts'

/** Tasks of the supervising offices are for the whole district or state, so they have no state on one child. */
export type FlowStates = Partial<Record<FlowTaskKey, WorkState>>

export function flowStates(user: User, childCase: ChildCase, settings: Settings): FlowStates {
  const reached = (status: ChildCase['status']) => STATUS_ORDER.indexOf(childCase.status) >= STATUS_ORDER.indexOf(status)
  const written = childCase.status !== 'draft'
  const sent = reached('forwarded_locked')
  const verified = reached('ls_verified')
  const ordered = reached('cwc_ordered')
  const closed = childCase.status === 'closed'
  const view = caseView(user)
  /** Done, or open from a certain point on, or never recorded on a closed case. */
  const state = (done: boolean, open: boolean): WorkState => (done ? 'done' : closed ? 'gap' : open ? 'now' : 'later')

  const result: FlowStates = {
    rescue: state(written, true),
    childId: state(written, true),
    // Only the labour officer records it, and the record locks when the committee verifies it.
    medical: childCase.profile.medicalOn ? 'done' : verified ? 'gap' : 'now',
    handover: state(sent, childCase.status === 'registered' || written),
    interim: state(verified, sent),
    hearing: state(Boolean(childCase.producedOn), sent),
    orderSir: state(verified, sent),
    finalOrder: state(Boolean(childCase.cwc), verified && sirFiled(childCase.sir)),
    recommend: state(ordered, false),
    sirAssigned: state(verified, false),
    homeVisit: state(sirFiled(childCase.sir) || sirProgress(childCase.sir).done > 0, verified),
    sirFiled: state(sirFiled(childCase.sir), verified),
    visits: closed ? (childCase.followUps.length > 0 ? 'done' : 'gap') : !childCase.cwc?.cardApproved ? 'later' : visitDue(childCase, settings) || childCase.followUps.length === 0 ? 'now' : 'done',
  }

  if (view.care) {
    const home = livesIn(childCase)
    const inCare = Boolean(home || childCase.admission)
    const care = (done: boolean, open: boolean): WorkState => (!verified ? 'later' : !inCare ? 'none' : done ? 'done' : !home ? 'none' : state(false, open))
    const admitted = Boolean(childCase.admission) && !needsAdmission(childCase)
    const orderedOn = childCase.cwc?.orderDate ?? ''
    result.admission = care(Boolean(childCase.admission), true)
    result.checkup = care(Boolean(childCase.admission?.health), true)
    result.training = care(childCase.cciNotes.length > 0, admitted)
    result.plan = care(ordered && Boolean(childCase.admission?.plan), ordered)
    result.planReview = care(ordered && childCase.cciNotes.some((note) => note.date >= orderedOn), ordered && admitted)
  }

  if (view.legal) {
    result.review = state(Boolean(childCase.firNo) || childCase.workLog.some((line) => line.role === 'ls'), sent)
    result.fir = state(Boolean(childCase.firNo), sent)
    result.wages = state(childCase.compensationStatus === 'recovered' || childCase.compensationStatus === 'paid', sent)
    if (view.sensitive || user.role === 'lc') result.funds = state(childCase.relief.packageProvided, sent)
    result.prosecution = state(childCase.prosecutionStage === 'convicted' || childCase.prosecutionStage === 'acquitted', Boolean(childCase.firNo))
  }

  if (view.schemes !== 'hidden') {
    const departments: Array<[FlowTaskKey, SchemeDept]> = [['school', 'education'], ['health', 'health'], ['welfare', 'social_welfare']]
    result.queue = state(ordered, false)
    for (const [key, department] of departments) {
      if (view.ownSchemesOnly && DEPARTMENT_OF[user.role] !== department) continue
      const entries = childCase.rehab.filter((entry) => (entry.recommended || entry.enrolled) && schemeById(entry.schemeId)?.department === department)
      result[key] = !ordered ? 'later' : entries.length === 0 ? 'none' : state(entries.every((entry) => entry.enrolled), true)
    }
  }
  return result
}

/** The lane of the officer who is signed in. */
export function laneOf(role: User['role']): LaneKey | null {
  if (role === 'leo' || role === 'cwc' || role === 'cci' || role === 'dcpu' || role === 'ls') return role
  if (role.startsWith('nodal_')) return 'nodal'
  return ['dm', 'scps', 'lc'].includes(role) ? 'oversight' : null
}
