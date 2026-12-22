import type { ChildCase, Recommendation, RecommendTo, SchemeDept, Settings, User } from './types.ts'
import { STATE_ROLES } from './types.ts'
import { schemeGate } from '../lib/eligibility.ts'
import { schemeById } from '../lib/schemes.ts'
import { COMPENSATION_SCHEME } from './records.ts'
import { hoursSince, todayISO } from '../lib/format.ts'

export function isStateRole(role: User['role']) {
  return STATE_ROLES.includes(role)
}

/** The committee placed this child in the officer's institution. */
function inCareOf(user: User, childCase: ChildCase) {
  return Boolean(user.institutionId) && childCase.cwc?.placement === 'cci' && childCase.cwc.institutionId === user.institutionId
}

export function canViewCase(user: User, childCase: ChildCase) {
  // An institution sees the children placed with it, wherever they were rescued, and no other child.
  if (user.role === 'cci') return inCareOf(user, childCase)
  if (isStateRole(user.role)) return true
  return user.districtId === childCase.districtId
}

/** Where the child was rescued: the first district on the file, even after a transfer. */
export function rescueDistrictId(childCase: ChildCase) {
  return childCase.transfers?.[0]?.fromDistrictId ?? childCase.districtId
}

export function canEditRegistration(user: User, childCase: ChildCase) {
  return (
    user.role === 'leo' &&
    user.districtId === childCase.districtId &&
    !childCase.locked &&
    (childCase.status === 'draft' || childCase.status === 'registered')
  )
}

/** Everything the registration form requires. The form shows what is missing; this decides whether the record can be sent. */
export function registrationReady(childCase: ChildCase) {
  const p = childCase.profile
  return Boolean(
    childCase.name.trim() &&
      (childCase.dob || (childCase.age > 0 && childCase.age < 18)) &&
      childCase.gender !== 'unknown' &&
      (childCase.photoDataUrl || childCase.photoFileName || p.photoReason) &&
      childCase.districtId &&
      childCase.rescueDate &&
      childCase.rescuePlace.trim() &&
      childCase.employerName.trim() &&
      childCase.natureOfWork.trim() &&
      childCase.rescueAgency !== 'unknown' &&
      childCase.guardianName.trim() &&
      childCase.guardianRelation !== 'unknown' &&
      (childCase.guardianPhone || p.noPhone) &&
      p.village.trim() &&
      p.homeDistrict.trim() &&
      childCase.acts.length > 0 &&
      childCase.referral.date,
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

const SCHEME_STATUSES = ['cwc_ordered', 'rehab_in_progress', 'card_issued', 'monitoring']

export const DEPARTMENTS: SchemeDept[] = ['education', 'health', 'social_welfare', 'labour']

/** The department whose benefits this role records. */
export const DEPARTMENT_OF: Partial<Record<User['role'], SchemeDept>> = {
  ls: 'labour',
  nodal_education: 'education',
  nodal_health: 'health',
  nodal_social: 'social_welfare',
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
  return user.role === 'cci' && childCase.status !== 'closed' && inCareOf(user, childCase)
}

/** The Labour Commissioner writes to the child protection unit or the labour office of the child's district. */
export function canRecommend(user: User, childCase: ChildCase) {
  return user.role === 'lc' && childCase.status !== 'draft' && childCase.status !== 'closed'
}

const ANSWERS: Record<RecommendTo, User['role']> = { dcpu: 'dcpu', labour: 'ls' }

export function canAnswer(user: User, childCase: ChildCase, item: Recommendation) {
  return !item.answer && childCase.status !== 'closed' && user.role === ANSWERS[item.to] && user.districtId === childCase.districtId
}

/** Recommendations this officer still has to answer on this child. */
export function toAnswer(user: User, childCase: ChildCase) {
  return childCase.recommendations.filter((item) => canAnswer(user, childCase, item))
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
    childCase.status === 'monitoring' // follow-up must have started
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

/** A suggested benefit of this department is open and the child is not enrolled yet. */
export function schemeWaiting(childCase: ChildCase, department: SchemeDept) {
  return needsDepartment(childCase, department, (id) => schemeById(id)?.department)
}

/** Enrolled in a benefit of these departments, but the child has not received it in full yet. */
export function transferWaiting(childCase: ChildCase, departments: SchemeDept[]) {
  return (
    SCHEME_STATUSES.includes(childCase.status) &&
    childCase.rehab.some((entry) => {
      const department = schemeById(entry.schemeId)?.department
      return entry.enrolled && !entry.completed && department && departments.includes(department)
    })
  )
}

/** Any benefit that is not enrolled, or not completed. */
export function benefitsPending(childCase: ChildCase) {
  return DEPARTMENTS.some((department) => schemeWaiting(childCase, department)) || transferWaiting(childCase, DEPARTMENTS)
}

/** Compensation still to be recovered or paid, once the committee has passed its order. */
export function compensationOpen(childCase: ChildCase) {
  return SCHEME_STATUSES.includes(childCase.status) && childCase.compensationStatus !== 'paid'
}

/** Not yet with the committee, more than a day after the rescue. */
export function isPastDay(childCase: ChildCase) {
  return (childCase.status === 'registered' || childCase.status === 'forwarded_locked') && hoursSince(childCase.rescueDate) >= 24
}

/** What the district map counts. A district the officer may not see has no entry, which is not the same as zero. */
export interface DistrictCount {
  live: number
  stuck: number
  pending: number
  rehab: number
}

export function countByDistrict(cases: ChildCase[], districtIds: string[]): Record<string, DistrictCount | undefined> {
  const counts = Object.fromEntries(districtIds.map((id) => [id, { live: 0, stuck: 0, pending: 0, rehab: 0 }]))
  for (const item of cases) {
    const entry = counts[item.districtId]
    if (!entry) continue
    entry.live += 1
    if (isPastDay(item)) entry.stuck += 1
    if (item.status === 'ls_verified') entry.pending += 1
    if (item.status === 'cwc_ordered' || item.status === 'rehab_in_progress') entry.rehab += 1
  }
  return counts
}

/** When the next follow-up visit is due; empty when none is planned. */
export function nextVisitOn(childCase: ChildCase) {
  return SCHEME_STATUSES.includes(childCase.status) ? (childCase.followUps[0]?.nextDate ?? '') : ''
}

/** A planned visit whose day has come, or no visit planned yet. An officer who said no further visit is needed is not reminded. */
export function visitDue(childCase: ChildCase, today = todayISO()) {
  const next = nextVisitOn(childCase)
  if (next) return next <= today
  if (childCase.status === 'card_issued') return true
  const last = childCase.followUps[0]
  return childCase.status === 'monitoring' && (!last || last.kind === 'earlier')
}

export function lastCareNote(childCase: ChildCase) {
  return childCase.cciNotes.map((note) => note.date).sort().at(-1) ?? ''
}

/** A child in an institution without a recent care note. The count starts from the order. */
export function careNoteDue(childCase: ChildCase, settings: Settings) {
  if (childCase.status === 'closed' || childCase.cwc?.placement !== 'cci') return false
  return hoursSince(lastCareNote(childCase) || childCase.cwc.orderDate) >= settings.careNoteDays * 24
}

/** Whole days the case has been at its present step. */
export function daysAtStep(childCase: Pick<ChildCase, 'statusSince'>) {
  return Math.max(0, Math.floor(hoursSince(childCase.statusSince.slice(0, 10)) / 24))
}

/** Days the present officer has for this step. Follow-up has its own dates, so it has no limit here. */
export function stepLimit(childCase: Pick<ChildCase, 'status'>, settings: Settings) {
  const holder = holderOf(childCase)
  return holder && holder !== 'dcpu' ? settings.stepDays[holder] : null
}

export function isLate(childCase: Pick<ChildCase, 'status' | 'statusSince'>, settings: Settings) {
  const limit = stepLimit(childCase, settings)
  return limit !== null && daysAtStep(childCase) > limit
}

export function workQueue(user: User, cases: ChildCase[]) {
  const mine = cases.filter((item) => canViewCase(user, item))
  let rows = mine
  switch (user.role) {
    case 'leo':
      rows = mine.filter((item) => item.status === 'draft' || item.status === 'registered')
      break
    case 'ls':
      rows = mine.filter((item) => item.status === 'forwarded_locked' || compensationOpen(item) || toAnswer(user, item).length > 0)
      break
    case 'cwc':
      rows = mine.filter(
        (item) =>
          item.status === 'ls_verified' ||
          ((item.status === 'cwc_ordered' || item.status === 'rehab_in_progress') && !item.cwc?.cardApproved),
      )
      break
    case 'cci':
      rows = mine.filter((item) => item.status !== 'closed')
      break
    case 'nodal_education':
      rows = mine.filter((item) => schemeWaiting(item, 'education') || transferWaiting(item, ['education']))
      break
    case 'nodal_health':
      rows = mine.filter((item) => schemeWaiting(item, 'health') || transferWaiting(item, ['health']))
      break
    case 'nodal_social':
      rows = mine.filter((item) => schemeWaiting(item, 'social_welfare') || transferWaiting(item, ['social_welfare']))
      break
    case 'dcpu':
      rows = mine.filter((item) => SCHEME_STATUSES.includes(item.status) || toAnswer(user, item).length > 0)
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
    recommendations: ['ls', 'cwc', 'dcpu', 'dm', 'lc', 'scps', 'admin'].includes(role),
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
  | 'compensation'
  | 'care'
  | 'followup'
  | 'recommend'
  | 'answer'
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
      return [
        { kind: 'legal', textKey: 'duty.legalClosed' },
        ...(user.role === 'ls' ? [{ kind: 'compensation' as const, textKey: 'duty.compensation' }] : []),
      ]
    }
    return [{ kind: 'wait', textKey: 'duty.closed' }]
  }

  const duties: RoleDuty[] = []
  if (canForward(user, childCase)) duties.push({ kind: 'forward', textKey: 'duty.leoSend' }, { kind: 'edit', textKey: 'duty.leoEdit' })
  else if (canEditRegistration(user, childCase)) duties.push({ kind: 'edit', textKey: 'duty.leoIncomplete' })
  if (canVerify(user, childCase)) duties.push({ kind: 'verify', textKey: 'duty.lsVerify' })
  if (canCwc(user, childCase)) duties.push({ kind: 'order', textKey: 'duty.cwcOrder' })
  if (canApproveCard(user, childCase)) duties.push({ kind: 'card', textKey: 'duty.cwcCard' })
  if (canClose(user, childCase)) duties.push({ kind: 'close', textKey: 'duty.close' })

  const schemeOpen = SCHEME_STATUSES.includes(childCase.status)
  const ownScheme = childCase.rehab.some((entry) => {
    const scheme = schemeById(entry.schemeId)
    return Boolean(scheme && scheme.id !== COMPENSATION_SCHEME && schemeGate(scheme, childCase).open && canRehab(user, childCase, scheme.department))
  })
  if (ownScheme) duties.push({ kind: 'schemes', textKey: 'duty.schemes' })
  if (toAnswer(user, childCase).length > 0) duties.push({ kind: 'answer', textKey: 'duty.answer' })
  if (canRecommend(user, childCase)) duties.push({ kind: 'recommend', textKey: 'duty.recommend' })
  if (canUpdateCompensation(user, childCase)) duties.push({ kind: 'compensation', textKey: 'duty.compensation' })
  if (canAddCciNote(user, childCase)) duties.push({ kind: 'care', textKey: 'duty.care' })
  if (canReintegration(user, childCase)) duties.push({ kind: 'followup', textKey: 'duty.followup' })
  if (canAddLegal(user, childCase)) {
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

/** The one duty that is this officer's turn now. The others stay available beside it. */
export function primaryDuty(user: User, childCase: ChildCase, duties: RoleDuty[]): RoleDuty | undefined {
  const pick = (kind: DutyKind) => duties.find((duty) => duty.kind === kind)
  // A record that was sent back is corrected before it goes on again.
  if (childCase.returnReason && pick('edit')) return pick('edit')
  const handover = pick('forward') ?? pick('edit') ?? pick('verify') ?? pick('order') ?? pick('card')
  if (handover) return handover
  if (pick('answer')) return pick('answer')
  const department = DEPARTMENT_OF[user.role]
  switch (user.role) {
    case 'ls':
      return compensationOpen(childCase) ? pick('compensation') : undefined
    case 'dcpu':
      if (childCase.status === 'card_issued') return pick('followup')
      if (childCase.status === 'monitoring') return benefitsPending(childCase) || visitDue(childCase) ? pick('followup') : pick('close')
      return undefined
    case 'cci':
      return pick('care')
    case 'cid':
      return ['convicted', 'acquitted'].includes(childCase.prosecutionStage) ? undefined : pick('legal')
    default:
      return department && (schemeWaiting(childCase, department) || transferWaiting(childCase, [department])) ? pick('schemes') : undefined
  }
}

export type Holder = 'leo' | 'ls' | 'cwc' | 'departments' | 'dcpu'

/** Who has the case now; nobody once it is closed. */
export function holderOf(childCase: Pick<ChildCase, 'status'>): Holder | null {
  switch (childCase.status) {
    case 'draft':
    case 'registered':
      return 'leo'
    case 'forwarded_locked':
      return 'ls'
    case 'ls_verified':
      return 'cwc'
    case 'cwc_ordered':
    case 'rehab_in_progress':
      return 'departments'
    case 'card_issued':
    case 'monitoring':
      return 'dcpu'
    default:
      return null
  }
}

/** Departments that have not enrolled the child yet, and the committee's card. */
export function waitingOn(childCase: ChildCase): Array<SchemeDept | 'card'> {
  const waiting: Array<SchemeDept | 'card'> = DEPARTMENTS.filter((department) => schemeWaiting(childCase, department))
  if ((childCase.status === 'cwc_ordered' || childCase.status === 'rehab_in_progress') && !childCase.cwc?.cardApproved) waiting.push('card')
  return waiting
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

/** The child's journey as the administrator follows it: six steps, each held by one kind of officer. */
export const JOURNEY = ['register', 'check', 'committee', 'support', 'followup', 'closed'] as const
export type JourneyStep = (typeof JOURNEY)[number]

const STEP_OF: Record<Holder, JourneyStep> = { leo: 'register', ls: 'check', cwc: 'committee', departments: 'support', dcpu: 'followup' }

export function journeyStep(childCase: Pick<ChildCase, 'status'>): JourneyStep {
  const holder = holderOf(childCase)
  return holder ? STEP_OF[holder] : 'closed'
}

/** The roles the case is waiting for at this moment. */
export function waitingRoles(childCase: ChildCase): User['role'][] {
  const holder = holderOf(childCase)
  if (!holder) return []
  if (holder !== 'departments') return [holder]
  const roles = Object.keys(DEPARTMENT_OF) as User['role'][]
  return waitingOn(childCase).flatMap((item) => (item === 'card' ? ['cwc' as const] : roles.filter((role) => DEPARTMENT_OF[role] === item)))
}
