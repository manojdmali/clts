// Every officer's work on one child, in one list: what is done, by whom, what waits, and what does not apply.
// Read from the child's own record, so the portal, the phone app and the seeded cases all give the same answer.

import registers from '../data/registers.json'
import { canOpen } from '../app/access.ts'
import type { AuditEntry, CaseStatus, ChildCase, RoleId, SchemeDept, Settings, User, WorkLine } from './types.ts'
import { STATUS_ORDER } from './types.ts'
import { sirFiled, sirProgress } from './records.ts'
import { schemeById } from '../lib/schemes.ts'
import { DEPARTMENT_OF, canViewCase, careNoteDue, caseView, failureOpen, isReRescue, livesIn, needsAdmission, registrationReady, rescueDistrictId, visitDue } from './workflow.ts'

/** gap: the step has passed, or the case is closed, and nothing was recorded. none: does not apply to this child. */
export type WorkState = 'done' | 'now' | 'gap' | 'later' | 'none'

export interface WorkItem {
  key: string
  role: RoleId
  state: WorkState
  /** Day of the latest work; empty when it is not known. */
  date: string
  /** Who did the latest work; empty when the record does not say. */
  by: string
  /** Officers who hold this post for the child, shown when nobody is named on the work. */
  posted: User[]
  detail: Array<{ key: string; params?: Record<string, string | number> }>
}

/** The order in which officers handle a child. The administrator looks after accounts and does no work on a child. */
export const WORK_ROLES: RoleId[] = ['leo', 'ls', 'cwc', 'cci', 'nodal_education', 'nodal_health', 'nodal_social', 'dcpu', 'cid', 'dm', 'lc', 'scps']

const reached = (childCase: ChildCase, status: CaseStatus) => STATUS_ORDER.indexOf(childCase.status) >= STATUS_ORDER.indexOf(status)

export function childWork(viewer: User, childCase: ChildCase, users: User[], audit: AuditEntry[], settings: Settings): WorkItem[] {
  const view = caseView(viewer)
  const closed = childCase.status === 'closed'
  const ordered = reached(childCase, 'cwc_ordered')
  const verified = reached(childCase, 'ls_verified')
  const nameOf = (id: string | undefined) => users.find((item) => item.id === id)
  const items: WorkItem[] = []

  const postedFor = (role: RoleId, early: boolean) => {
    const district = early ? rescueDistrictId(childCase) : childCase.districtId
    return users.filter((item) => {
      if (!item.active || item.role !== role) return false
      if (role === 'cci') return Boolean(item.institutionId) && item.institutionId === livesIn(childCase)
      return item.districtId === null || item.districtId === district
    })
  }

  const add = (
    role: RoleId,
    key: string,
    state: WorkState,
    more: { log?: (line: WorkLine) => boolean; date?: string; byUserId?: string; early?: boolean; detail?: WorkItem['detail'] } = {},
  ) => {
    // Work that has not been reached, or does not apply, has nobody's name on it.
    const line = more.log && state !== 'later' && state !== 'none' ? childCase.workLog.find(more.log) : undefined
    items.push({
      key,
      role,
      state,
      date: more.date || line?.at.slice(0, 10) || '',
      by: line?.userId ?? (nameOf(more.byUserId) ? (more.byUserId ?? '') : ''),
      posted: state === 'none' ? [] : postedFor(role, Boolean(more.early)),
      detail: more.detail ?? [],
    })
  }
  const did = (...actions: WorkLine['action'][]) => (line: WorkLine) => actions.includes(line.action)
  const saved = (summaryKey: string) => (line: WorkLine) => line.summaryKey === summaryKey

  // Labour enforcement officer: registers and sends.
  const ready = childCase.status !== 'draft' && (reached(childCase, 'forwarded_locked') || registrationReady(childCase))
  add('leo', 'register', ready ? 'done' : 'now', {
    log: did('create', 'sync'),
    byUserId: childCase.createdBy,
    early: true,
    detail: childCase.source === 'manual' ? [] : [{ key: `childwork.source.${childCase.source}` }],
  })
  add('leo', 'send', reached(childCase, 'forwarded_locked') ? 'done' : ready ? 'now' : 'later', {
    log: did('lock'),
    early: true,
    detail: childCase.returnReason ? [{ key: 'common.returned', params: { reason: childCase.returnReason } }] : [],
  })

  // Labour superintendent: the enforcement track, open from the moment the record is sent.
  const sent = reached(childCase, 'forwarded_locked')
  if (view.legal) {
    add('ls', 'fir', childCase.firNo ? 'done' : !sent ? 'later' : closed ? 'gap' : 'now', { log: saved('audit.fir'), detail: childCase.firNo ? [{ key: 'childwork.firNo', params: { no: childCase.firNo } }] : [] })
    const started = childCase.compensationStatus !== 'not_due'
    add('ls', 'compensation', childCase.compensationStatus === 'paid' ? 'done' : closed ? 'gap' : started || sent ? 'now' : 'later', {
      log: did('compensation'),
      date: childCase.compensationNotice.date,
      detail: started ? [{ key: `compStatus.${childCase.compensationStatus}` }] : [],
    })
  }
  if (view.sensitive || viewer.role === 'lc') {
    const { relief } = childCase
    add('ls', 'relief', relief.packageProvided ? 'done' : closed ? 'gap' : sent ? 'now' : 'later', { log: saved('audit.record_relief'), date: relief.packageDate })
  }

  // Child welfare committee: production with verification, then the final order with the card.
  add('cwc', 'verify', verified ? 'done' : sent ? 'now' : 'later', { log: did('verify'), early: true })
  if (view.order) {
    add('cwc', 'production', childCase.producedOn ? 'done' : ordered ? 'gap' : sent ? 'now' : 'later', { log: saved('audit.record_production'), date: childCase.producedOn })
  }
  if (['cwc', 'dcpu', 'ls', 'admin'].includes(viewer.role)) {
    const { done, total } = sirProgress(childCase.sir)
    add('dcpu', 'sir', sirFiled(childCase.sir) ? 'done' : closed ? 'gap' : verified ? 'now' : 'later', {
      log: saved('audit.record_sir'),
      date: childCase.sir.updatedOn,
      detail: done > 0 && done < total ? [{ key: 'childwork.parts', params: { done, total } }] : [],
    })
  }
  if (view.order) {
    const { cwc } = childCase
    const last = childCase.transfers?.at(-1)
    if (last) add('cwc', 'transfer', 'done', { log: did('transfer'), date: last.date, byUserId: last.byUserId })
    add('cwc', 'order', cwc ? 'done' : verified && sirFiled(childCase.sir) ? 'now' : 'later', { log: did('cwc'), date: cwc?.orderDate, detail: cwc ? [{ key: `placement.${cwc.placement}` }] : [] })
    add('cwc', 'card', cwc?.cardApproved ? 'done' : closed ? 'gap' : cwc ? 'now' : 'later', { log: did('card', 'cwc'), date: cwc?.cardApproved ? cwc.cardDate : '' })
  }

  // Institution: only for a child the committee placed in one.
  if (view.care) {
    const notes = childCase.cciNotes.length
    const home = livesIn(childCase)
    const admission = childCase.admission
    add('cci', 'admission', admission ? 'done' : !verified ? 'later' : !home ? 'none' : closed ? 'gap' : 'now', { log: saved('audit.admission'), date: admission?.date, byUserId: admission?.byUserId })
    const state = !verified ? 'later' : !home ? 'none' : needsAdmission(childCase) ? 'later' : notes === 0 && closed ? 'gap' : notes === 0 || careNoteDue(childCase, settings) ? 'now' : 'done'
    add('cci', 'care', state, {
      log: did('cci'),
      date: childCase.cciNotes.map((note) => note.date).sort().at(-1),
      detail: notes ? [{ key: 'step.notes', params: { count: notes } }] : [],
    })
  }

  // Departments: the benefits each one has to give. Compensation is the superintendent's own line above.
  for (const [role, department] of Object.entries(DEPARTMENT_OF) as Array<[RoleId, SchemeDept]>) {
    if (role === 'ls' || view.schemes === 'hidden' || (view.ownSchemesOnly && DEPARTMENT_OF[viewer.role] !== department)) continue
    const entries = childCase.rehab.filter((entry) => (entry.recommended || entry.enrolled) && schemeById(entry.schemeId)?.department === department)
    const enrolled = entries.filter((entry) => entry.enrolled).length
    const state = entries.length === 0 ? 'none' : !ordered ? 'later' : entries.every((entry) => entry.completed) ? 'done' : closed ? 'gap' : 'now'
    add(role, 'benefits', state, {
      log: (line) => line.action === 'rehab' && line.role === role,
      date: entries.map((entry) => entry.completedOn).sort().at(-1),
      detail: ordered && entries.length ? [{ key: 'step.enrolledOf', params: { done: enrolled, total: entries.length } }] : [],
    })
  }

  // Child protection unit: the cause of a re-rescue, visits and closing.
  if (view.reintegration && isReRescue(childCase)) {
    const review = childCase.failureReview
    add('dcpu', 'failure', review ? 'done' : failureOpen(childCase) ? 'now' : closed ? 'gap' : 'later', { log: saved('audit.failure'), date: review?.date, byUserId: review?.byUserId, detail: review ? [{ key: `failure.causes.${review.cause}` }] : [] })
  }
  if (view.reintegration) {
    const visits = childCase.followUps.length
    const state = visitDue(childCase, settings) ? 'now' : visits > 0 ? 'done' : closed ? 'gap' : reached(childCase, 'card_issued') ? 'now' : 'later'
    const visit = {
      log: did('reintegration'),
      date: childCase.followUps[0]?.date,
      byUserId: childCase.followUps[0]?.byUserId,
      detail: visits ? [{ key: 'dcpu.visits', params: { count: visits } }] : [],
    }
    add('dcpu', 'followup', state, visit)
    add('cwc', 'followup', state, visit)
    add('dm', 'followup', state, visit)
    if (livesIn(childCase)) add('cci', 'followup', state, visit)
  }
  add('dcpu', 'close', closed ? 'done' : childCase.status === 'monitoring' ? 'now' : 'later', {
    log: did('close'),
    date: childCase.closure?.date,
    byUserId: childCase.closure?.byUserId,
    detail: childCase.closure ? [{ key: `closure.reason.${childCase.closure.reason}` }] : [],
  })

  if (view.legal) {
    const stage = childCase.prosecutionStage
    const state = stage === 'convicted' || stage === 'acquitted' ? 'done' : !sent ? 'later' : closed && stage === 'not_started' ? 'gap' : 'now'
    add('cid', 'prosecution', state, { log: did('prosecution', 'legal'), detail: [{ key: `prosecution.${stage}` }] })
  }

  // Those who watch over the work: when each last opened this child, and what the commissioner asked for.
  if (view.recommendations) {
    const oversight = (role: RoleId) => {
      const seen = audit.find((entry) => entry.entityId === childCase.id && entry.action === 'view' && entry.role === role)
      items.push({
        key: 'oversee',
        role,
        state: seen ? 'done' : 'none',
        date: seen?.at.slice(0, 10) ?? '',
        by: seen?.userId ?? '',
        posted: postedFor(role, false),
        detail: seen ? [] : [{ key: 'childwork.notOpened' }],
      })
    }
    oversight('dm')
    oversight('lc')
    const asked = childCase.recommendations
    if (asked.length > 0) {
      const open = asked.filter((item) => !item.answer).length
      add('lc', 'recommend', open === 0 ? 'done' : closed ? 'gap' : 'now', { date: asked[0].date, byUserId: asked[0].byUserId, detail: [{ key: 'recommend.open', params: { count: open } }] })
    }
    oversight('scps')
  }
  return items
}

// ---------------------------------------------------------------------------------------------
// Records outside the case that belong to the same child.
// ---------------------------------------------------------------------------------------------

export type RegisterKind = 'middlemen' | 'ngos' | 'mukhias'
export type LinkKind = Exclude<RegisterKind, 'mukhias'>

/** A Mukhia is not linked by hand: the child's home panchayat or village decides. */
export function mukhiaOf(childCase: ChildCase) {
  const plain = (value: string) => value.toLowerCase().replace(/^(village|gram)\s+/, '').trim()
  const home = plain(childCase.profile.homeDistrict).replace(/\s+/g, '_')
  const places = [childCase.profile.panchayat, childCase.profile.village].map(plain).filter(Boolean)
  return registers.mukhias.find((item) => item.district === home && places.includes(plain(item.panchayat)))
}

/** The children a register entry is linked to. */
export function childrenOf(kind: RegisterKind, id: string, cases: ChildCase[]) {
  return cases.filter((item) => (kind === 'mukhias' ? mukhiaOf(item)?.id === id : item.links.includes(id)))
}

export function canLink(user: User, childCase: ChildCase) {
  if (childCase.status === 'closed' || !canOpen(user.role, 'registers') || !canViewCase(user, childCase)) return false
  return ['leo', 'ls', 'cid'].includes(user.role)
}

/** Other rescues of the same child, earlier and later, newest first. Follows the chain in both directions. */
export function otherRescues(childCase: ChildCase, cases: ChildCase[]) {
  const family = new Set([childCase.childId])
  let size = 0
  while (size !== family.size) {
    size = family.size
    for (const item of cases) {
      const earlier = item.profile.previousChildId
      if (earlier && (family.has(earlier) || family.has(item.childId))) family.add(earlier).add(item.childId)
    }
  }
  return cases.filter((item) => item.id !== childCase.id && family.has(item.childId)).sort((a, b) => b.rescueDate.localeCompare(a.rescueDate))
}
