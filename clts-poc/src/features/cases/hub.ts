import { schemeGate } from '../../lib/eligibility.ts'
import { schemes } from '../../lib/schemes.ts'
import type { CaseStatus, ChildCase, RoleId, SchemeDept } from '../../store/types.ts'
import { STATUS_ORDER } from '../../store/types.ts'

/** A department that works around one child. */
export type SeatId = 'labour' | 'committee' | 'education' | 'health' | 'social' | 'police' | 'care' | 'district'

export type SeatPhase = 'now' | 'done' | 'later' | 'aside'

export const SEAT_ORDER: SeatId[] = ['labour', 'committee', 'education', 'health', 'social', 'police', 'care', 'district']

const SCHEME_SEAT: Record<SchemeDept, SeatId> = {
  labour: 'labour',
  education: 'education',
  health: 'health',
  social_welfare: 'social',
}

/** Stages each department is responsible for. Rehabilitation is shared. */
export function stagesForSeat(seat: SeatId): CaseStatus[] {
  switch (seat) {
    case 'labour':
      return ['draft', 'registered', 'forwarded_locked']
    case 'committee':
      return ['ls_verified', 'cwc_ordered', 'card_issued']
    case 'education':
    case 'health':
    case 'social':
      return ['cwc_ordered', 'rehab_in_progress']
    case 'care':
      return ['card_issued', 'monitoring']
    case 'district':
      return ['monitoring', 'closed']
    case 'police':
      return []
  }
}

/** Departments that hold the case at this stage. */
export function seatsForStage(status: CaseStatus): SeatId[] {
  if (status === 'cwc_ordered' || status === 'rehab_in_progress') {
    return ['education', 'health', 'social', 'labour', 'committee']
  }
  if (status === 'draft' || status === 'registered' || status === 'forwarded_locked') return ['labour']
  if (status === 'ls_verified') return ['committee']
  if (status === 'card_issued') return ['committee', 'care']
  if (status === 'monitoring' || status === 'closed') return ['district']
  return ['labour']
}

export function mySeat(role: RoleId): SeatId | null {
  switch (role) {
    case 'leo':
    case 'ls':
    case 'lc':
      return 'labour'
    case 'cwc':
      return 'committee'
    case 'nodal_education':
      return 'education'
    case 'nodal_health':
      return 'health'
    case 'nodal_social':
      return 'social'
    case 'cid':
      return 'police'
    case 'cci':
      return 'care'
    case 'dcpu':
    case 'dm':
      return 'district'
    default:
      return null
  }
}

export function schemeProgress(childCase: ChildCase, seat: SeatId) {
  const rows = schemes.filter((scheme) => SCHEME_SEAT[scheme.department] === seat)
  const open = rows.filter((scheme) => schemeGate(scheme, childCase).open)
  const enrolled = open.filter((scheme) => childCase.rehab.some((entry) => entry.schemeId === scheme.id && entry.enrolled))
  const waiting = open.find((scheme) => !childCase.rehab.some((entry) => entry.schemeId === scheme.id && entry.enrolled))
  return { total: open.length, done: enrolled.length, nextId: waiting?.id }
}

function rank(status: CaseStatus) {
  return STATUS_ORDER.indexOf(status)
}

export function seatPhase(seat: SeatId, childCase: ChildCase): SeatPhase {
  const here = rank(childCase.status)
  if (seat === 'labour') {
    if (['draft', 'registered', 'forwarded_locked'].includes(childCase.status)) return 'now'
    const schemesWaiting = schemeProgress(childCase, 'labour')
    if (here >= rank('cwc_ordered') && schemesWaiting.total > 0 && schemesWaiting.done < schemesWaiting.total) return 'now'
    if (here > rank('forwarded_locked')) return 'done'
    return 'later'
  }
  if (seat === 'committee') {
    if (here < rank('ls_verified')) return 'later'
    if (childCase.status === 'ls_verified') return 'now'
    if (!childCase.cwc?.cardApproved && here >= rank('cwc_ordered') && here < rank('monitoring')) return 'now'
    return 'done'
  }
  if (seat === 'education' || seat === 'health' || seat === 'social') {
    const progress = schemeProgress(childCase, seat)
    if (progress.total === 0) return 'aside'
    if (here < rank('cwc_ordered')) return 'later'
    if (progress.done < progress.total) return 'now'
    return 'done'
  }
  if (seat === 'police') {
    if (childCase.prosecutionStage === 'convicted' || childCase.prosecutionStage === 'acquitted') return 'done'
    if (childCase.firNo && here >= rank('forwarded_locked')) return 'now'
    if (childCase.status === 'closed') return 'aside'
    return 'later'
  }
  if (seat === 'care') {
    if (here < rank('cwc_ordered')) return 'later'
    if (childCase.cwc?.placement !== 'cci') return 'aside'
    if (childCase.status === 'closed') return 'done'
    return childCase.cciNotes.length > 0 && childCase.status !== 'monitoring' ? 'done' : 'now'
  }
  if (here < rank('monitoring') && !childCase.reintegration) return 'later'
  if (childCase.status === 'monitoring') return 'now'
  return 'done'
}
