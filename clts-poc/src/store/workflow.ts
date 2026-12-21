import type { ChildCase, SchemeDept, User } from './types.ts'
import { STATE_ROLES } from './types.ts'
import { schemeGate } from '../lib/eligibility.ts'
import { schemeById } from '../lib/schemes.ts'

export function isStateRole(role: User['role']) {
  return STATE_ROLES.includes(role)
}

export function canViewCase(user: User, childCase: ChildCase) {
  if (isStateRole(user.role)) return true
  return user.districtId === childCase.districtId
}

export function canEditRegistration(user: User, childCase: ChildCase) {
  return (
    user.role === 'leo' &&
    user.districtId === childCase.districtId &&
    !childCase.locked &&
    (childCase.status === 'draft' || childCase.status === 'registered')
  )
}

export function registrationReady(childCase: Pick<
  ChildCase,
  | 'name'
  | 'age'
  | 'gender'
  | 'districtId'
  | 'rescueDate'
  | 'rescuePlace'
  | 'employerName'
  | 'natureOfWork'
  | 'guardianName'
  | 'producedOn'
>) {
  return Boolean(
    childCase.name.trim() &&
      childCase.age > 0 &&
      childCase.age < 18 &&
      childCase.gender &&
      childCase.districtId &&
      childCase.rescueDate &&
      childCase.rescuePlace.trim() &&
      childCase.employerName.trim() &&
      childCase.natureOfWork.trim() &&
      childCase.guardianName.trim() &&
      childCase.producedOn,
  )
}

export function canForward(user: User, childCase: ChildCase) {
  return (
    user.role === 'leo' &&
    user.districtId === childCase.districtId &&
    childCase.status === 'registered' &&
    registrationReady(childCase)
  )
}

export function canVerify(user: User, childCase: ChildCase) {
  return user.role === 'ls' && user.districtId === childCase.districtId && childCase.status === 'forwarded_locked'
}

export function canCwc(user: User, childCase: ChildCase) {
  return user.role === 'cwc' && user.districtId === childCase.districtId && childCase.status === 'ls_verified'
}

export function canApproveCard(user: User, childCase: ChildCase) {
  return (
    user.role === 'cwc' &&
    user.districtId === childCase.districtId &&
    (childCase.status === 'cwc_ordered' || childCase.status === 'rehab_in_progress') &&
    !childCase.cwc?.cardApproved
  )
}

export function canRehab(user: User, childCase: ChildCase, department: SchemeDept) {
  const open = ['cwc_ordered', 'rehab_in_progress', 'card_issued', 'monitoring'].includes(childCase.status)
  if (!open || user.districtId !== childCase.districtId) return false
  if (department === 'education') return user.role === 'nodal_education'
  if (department === 'health') return user.role === 'nodal_health'
  if (department === 'social_welfare') return user.role === 'nodal_social'
  return user.role === 'ls'
}

export function canAddCciNote(user: User, childCase: ChildCase) {
  if (childCase.status === 'closed') return false
  if (user.role !== 'cci' || user.districtId !== childCase.districtId || !childCase.cwc) return false
  return childCase.cwc.placement === 'cci' || childCase.cwc.placement === 'fit_person'
}

export function canAddLegal(user: User, childCase: ChildCase) {
  if (childCase.status === 'draft') return false
  if (user.role === 'cid') return true
  if (user.role === 'ls' && user.districtId === childCase.districtId) return true
  return user.role === 'leo' && user.districtId === childCase.districtId && !childCase.locked
}

export function canClose(user: User, childCase: ChildCase) {
  return (
    (user.role === 'cwc' || user.role === 'dcpu') &&
    user.districtId === childCase.districtId &&
    (childCase.status === 'card_issued' || childCase.status === 'monitoring')
  )
}

export function canUpdateProsecution(user: User, childCase: ChildCase) {
  if (childCase.status === 'draft') return false
  if (user.role === 'cid') return true
  return user.role === 'ls' && user.districtId === childCase.districtId
}

export function canUpdateCompensation(user: User, childCase: ChildCase) {
  return childCase.status !== 'draft' && user.role === 'ls' && user.districtId === childCase.districtId
}

export function canReintegration(user: User, childCase: ChildCase) {
  return (
    user.role === 'dcpu' &&
    user.districtId === childCase.districtId &&
    ['cwc_ordered', 'rehab_in_progress', 'card_issued', 'monitoring'].includes(childCase.status)
  )
}

export function needsDepartment(childCase: ChildCase, department: SchemeDept, schemeDepartment: (id: string) => SchemeDept | undefined) {
  if (!['cwc_ordered', 'rehab_in_progress', 'card_issued', 'monitoring'].includes(childCase.status)) return false
  return childCase.rehab.some((entry) => entry.recommended && !entry.enrolled && schemeDepartment(entry.schemeId) === department)
}

export function workQueue(user: User, cases: ChildCase[]) {
  const mine = cases.filter((item) => canViewCase(user, item))
  const waitingScheme = (item: ChildCase, department: SchemeDept) =>
    ['cwc_ordered', 'rehab_in_progress', 'card_issued', 'monitoring'].includes(item.status) &&
    item.rehab.some((entry) => entry.recommended && !entry.enrolled && schemeById(entry.schemeId)?.department === department)

  let rows = mine
  switch (user.role) {
    case 'leo':
      rows = mine.filter((item) => item.status === 'draft' || item.status === 'registered')
      break
    case 'ls':
      rows = mine.filter((item) => item.status === 'forwarded_locked' || waitingScheme(item, 'labour'))
      break
    case 'cwc':
      rows = mine.filter(
        (item) =>
          item.status === 'ls_verified' ||
          ((item.status === 'cwc_ordered' || item.status === 'rehab_in_progress') && !item.cwc?.cardApproved),
      )
      break
    case 'cci':
      rows = mine.filter((item) => item.cwc && (item.cwc.placement === 'cci' || item.cwc.placement === 'fit_person'))
      break
    case 'nodal_education':
      rows = mine.filter((item) => waitingScheme(item, 'education'))
      break
    case 'nodal_health':
      rows = mine.filter((item) => waitingScheme(item, 'health'))
      break
    case 'nodal_social':
      rows = mine.filter((item) => waitingScheme(item, 'social_welfare'))
      break
    case 'dcpu':
      rows = mine.filter((item) =>
        ['cwc_ordered', 'rehab_in_progress', 'card_issued', 'monitoring'].includes(item.status),
      )
      break
    case 'cid':
      rows = mine.filter(
        (item) => item.firNo && item.prosecutionStage !== 'convicted' && item.prosecutionStage !== 'acquitted',
      )
      break
    default:
      rows = mine
  }
  return [...rows].sort((a, b) => Number(b.demoLead) - Number(a.demoLead) || b.updatedAt.localeCompare(a.updatedAt))
}

/** What this login may see on a case. Editing still follows the can* guards. */
export function caseView(user: User) {
  const role = user.role
  const nodal = role === 'nodal_education' || role === 'nodal_health' || role === 'nodal_social'
  return {
    sensitive: role === 'leo' || role === 'ls' || role === 'cwc' || role === 'admin',
    family: role === 'leo' || role === 'ls' || role === 'cwc' || role === 'dcpu' || role === 'cci' || role === 'dm' || role === 'lc' || role === 'scps' || role === 'admin',
    rescue: nodal ? ('brief' as const) : ('full' as const),
    schemes: role === 'cci' || role === 'cid' ? ('hidden' as const) : ('visible' as const),
    ownSchemesOnly: role === 'ls' || nodal,
    legal: role === 'leo' || role === 'ls' || role === 'cid' || role === 'cwc' || role === 'dcpu' || role === 'dm' || role === 'lc' || role === 'admin',
    care: role === 'cci' || role === 'cwc' || role === 'dcpu' || role === 'ls' || role === 'admin',
    order: !nodal && role !== 'cid',
    reintegration: role === 'dcpu' || role === 'cwc' || role === 'ls' || role === 'admin' || role === 'dm' || role === 'lc' || role === 'scps',
    documents: !nodal,
    card: !nodal && role !== 'cci' && role !== 'cid',
  }
}

export type DutyKind =
  | 'edit'
  | 'forward'
  | 'verify'
  | 'order'
  | 'card'
  | 'close'
  | 'schemes'
  | 'care'
  | 'followup'
  | 'legal'
  | 'relief'
  | 'sir'
  | 'production'
  | 'review'
  | 'wait'

export interface RoleDuty {
  kind: DutyKind
  textKey: string
}

const SCHEME_STATUSES = ['cwc_ordered', 'rehab_in_progress', 'card_issued', 'monitoring']

function sameDistrict(user: User, childCase: ChildCase) {
  return isStateRole(user.role) || user.districtId === childCase.districtId
}

/** The forms this login should fill on this case. Oversight roles get a review note. */
export function roleDuties(user: User, childCase: ChildCase): RoleDuty[] {
  if (user.role === 'admin' || user.role === 'dm' || user.role === 'scps') {
    return [{ kind: 'review', textKey: user.role === 'admin' ? 'duty.admin' : 'duty.review' }]
  }
  if (childCase.status === 'closed') {
    if (user.role === 'cid' || (user.role === 'ls' && sameDistrict(user, childCase))) {
      return [{ kind: 'legal', textKey: 'duty.legalClosed' }]
    }
    return [{ kind: 'wait', textKey: 'duty.closed' }]
  }

  const duties: RoleDuty[] = []
  if (canEditRegistration(user, childCase)) duties.push({ kind: 'edit', textKey: 'duty.leoEdit' })
  if (canForward(user, childCase)) duties.push({ kind: 'forward', textKey: 'duty.leoSend' })
  else if (
    user.role === 'leo' &&
    sameDistrict(user, childCase) &&
    !childCase.locked &&
    (childCase.status === 'draft' || childCase.status === 'registered')
  ) {
    duties.push({ kind: 'edit', textKey: 'duty.leoIncomplete' })
  }
  if (canVerify(user, childCase)) duties.push({ kind: 'verify', textKey: 'duty.lsVerify' })
  if (canCwc(user, childCase)) duties.push({ kind: 'order', textKey: 'duty.cwcOrder' })
  if (canApproveCard(user, childCase)) duties.push({ kind: 'card', textKey: 'duty.cwcCard' })
  if (canClose(user, childCase)) duties.push({ kind: 'close', textKey: 'duty.close' })

  const schemeOpen = SCHEME_STATUSES.includes(childCase.status)
  const ownScheme = childCase.rehab.some((entry) => {
    const scheme = schemeById(entry.schemeId)
    return Boolean(scheme && schemeGate(scheme, childCase).open && canRehab(user, childCase, scheme.department))
  })
  if (ownScheme) duties.push({ kind: 'schemes', textKey: 'duty.schemes' })
  if (canAddCciNote(user, childCase)) duties.push({ kind: 'care', textKey: 'duty.care' })
  if (canReintegration(user, childCase)) duties.push({ kind: 'followup', textKey: 'duty.followup' })
  if ((user.role === 'cid' || user.role === 'ls') && canAddLegal(user, childCase)) {
    duties.push({ kind: 'legal', textKey: 'duty.legal' })
  }
  if (['leo', 'ls', 'lc'].includes(user.role) && sameDistrict(user, childCase) && childCase.status !== 'draft') {
    duties.push({ kind: 'relief', textKey: 'duty.relief' })
  }
  if (['cwc', 'dcpu'].includes(user.role) && sameDistrict(user, childCase) && !['draft', 'registered', 'forwarded_locked'].includes(childCase.status)) {
    duties.push({ kind: 'sir', textKey: 'duty.sir' })
  }
  if (user.role === 'cwc' && sameDistrict(user, childCase) && !['draft', 'registered', 'closed'].includes(childCase.status)) {
    duties.push({ kind: 'production', textKey: 'duty.production' })
  }

  if (duties.length > 0) return duties
  return [{ kind: 'wait', textKey: waitingKey(user, childCase, schemeOpen) }]
}

function waitingKey(user: User, childCase: ChildCase, schemeOpen: boolean) {
  switch (user.role) {
    case 'leo':
      return childCase.locked ? 'duty.leoLocked' : 'duty.leoLater'
    case 'ls':
      return childCase.status === 'draft' || childCase.status === 'registered' ? 'duty.lsWait' : 'duty.lsLater'
    case 'cwc':
      return ['draft', 'registered', 'forwarded_locked'].includes(childCase.status) ? 'duty.cwcWait' : 'duty.cwcLater'
    case 'cci':
      return 'duty.cciWait'
    case 'dcpu':
      return 'duty.dcpuWait'
    case 'nodal_education':
    case 'nodal_health':
    case 'nodal_social':
      return schemeOpen ? 'duty.nodalNone' : 'duty.nodalWait'
    case 'cid':
      return 'duty.cidWait'
    case 'lc':
      return 'duty.lcWait'
    default:
      return 'duty.review'
  }
}

export function nextStepKey(status: ChildCase['status']) {
  switch (status) {
    case 'draft':
      return 'next.draft'
    case 'registered':
      return 'next.registered'
    case 'forwarded_locked':
      return 'next.locked'
    case 'ls_verified':
      return 'next.ls'
    case 'cwc_ordered':
      return 'next.cwc'
    case 'rehab_in_progress':
      return 'next.rehab'
    case 'card_issued':
      return 'next.card'
    case 'monitoring':
      return 'next.monitoring'
    case 'closed':
      return 'next.closed'
  }
}
