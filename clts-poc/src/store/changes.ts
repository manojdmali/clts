// The record is append-only: once it has been sent, a correction never replaces a value silently.
// The old and the new value are added to the child's list of changes, with the officer and the time.

import type { ChildCase, RecordChange, User } from './types.ts'
import { caseView } from './workflow.ts'

/** How a stored value is shown. A prefix such as "gender" stands for the words under that name in the language files. */
export type ValueKind = 'text' | 'date' | 'money' | 'yesno' | 'block' | 'station' | 'acts' | 'institution' | { words: string }

export type ChangeSection = 'registration' | 'fir' | 'legal' | 'compensation' | 'relief' | 'production' | 'sir'

type Need = 'rescue' | 'family' | 'sensitive' | 'legal' | 'relief' | 'order' | 'sir'

interface Tracked {
  label: string
  kind: ValueKind
  section: ChangeSection
  /** What a login must be allowed to see to read this line. */
  need: Need
}

const field = (section: ChangeSection, need: Need, label: string, kind: ValueKind = 'text'): Tracked => ({ section, need, label, kind })

export const TRACKED: Record<string, Tracked> = {
  name: field('registration', 'rescue', 'case.name'),
  dob: field('registration', 'rescue', 'case.dob', 'date'),
  age: field('registration', 'rescue', 'case.age'),
  gender: field('registration', 'rescue', 'case.gender', { words: 'gender' }),
  religion: field('registration', 'rescue', 'case.religion', { words: 'religion' }),
  caste: field('registration', 'rescue', 'case.caste', { words: 'caste' }),
  aadhaarLast4: field('registration', 'sensitive', 'case.aadhaar'),
  rescueDate: field('registration', 'rescue', 'case.rescueDate', 'date'),
  'profile.rescueTime': field('registration', 'rescue', 'profile.rescueTime'),
  rescuePlace: field('registration', 'rescue', 'case.place'),
  blockId: field('registration', 'rescue', 'case.block', 'block'),
  stationId: field('registration', 'rescue', 'case.station', 'station'),
  employerName: field('registration', 'rescue', 'case.employer'),
  natureOfWork: field('registration', 'rescue', 'case.work'),
  rescueAgencies: field('registration', 'rescue', 'case.agency', { words: 'agency' }),
  'profile.medicalOn': field('registration', 'family', 'profile.medicalOn', 'date'),
  'profile.medicalNote': field('registration', 'family', 'profile.medicalNote'),
  guardianName: field('registration', 'family', 'case.guardian'),
  guardianRelation: field('registration', 'family', 'form.relation', { words: 'relation' }),
  guardianPhone: field('registration', 'family', 'case.phone'),
  familyIncome: field('registration', 'sensitive', 'case.income', 'money'),
  'profile.fatherName': field('registration', 'family', 'profile.father'),
  'profile.motherName': field('registration', 'family', 'profile.mother'),
  'profile.village': field('registration', 'family', 'profile.village'),
  'profile.panchayat': field('registration', 'family', 'profile.panchayat'),
  'profile.homeDistrict': field('registration', 'family', 'profile.homeDistrict'),
  'profile.homeState': field('registration', 'family', 'profile.homeState'),
  'profile.pincode': field('registration', 'family', 'profile.pincode'),
  'profile.previousChildId': field('registration', 'rescue', 'profile.previous'),
  'profile.legalRemark': field('registration', 'legal', 'form.remark'),
  'referral.date': field('registration', 'rescue', 'form.referredOn', 'date'),
  acts: field('fir', 'legal', 'case.acts', 'acts'),
  firNo: field('fir', 'legal', 'case.fir'),
  firFileName: field('fir', 'legal', 'files.fir'),
  lawSections: field('fir', 'legal', 'relief.ipc'),
  otherLaws: field('fir', 'legal', 'relief.otherLaws'),
  prosecutionStage: field('legal', 'legal', 'prosecution.title', { words: 'prosecution' }),
  compensationStatus: field('compensation', 'legal', 'compStatus.title', { words: 'compStatus' }),
  compensation: field('compensation', 'legal', 'compStatus.amount', 'money'),
  'compensationNotice.no': field('compensation', 'legal', 'compStatus.noticeNo'),
  'compensationNotice.date': field('compensation', 'legal', 'compStatus.noticeDate', 'date'),
  'relief.packageProvided': field('relief', 'relief', 'relief.packageProvided', 'yesno'),
  'relief.packageDate': field('relief', 'relief', 'relief.packageDate', 'date'),
  'relief.packageAmount': field('relief', 'relief', 'relief.amount', 'money'),
  'relief.packageMode': field('relief', 'relief', 'relief.mode', { words: 'relief.modes' }),
  'relief.dcrwaDeposited': field('relief', 'relief', 'relief.dcrwa', 'yesno'),
  'relief.wagesClaimed': field('relief', 'relief', 'relief.wagesClaimed', 'money'),
  'relief.wagesCollected': field('relief', 'relief', 'relief.wagesCollected', 'money'),
  'relief.cmrf.verifiedOn': field('relief', 'relief', 'relief.verifiedOn', 'date'),
  'relief.cmrf.eligible': field('relief', 'relief', 'relief.eligible', 'yesno'),
  'relief.cmrf.demandRaised': field('relief', 'relief', 'relief.demandRaised', 'yesno'),
  'relief.cmrf.demandReceived': field('relief', 'relief', 'relief.demandReceived', 'yesno'),
  'relief.cmrf.transferred': field('relief', 'relief', 'relief.transferred', 'yesno'),
  'relief.cmrf.transferDate': field('relief', 'relief', 'relief.transferDate', 'date'),
  'relief.cmrf.fdNumber': field('relief', 'relief', 'relief.fd'),
  producedOn: field('production', 'order', 'case.produced', 'date'),
  'production.producedBy': field('production', 'order', 'production.producedBy', { words: 'production.by' }),
  'production.interimOrder': field('production', 'order', 'production.interim', { words: 'production.orders' }),
  'production.institutionId': field('production', 'order', 'cwc.institution', 'institution'),
  'production.trackChild': field('production', 'order', 'production.trackChild', 'yesno'),
  'production.orderFileName': field('production', 'order', 'production.orderFile'),
  'production.remarks': field('production', 'order', 'production.remarks'),
  'sir.officer': field('sir', 'sir', 'sir.officer', { words: 'sir.officers' }),
  'sir.schoolStatus': field('sir', 'sir', 'sir.school', { words: 'sir.schoolStatus' }),
  'sir.health': field('sir', 'sir', 'sir.parts.health'),
  'sir.family': field('sir', 'sir', 'sir.parts.family'),
  'sir.economy': field('sir', 'sir', 'sir.parts.economy'),
  'sir.reasons': field('sir', 'sir', 'sir.parts.reasons'),
  'sir.status': field('sir', 'sir', 'sir.parts.status'),
  'sir.habits': field('sir', 'sir', 'sir.parts.habits'),
  'sir.social': field('sir', 'sir', 'sir.parts.social'),
  'sir.fileName': field('sir', 'sir', 'sir.file'),
}

/** Values that mean "nothing recorded yet": filling one of these is an addition, not a change. */
const EMPTY = new Set(['', '0', 'false', 'unknown', 'not_started', 'not_due'])

function read(childCase: ChildCase, path: string) {
  const value = path.split('.').reduce<unknown>((part, key) => (part as Record<string, unknown> | null | undefined)?.[key], childCase)
  return Array.isArray(value) ? [...value].sort().join(',') : value == null ? '' : String(value)
}

/** What one save changed on a record that had already been sent. A draft is still being written, so it keeps no history. */
export function changesBetween(before: ChildCase, after: ChildCase, byUserId: string): RecordChange[] {
  if (before.status === 'draft' || before.status === 'registered') return []
  const at = new Date().toISOString()
  return Object.keys(TRACKED).flatMap((path) => {
    const from = read(before, path)
    const to = read(after, path)
    return from === to || EMPTY.has(from) ? [] : [{ id: `chg-${crypto.randomUUID()}`, at, byUserId, field: path, from, to }]
  })
}

/** The changes this login may read, newest first. */
export function visibleChanges(user: User, childCase: ChildCase, sections?: ChangeSection[]) {
  const view = caseView(user)
  const may: Record<Need, boolean> = {
    rescue: view.rescue === 'full',
    family: view.family,
    sensitive: view.sensitive,
    legal: view.legal,
    relief: view.sensitive || user.role === 'lc',
    order: view.order,
    sir: ['cwc', 'dcpu', 'ls', 'dm', 'admin'].includes(user.role),
  }
  return childCase.changes.filter((item) => {
    const tracked = TRACKED[item.field]
    return Boolean(tracked) && may[tracked.need] && (!sections || sections.includes(tracked.section))
  })
}
