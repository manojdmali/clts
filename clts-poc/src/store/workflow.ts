import type { ChildCase, Recommendation, RecommendTo, SchemeDept, Settings, User } from './types.ts'
import { STATE_ROLES } from './types.ts'
import { schemeGate } from '../lib/eligibility.ts'
import { schemeById } from '../lib/schemes.ts'
import { COMPENSATION_SCHEME, sirFiled } from './records.ts'
import { addDays, addMonths, daysBetween, hoursSince, todayISO } from '../lib/format.ts'

export function isStateRole(role: User['role']) {
  return STATE_ROLES.includes(role)
}

/** The institution the child lives in now: by the final order, or by the interim order until there is one. Empty for every other child. */
export function livesIn(childCase: ChildCase) {
  if (childCase.cwc) return childCase.cwc.placement === 'cci' ? (childCase.cwc.institutionId ?? '') : ''
  return childCase.status === 'ls_verified' && childCase.production.interimOrder === 'cci_interim' ? childCase.production.institutionId : ''
}

/** Placed in an institution that has not recorded the admission yet. */
export function needsAdmission(childCase: ChildCase) {
  const home = livesIn(childCase)
  return Boolean(home) && childCase.status !== 'closed' && childCase.admission?.institutionId !== home
}

function inCareOf(user: User, childCase: ChildCase) {
  return Boolean(user.institutionId) && livesIn(childCase) === user.institutionId
}

/** Sent to the committee, which has not verified it yet. The record is provisional and can still be corrected. */
export const isProvisional = (childCase: Pick<ChildCase, 'status'>) => childCase.status === 'forwarded_locked'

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

/** The labour officer fills the record until the committee verifies it. The committee can also correct a provisional record. */
export function canEditRegistration(user: User, childCase: ChildCase) {
  if (user.districtId !== childCase.districtId || childCase.locked) return false
  if (user.role === 'cwc' && isProvisional(childCase)) return true
  return user.role === 'leo' && (childCase.status === 'draft' || childCase.status === 'registered' || isProvisional(childCase))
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
      childCase.blockId &&
      childCase.rescueDate &&
      childCase.rescuePlace.trim() &&
      childCase.employerName.trim() &&
      childCase.natureOfWork.trim() &&
      childCase.rescueAgencies.length > 0 &&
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

/** The committee is the verifier: no other office stands between the rescue and the 24-hour production. */
export function canVerify(user: User, childCase: ChildCase) {
  return user.role === 'cwc' && user.districtId === childCase.districtId && isProvisional(childCase)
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
  if (childCase.status === 'draft' || childCase.status === 'registered') return false
  if (user.role === 'cid') return true
  if (user.role === 'ls' && user.districtId === childCase.districtId) return true
  return user.role === 'leo' && user.districtId === childCase.districtId
}

/** The committee can send a provisional record back to the labour officer, with a reason. */
export function canReturn(user: User, childCase: ChildCase) {
  return user.role === 'cwc' && user.districtId === childCase.districtId && isProvisional(childCase)
}

/** Follow-up has started once a visit is on file after the card, even if departments are still enrolling. */
export function followUpStarted(childCase: ChildCase) {
  return (
    childCase.status === 'monitoring' ||
    (Boolean(childCase.cwc?.cardApproved) && childCase.followUps.some((visit) => visit.kind !== 'earlier'))
  )
}

export function canClose(user: User, childCase: ChildCase) {
  return (
    (user.role === 'cwc' || user.role === 'dcpu') &&
    user.districtId === childCase.districtId &&
    followUpStarted(childCase)
  )
}

export function canUpdateProsecution(user: User, childCase: ChildCase) {
  if (childCase.status === 'draft') return false
  if (user.role === 'cid') return true
  return user.role === 'ls' && user.districtId === childCase.districtId
}

export function canUpdateCompensation(user: User, childCase: ChildCase) {
  return !['draft', 'registered'].includes(childCase.status) && user.role === 'ls' && user.districtId === childCase.districtId
}

export function canReintegration(user: User, childCase: ChildCase) {
  if (!['cwc_ordered', 'rehab_in_progress', 'card_issued', 'monitoring'].includes(childCase.status)) return false
  if (user.role === 'cci') return inCareOf(user, childCase)
  return ['dcpu', 'cwc', 'dm'].includes(user.role) && user.districtId === childCase.districtId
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

/** The enforcement track opens the moment the record is sent, and runs beside the child's care. */
function onEnforcement(childCase: ChildCase) {
  return !['draft', 'registered', 'closed'].includes(childCase.status)
}

/** Compensation still to be recovered or paid. */
export function compensationOpen(childCase: ChildCase) {
  return onEnforcement(childCase) && childCase.compensationStatus !== 'paid'
}

export function firMissing(childCase: ChildCase) {
  return onEnforcement(childCase) && !childCase.firNo
}

/** An FIR is registered and no court has decided yet. */
export function prosecutionOpen(childCase: ChildCase) {
  return onEnforcement(childCase) && Boolean(childCase.firNo) && !['convicted', 'acquitted'].includes(childCase.prosecutionStage)
}

const NODAL: SchemeDept[] = ['education', 'health', 'social_welfare']

/** Education, health and social welfare: a benefit is not enrolled, or not received in full. */
export function departmentsOpen(childCase: ChildCase) {
  return NODAL.some((department) => schemeWaiting(childCase, department)) || transferWaiting(childCase, NODAL)
}

/**
 * The stage after the final order. The departments have the case until each of them has enrolled the child;
 * then follow-up takes over. Money still on its way does not hold follow-up back.
 */
export function stageAfterOrder(childCase: ChildCase): ChildCase['status'] {
  if (childCase.status === 'card_issued' && childCase.followUps.some((visit) => visit.kind !== 'earlier')) return 'monitoring'
  if (childCase.status !== 'cwc_ordered' && childCase.status !== 'rehab_in_progress') return childCase.status
  const visited = childCase.followUps.some((visit) => visit.kind !== 'earlier')
  // The first visit after the card starts long-term tracking, even while departments are still enrolling.
  if (childCase.cwc?.cardApproved && visited) return 'monitoring'
  if (childCase.cwc?.cardApproved && !NODAL.some((department) => schemeWaiting(childCase, department))) {
    return visited ? 'monitoring' : 'card_issued'
  }
  const started = childCase.rehab.some((entry) => entry.recommended && entry.enrolled && entry.schemeId !== COMPENSATION_SCHEME)
  return started ? 'rehab_in_progress' : childCase.status
}

/** The child was rescued before: the first rehabilitation failed. */
export const isReRescue = (childCase: Pick<ChildCase, 'profile'>) => Boolean(childCase.profile.previousChildId)

/** A re-rescue whose cause nobody has recorded yet. */
export function failureOpen(childCase: ChildCase) {
  return isReRescue(childCase) && !childCase.failureReview && !['draft', 'registered', 'closed'].includes(childCase.status)
}

export function canReviewFailure(user: User, childCase: ChildCase) {
  return user.role === 'dcpu' && user.districtId === childCase.districtId && failureOpen(childCase)
}

/** The last visit found the child out of school. */
export function droppedOut(childCase: ChildCase) {
  return childCase.status !== 'closed' && childCase.followUps[0]?.schooling === 'dropped_out'
}

/** Rescued, but the committee has not recorded the production of the child yet. Verifying the record does not change that. */
export function awaitsProduction(childCase: ChildCase) {
  return !childCase.producedOn && ['draft', 'registered', 'forwarded_locked', 'ls_verified'].includes(childCase.status)
}

/** Not produced before the committee, more than a day after the rescue. */
export function isPastDay(childCase: ChildCase) {
  return awaitsProduction(childCase) && hoursSince(childCase.rescueDate) >= 24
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

/** When the next follow-up visit is due; empty when none is planned. The first one is due a month after the card. */
export function nextVisitOn(childCase: ChildCase, settings: Settings) {
  if (!SCHEME_STATUSES.includes(childCase.status)) return ''
  const planned = childCase.followUps[0]?.nextDate
  if (planned) return planned
  return !childCase.followUps.some((visit) => visit.kind !== 'earlier') && childCase.cwc?.cardApproved && childCase.cwc.cardDate ? addDays(childCase.cwc.cardDate, settings.visitDays) : ''
}

/** Follow-up is close in these first months, counted from the first visit, and less frequent afterwards. */
export const CLOSE_FOLLOW_UP_MONTHS = 6

/** The date to suggest for the visit after the one made on this date. */
export function visitAfter(childCase: ChildCase, date: string, settings: Settings) {
  const first = [date, ...childCase.followUps.filter((visit) => visit.kind !== 'earlier').map((visit) => visit.date)].sort()[0]
  const soon = addDays(date, settings.visitDays)
  return soon <= addMonths(first, CLOSE_FOLLOW_UP_MONTHS) ? soon : addDays(date, settings.visitDaysLater)
}

/** A planned visit whose day has come, or no visit planned yet. An officer who said no further visit is needed is not reminded. */
export function visitDue(childCase: ChildCase, settings: Settings, today = todayISO()) {
  const next = nextVisitOn(childCase, settings)
  if (next) return next <= today
  if (childCase.status === 'card_issued') return true
  const last = childCase.followUps[0]
  return childCase.status === 'monitoring' && (!last || last.kind === 'earlier')
}

export function lastCareNote(childCase: ChildCase) {
  return childCase.cciNotes.map((note) => note.date).sort().at(-1) ?? ''
}

/** A child in an institution without a recent care note. The first note is due as soon as the child is admitted; later notes follow the daily interval. */
export function careNoteDue(childCase: ChildCase, settings: Settings, today = todayISO()) {
  if (childCase.status === 'closed' || !livesIn(childCase) || needsAdmission(childCase)) return false
  const last = lastCareNote(childCase)
  if (!last) return true
  return daysBetween(last, today) >= settings.careNoteDays
}

/** What the present time limit is for: the officer's step, or one of the committee's duties under the law. */
export type ClockKind = 'step' | 'production' | 'sir' | 'order'

export interface StepClock {
  kind: ClockKind
  /** The day the count starts. */
  from: string
  /** Last day allowed. */
  dueOn: string
  /** Days allowed. */
  limit: number
}

/** The committee's two dates, counted from the day the child was first produced; null before that. */
export function committeeDates(childCase: Pick<ChildCase, 'producedOn'>, settings: Settings) {
  if (!childCase.producedOn) return null
  return { report: addDays(childCase.producedOn, settings.stepDays.cwc), order: addMonths(childCase.producedOn, settings.orderMonths) }
}

/** The time limit that runs now. From the rescue to the order it is the next duty not yet done: production, report, then order. */
export function stepClock(childCase: ChildCase, settings: Settings): StepClock | null {
  // Provisional: the 24 hours run until the committee verifies the record with the child before it.
  if (isProvisional(childCase)) return { kind: 'production', from: childCase.rescueDate, dueOn: addDays(childCase.rescueDate, 1), limit: 1 }
  if (childCase.status === 'ls_verified') {
    const dates = committeeDates(childCase, settings)
    if (!dates) return { kind: 'production', from: childCase.rescueDate, dueOn: addDays(childCase.rescueDate, 1), limit: 1 }
    if (!sirFiled(childCase.sir)) return { kind: 'sir', from: childCase.producedOn, dueOn: dates.report, limit: settings.stepDays.cwc }
    return { kind: 'order', from: childCase.producedOn, dueOn: dates.order, limit: daysBetween(childCase.producedOn, dates.order) }
  }
  const holder = holderOf(childCase)
  if (holder !== 'leo' && holder !== 'departments') return null
  const from = childCase.statusSince.slice(0, 10)
  const limit = settings.stepDays[holder]
  return { kind: 'step', from, dueOn: addDays(from, limit), limit }
}

/** Whole days the present time limit has been running. */
export function daysOnClock(childCase: ChildCase, settings: Settings) {
  const clock = stepClock(childCase, settings)
  return clock ? Math.max(0, daysBetween(clock.from, todayISO())) : daysAtStep(childCase)
}

/** Whole days the case has been at its present step. */
export function daysAtStep(childCase: Pick<ChildCase, 'statusSince'>) {
  return Math.max(0, Math.floor(hoursSince(childCase.statusSince.slice(0, 10)) / 24))
}

/** Days the present officer has for this step. Follow-up has its own dates, so it has no limit here. */
export function stepLimit(childCase: ChildCase, settings: Settings) {
  return stepClock(childCase, settings)?.limit ?? null
}

export function isLate(childCase: ChildCase, settings: Settings) {
  const limit = stepLimit(childCase, settings)
  return limit !== null && daysOnClock(childCase, settings) > limit
}

/** Every list of work: the record changed last is on top, so a new one is seen at once. */
export function newestFirst(a: ChildCase, b: ChildCase) {
  return (Date.parse(b.updatedAt) || 0) - (Date.parse(a.updatedAt) || 0) || b.rescueDate.localeCompare(a.rescueDate)
}

export function workQueue(user: User, cases: ChildCase[]) {
  const mine = cases.filter((item) => canViewCase(user, item))
  let rows = mine
  switch (user.role) {
    case 'leo':
      rows = mine.filter((item) => item.status === 'draft' || item.status === 'registered' || (isProvisional(item) && !registrationReady(item)))
      break
    case 'ls':
      rows = mine.filter((item) => firMissing(item) || prosecutionOpen(item) || compensationOpen(item) || toAnswer(user, item).length > 0)
      break
    case 'cwc':
      rows = mine.filter(
        (item) =>
          isProvisional(item) ||
          (item.status === 'ls_verified' && sirFiled(item.sir)) ||
          ((item.status === 'cwc_ordered' || item.status === 'rehab_in_progress') && !item.cwc?.cardApproved) ||
          canReintegration(user, item),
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
      rows = mine.filter((item) => (item.status === 'ls_verified' && !sirFiled(item.sir)) || SCHEME_STATUSES.includes(item.status) || failureOpen(item) || toAnswer(user, item).length > 0)
      break
    case 'cid':
      rows = mine.filter(
        (item) => item.firNo && item.prosecutionStage !== 'convicted' && item.prosecutionStage !== 'acquitted',
      )
      break
    default:
      rows = mine
  }
  return [...rows].sort(newestFirst)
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
    reintegration: role === 'dcpu' || role === 'cwc' || role === 'cci' || role === 'ls' || role === 'admin' || role === 'dm' || role === 'lc' || role === 'scps',
    recommendations: ['ls', 'cwc', 'dcpu', 'dm', 'lc', 'scps', 'admin'].includes(role),
    documents: !nodal,
    card: !nodal && role !== 'cci' && role !== 'cid',
  }
}

export type DutyKind =
  | 'edit'
  | 'forward'
  | 'verify'
  | 'return'
  | 'order'
  | 'transfer'
  | 'card'
  | 'close'
  | 'schemes'
  | 'compensation'
  | 'admission'
  | 'care'
  | 'followup'
  | 'recommend'
  | 'answer'
  | 'fir'
  | 'legal'
  | 'relief'
  | 'sir'
  | 'production'
  | 'failure'
  | 'review'
  | 'wait'

export interface RoleDuty {
  kind: DutyKind
  textKey: string
}

function sameDistrict(user: User, childCase: ChildCase) {
  return isStateRole(user.role) || user.districtId === childCase.districtId
}

/** The enforcement jobs in the order they are done. */
export const ENFORCEMENT: DutyKind[] = ['fir', 'compensation', 'relief', 'legal']

/** The forms this login should fill on this case. Oversight roles get a review note. */
export function roleDuties(user: User, childCase: ChildCase): RoleDuty[] {
  if (user.role === 'admin' || user.role === 'scps') {
    return [{ kind: 'review', textKey: user.role === 'admin' ? 'duty.admin' : 'duty.review' }]
  }
  if (user.role === 'dm') {
    const duties: RoleDuty[] = [{ kind: 'review', textKey: 'duty.review' }]
    if (canReintegration(user, childCase)) duties.push({ kind: 'followup', textKey: 'duty.followup' })
    return duties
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
  else if (canEditRegistration(user, childCase)) duties.push({ kind: 'edit', textKey: user.role === 'cwc' ? 'duty.cwcCorrect' : isProvisional(childCase) ? 'duty.leoProvisional' : 'duty.leoIncomplete' })
  if (canVerify(user, childCase)) duties.push({ kind: 'verify', textKey: 'duty.cwcVerify' })
  if (canReturn(user, childCase)) duties.push({ kind: 'return', textKey: 'duty.cwcReturn' })
  if (canCwc(user, childCase)) duties.push(sirFiled(childCase.sir) ? { kind: 'order', textKey: 'duty.cwcOrder' } : { kind: 'transfer', textKey: 'duty.transfer' })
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
  if (canAddCciNote(user, childCase)) duties.push(needsAdmission(childCase) ? { kind: 'admission', textKey: 'duty.admission' } : { kind: 'care', textKey: 'duty.care' })
  if (canReviewFailure(user, childCase)) duties.push({ kind: 'failure', textKey: 'duty.failure' })
  if (canReintegration(user, childCase)) duties.push({ kind: 'followup', textKey: 'duty.followup' })
  if (canAddLegal(user, childCase)) {
    duties.push({ kind: 'fir', textKey: 'duty.fir' }, { kind: 'legal', textKey: 'duty.legal' })
  }
  if (['leo', 'ls', 'lc'].includes(user.role) && sameDistrict(user, childCase) && !['draft', 'registered'].includes(childCase.status)) {
    duties.push({ kind: 'relief', textKey: 'duty.relief' })
  }
  if (user.role === 'dcpu' && sameDistrict(user, childCase) && !['draft', 'registered', 'forwarded_locked'].includes(childCase.status)) {
    duties.push({ kind: 'sir', textKey: 'duty.sir' })
  }
  if (user.role === 'cwc' && sameDistrict(user, childCase) && !['draft', 'registered', 'forwarded_locked', 'closed'].includes(childCase.status)) {
    duties.push({ kind: 'production', textKey: 'duty.production' })
  }

  // The superintendent's forms stand in the order of the work: the FIR, the money due, the funds, then the court.
  if (user.role === 'ls') duties.sort((a, b) => ENFORCEMENT.indexOf(a.kind) - ENFORCEMENT.indexOf(b.kind))
  if (duties.length > 0) return duties
  return [{ kind: 'wait', textKey: waitingKey(user, childCase, schemeOpen) }]
}

/** The one duty that is this officer's turn now. The others stay available beside it. */
export function primaryDuty(user: User, childCase: ChildCase, duties: RoleDuty[], settings: Settings): RoleDuty | undefined {
  const pick = (kind: DutyKind) => duties.find((duty) => duty.kind === kind)
  // A record that was sent back is corrected before it goes on again.
  if (childCase.returnReason && pick('edit')) return pick('edit')
  const handover = pick('verify') ?? pick('forward') ?? (isProvisional(childCase) && registrationReady(childCase) ? undefined : pick('edit')) ?? pick('order') ?? pick('card')
  if (handover) return handover
  if (pick('answer')) return pick('answer')
  const department = DEPARTMENT_OF[user.role]
  switch (user.role) {
    case 'ls':
      if (firMissing(childCase)) return pick('fir')
      if (prosecutionOpen(childCase) && childCase.prosecutionStage === 'not_started') return pick('legal')
      return compensationOpen(childCase) ? pick('compensation') : prosecutionOpen(childCase) ? pick('legal') : undefined
    case 'dcpu':
      if (childCase.status === 'ls_verified' && !sirFiled(childCase.sir)) return pick('sir')
      if (pick('failure')) return pick('failure')
      // Follow-up opens with the card, while departments are still enrolling.
      if (childCase.cwc?.cardApproved && pick('followup') && !followUpStarted(childCase)) return pick('followup')
      if (followUpStarted(childCase)) return benefitsPending(childCase) || visitDue(childCase, settings) ? pick('followup') : pick('close')
      return undefined
    case 'cwc':
      if (childCase.cwc?.cardApproved && pick('followup') && visitDue(childCase, settings)) return pick('followup')
      return undefined
    case 'cci':
      return pick('admission') ?? (careNoteDue(childCase, settings) ? pick('care') : undefined) ?? (visitDue(childCase, settings) ? pick('followup') : undefined)
    case 'dm':
      return visitDue(childCase, settings) ? pick('followup') : undefined
    case 'cid':
      return ['convicted', 'acquitted'].includes(childCase.prosecutionStage) ? undefined : pick('legal')
    default:
      return department && (schemeWaiting(childCase, department) || transferWaiting(childCase, [department])) ? pick('schemes') : undefined
  }
}

export type Holder = 'leo' | 'cwc' | 'departments' | 'dcpu'

/** Who has the case now; nobody once it is closed. The labour superintendent works beside them and never holds it. */
export function holderOf(childCase: Pick<ChildCase, 'status' | 'sir'>): Holder | null {
  switch (childCase.status) {
    case 'draft':
    case 'registered':
      return 'leo'
    case 'forwarded_locked':
      return 'cwc'
    case 'ls_verified':
      // The committee has ordered the investigation; the order waits for the report.
      return sirFiled(childCase.sir) ? 'cwc' : 'dcpu'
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
  const waiting: Array<SchemeDept | 'card'> = NODAL.filter((department) => schemeWaiting(childCase, department))
  if ((childCase.status === 'cwc_ordered' || childCase.status === 'rehab_in_progress') && !childCase.cwc?.cardApproved) waiting.push('card')
  return waiting
}

function waitingKey(user: User, childCase: ChildCase, schemeOpen: boolean) {
  switch (user.role) {
    case 'leo':
      return isProvisional(childCase) ? 'duty.leoSent' : 'duty.leoLater'
    case 'ls':
      return childCase.status === 'draft' || childCase.status === 'registered' ? 'duty.lsWait' : 'duty.lsLater'
    case 'cwc':
      return ['draft', 'registered'].includes(childCase.status) ? 'duty.cwcWait' : 'duty.cwcLater'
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
      return 'next.verified'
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

const STEP_OF: Record<ChildCase['status'], JourneyStep> = {
  draft: 'register',
  registered: 'register',
  forwarded_locked: 'check',
  ls_verified: 'committee',
  cwc_ordered: 'support',
  rehab_in_progress: 'support',
  card_issued: 'followup',
  monitoring: 'followup',
  closed: 'closed',
}

export function journeyStep(childCase: Pick<ChildCase, 'status'>): JourneyStep {
  return STEP_OF[childCase.status]
}

/**
 * The roles the case is waiting for at this moment. A sent record belongs to the committee and the labour
 * superintendent together; the superintendent stays on it until the FIR is on file.
 */
export function waitingRoles(childCase: ChildCase): User['role'][] {
  const holder = holderOf(childCase)
  if (!holder) return []
  const enforcement: User['role'][] = isProvisional(childCase) || firMissing(childCase) ? ['ls'] : []
  if (holder !== 'departments') return [holder, ...enforcement]
  const roles = Object.keys(DEPARTMENT_OF) as User['role'][]
  return [...waitingOn(childCase).flatMap((item) => (item === 'card' ? ['cwc' as const] : roles.filter((role) => DEPARTMENT_OF[role] === item))), ...enforcement]
}
