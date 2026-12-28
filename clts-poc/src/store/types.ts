export type Locale = 'en' | 'hi'

export type RoleId =
  | 'leo'
  | 'ls'
  | 'cwc'
  | 'cci'
  | 'dcpu'
  | 'nodal_education'
  | 'nodal_health'
  | 'nodal_social'
  | 'dm'
  | 'lc'
  | 'scps'
  | 'cid'
  | 'admin'

export type CaseStatus =
  | 'draft'
  | 'registered'
  | 'forwarded_locked'
  | 'ls_verified'
  | 'cwc_ordered'
  | 'rehab_in_progress'
  | 'card_issued'
  | 'monitoring'
  | 'closed'

export type ClosureReason = 'rehab_complete' | 'reintegrated' | 'aged_out' | 'transferred'
export type ProsecutionStage =
  | 'not_started'
  | 'fir'
  | 'investigation'
  | 'chargesheet'
  | 'trial'
  | 'convicted'
  | 'acquitted'
export type CompensationStatus = 'not_due' | 'notice_issued' | 'recovered' | 'paid'

export interface Closure {
  reason: ClosureReason
  note: string
  date: string
  byUserId: string
}

/** 'unknown' = not answered yet (drafts and field captures); never assumed on the officer's behalf. */
export type Gender = 'female' | 'male' | 'other' | 'unknown'
export type Placement = 'cci' | 'parent' | 'fit_person' | 'transfer'
/** 'not_due': the benefit is not paid in money (school admission, treatment, training). */
export type DbtStatus = 'pending' | 'processing' | 'credited' | 'not_due'
export type SchemeDept = 'education' | 'health' | 'social_welfare' | 'labour'
export type RescueAgency = 'flying_squad' | 'police' | 'ngo' | 'labour' | 'unknown'
export type Relation = 'mother' | 'father' | 'guardian' | 'relative' | 'unknown'

export interface User {
  id: string
  username: string
  password: string
  name: string
  nameHi: string
  role: RoleId
  districtId: string | null
  posting: string
  postingHi: string
  phone: string
  /** Only for a child care institution officer: the one institution whose children they see. */
  institutionId?: string
  /** A switched-off account cannot sign in. Its name stays on the records it worked on. */
  active: boolean
  /** The password was set by the administrator, and the officer has not changed it yet. */
  tempPassword?: boolean
  /** An invented officer, made for the demonstration. */
  sample?: boolean
}

/** Rules the administrator can change without a new version of the system. */
export interface Settings {
  /** Minutes without activity before the officer is signed out. */
  idleMinutes: number
  /** Days a case may stay with each officer before it counts as late. For the committee: days for the investigation report, from the first production. */
  stepDays: { leo: number; cwc: number; departments: number }
  /** Months the committee has for its final order, from the first production. */
  orderMonths: number
  /** Days between follow-up visits in the first six months, suggested when a visit is recorded. */
  visitDays: number
  /** Days between follow-up visits after the first six months. */
  visitDaysLater: number
  /** Days after which a child in an institution needs a new care note. */
  careNoteDays: number
  /** When the last backup file was made; empty when there has been none. */
  lastBackupAt: string
}

export interface District {
  id: string
  name: string
  nameHi: string
  division: string
  divisionHi: string
  x: number
  y: number
  sampleRescues: number
  sampleRehabRate: number
  samplePendingCwc: number
}

export interface Block {
  id: string
  districtId: string
  name: string
  nameHi: string
}

export interface Station {
  id: string
  districtId: string
  name: string
  nameHi: string
}

export interface Committee {
  id: string
  districtId: string
  name: string
  nameHi: string
  phone: string
  address: string
}

export type InstitutionKind = 'childrens_home' | 'open_shelter' | 'adoption_agency' | 'other'

export interface Institution {
  id: string
  districtId: string
  name: string
  nameHi: string
  kind: InstitutionKind
  capacity: number
  phone: string
}

export interface Department {
  id: SchemeDept
  name: string
  nameHi: string
  phone: string
}

export interface Act {
  id: string
  name: string
  nameHi: string
}

export interface SchemeRule {
  maxAge?: number
  minAge?: number
  genders?: Gender[]
  castes?: string[]
  maxIncome?: number
}

export interface Scheme {
  id: string
  name: string
  nameHi: string
  department: SchemeDept
  reason: string
  reasonHi: string
  rule: SchemeRule
}

export interface RehabEntry {
  schemeId: string
  recommended: boolean
  enrolled: boolean
  sanctionNote: string
  sanctionNoteHi: string
  sanctionFile?: string
  dbtStatus: DbtStatus
  /** The child has received the benefit. The nodal officer keeps the child listed until then. */
  completed: boolean
  completedOn: string
}

export interface LegalEvent {
  id: string
  date: string
  title: string
  titleHi: string
  detail: string
  detailHi: string
  actId: string
  fileName?: string
}

/** One handover of a case from a committee to the committee of another district. */
export interface CaseTransfer {
  fromDistrictId: string
  toDistrictId: string
  date: string
  note: string
  noteHi: string
  byUserId: string
}

export interface CwcOrder {
  inquiryNote: string
  inquiryNoteHi: string
  placement: Placement
  fitPersonName: string
  /** The institution the child was placed in, for institutional care. */
  institutionId?: string
  orderDate: string
  cardApproved: boolean
  /** Final order type, as listed in the earlier CLTS (cpmis.org) final-order screen. */
  finalOrderType?: FinalOrderType
  /** Date the entitlement card was approved (for the card-generation time report). */
  cardDate?: string
}

// ---------------------------------------------------------------------------------------------
// Fields carried over from the earlier Bihar CLTS (cpmis.org, Labour Commissioner's 2017 report).
// ---------------------------------------------------------------------------------------------

export type PhotoReason = 'refused' | 'unwell' | 'no_camera' | 'older'
export type EducationLevel = 'illiterate' | 'class_1_5' | 'class_6_7' | 'class_8_10' | 'above_10' | 'not_specified'
export type FinalOrderType =
  | 'transferred'
  | 'restored_family'
  | 'kinship'
  | 'adoption'
  | 'sponsorship'
  | 'foster'
  | 'institutional'
  | 'others'
export type ProducedBy = 'leo' | 'police' | 'ngo' | 'childline' | 'other'
export type InterimOrder = 'cci_interim' | 'fit_facility' | 'restored_interim' | 'medical' | 'other'
export type SchoolStatus = 'never' | 'dropped_out' | 'attending'

/** Registration details from the rescued-child registration form (single form). */
export interface ChildProfile {
  /** Time of rescue, HH:MM. */
  rescueTime: string
  dobAvailable: boolean
  education: EducationLevel
  /** Caste name within the category (SC/ST/OBC/EBC/General). */
  casteName: string
  fatherName: string
  motherName: string
  /** Permanent address of the family. */
  village: string
  panchayat: string
  pincode: string
  homeDistrict: string
  /** 'Bihar' for children of this state; another state for inter-state cases. */
  homeState: string
  /** Child ID in the earlier CLTS (cpmis.org) for migrated records, e.g. BIH_GAYA_2016_102362. */
  legacyId: string
  /** Child ID of an earlier rescue of the same child (repeat rescue), if any. */
  previousChildId: string
  /** The officer said this is a different child, so the system does not link the earlier record again. */
  repeatCleared?: boolean
  /** The family has no phone, so the number is not missing. */
  noPhone: boolean
  /** Why there is no photograph. 'older' marks records made before a photograph was required. */
  photoReason: PhotoReason | ''
  /** Questions the officer answered with Unknown, so a draft does not ask again. */
  saidUnknown: Array<'religion' | 'caste'>
  /** The registering officer's remark on the legal side. */
  legalRemark: string
  /** Medical examination after the rescue: the day, and where with the findings. */
  medicalOn: string
  medicalNote: string
}

/** CM Relief Fund (₹25,000, annuity-based fixed deposit) tracking. */
export interface CmrfRecord {
  physicallyVerified: boolean
  verifiedOn: string
  eligible: boolean
  demandRaised: boolean
  demandReceived: boolean
  bankAvailable: boolean
  bankName: string
  transferred: boolean
  transferDate: string
  fdNumber: string
}

/** Labour Resources Department relief and compliance (Act / Compliance and Rehabilitation screens). */
export interface LrdRelief {
  /** Immediate relief package (₹1,800 / ₹3,000). */
  packageProvided: boolean
  packageDate: string
  packageAmount: number
  packageMode: 'cash' | 'bank' | ''
  /** ₹5,000 deposited by the State in the District Child Welfare-cum-Rehabilitation Account. */
  dcrwaDeposited: boolean
  dcrwaReason: string
  /** Minimum Wages Act: back wages claimed and collected (₹). */
  wagesClaimed: number
  wagesCollected: number
  cmrf: CmrfRecord
}

/** Production before the Child Welfare Committee and the preliminary order. */
export interface ProductionOrder {
  producedBy: ProducedBy | ''
  interimOrder: InterimOrder | ''
  /** Where the child stays until the final order, when the interim order names an institution. */
  institutionId: string
  /** Registered on the national Track the Child portal. */
  trackChild: boolean
  orderFileName: string
  /** The committee's remarks, also where it notes an entry of the labour officer that is wrong. */
  remarks: string
}

/** Who carried out the social investigation. */
export type SirOfficer = 'probation' | 'cwo' | 'social_worker'

/** Social investigation report (SIR), ordered by the committee and captured in eight parts. */
export interface SirRecord {
  officer: SirOfficer | ''
  schoolStatus: SchoolStatus | ''
  vocationalTraining: boolean
  vocationalType: string
  health: string
  family: string
  economy: string
  reasons: string
  status: string
  habits: string
  social: string
  /** Signed report, if one is uploaded. Optional. */
  fileName: string
  updatedOn: string
}

/** The institution has taken the child in, checked the child's health and started the individual care plan (ICP). */
export interface Admission {
  institutionId: string
  date: string
  health: string
  nutrition: string
  plan: string
  byUserId: string
}

export type Attendance = 'present' | 'leave' | 'absent'

/** The same child was rescued again: why the first rehabilitation did not hold. */
export type FailureCause = 'poverty' | 'debt' | 'dropout' | 'no_benefits' | 'trafficked' | 'family' | 'other'
export interface FailureReview {
  cause: FailureCause
  note: string
  date: string
  byUserId: string
}

export interface CciNote {
  id: string
  date: string
  attendance?: Attendance
  education: string
  educationHi: string
  health: string
  healthHi: string
  counselling: string
  counsellingHi: string
  /** Asked since phase 4; older notes do not have them. */
  behaviour?: string
  behaviourHi?: string
  progress?: string
  progressHi?: string
  fileName?: string
}

/** 'earlier' marks the single undated note kept before visits were recorded one by one. */
export type VisitKind = 'home' | 'institution' | 'office' | 'phone' | 'earlier'
export type LivingWith = 'family' | 'institution' | 'fit_person' | 'not_found' | ''

export type Schooling = 'attending' | 'training' | 'completed' | 'dropped_out'

/** One follow-up visit by the District Child Protection Unit. Visits are added, never overwritten. */
export interface FollowUpVisit {
  id: string
  date: string
  kind: VisitKind
  livingWith: LivingWith
  /** Asked since the zero-dropout check; older visits do not have it. */
  schooling?: Schooling
  health?: string
  note: string
  noteHi: string
  /** When the next visit is due; empty when no further visit is planned. */
  nextDate: string
  byUserId: string
}

export type RecommendTo = 'dcpu' | 'labour'

/** A recommendation of the Labour Commissioner on one child, and the answer of the office it was sent to. */
export interface Recommendation {
  id: string
  date: string
  to: RecommendTo
  text: string
  byUserId: string
  answer: { date: string; text: string; byUserId: string } | null
}

/** One value that was corrected after the record was sent. The old value is kept. */
export interface RecordChange {
  id: string
  at: string
  byUserId: string
  /** Path in the record, such as firNo or production.interimOrder. */
  field: string
  from: string
  to: string
}

export interface ChildCase {
  id: string
  childId: string
  name: string
  nameHi: string
  dob: string
  age: number
  gender: Gender
  religion: string
  caste: string
  aadhaarLast4: string
  rescueDate: string
  rescuePlace: string
  rescuePlaceHi: string
  districtId: string
  /** An id of the master list, or the name the officer typed when the list does not have it. */
  blockId: string
  stationId: string
  employerName: string
  natureOfWork: string
  natureOfWorkHi: string
  /** Everyone who took part in the rescue; empty when not known. */
  rescueAgencies: RescueAgency[]
  guardianName: string
  guardianRelation: Relation
  guardianPhone: string
  /** Rupees a year; null when the family income is not known. */
  familyIncome: number | null
  bankAccount: string
  ifsc: string
  status: CaseStatus
  locked: boolean
  returnReason: string
  firNo: string
  prosecutionStage: ProsecutionStage
  compensationStatus: CompensationStatus
  closure: Closure | null
  acts: string[]
  /** Sections applied, such as "BNS 146", and any law that is not in the list of acts. */
  lawSections: string
  otherLaws: string
  legalEvents: LegalEvent[]
  /** The committee the officer sent the child to at registration, and when. */
  referral: { districtId: string; date: string }
  /** Recorded by the committee when the child is produced before it. */
  producedOn: string
  cwc: CwcOrder | null
  admission: Admission | null
  failureReview: FailureReview | null
  /** Handovers between committees, oldest first. `districtId` is always the district handling the case now. */
  transfers?: CaseTransfer[]
  rehab: RehabEntry[]
  cciNotes: CciNote[]
  /** Newest first. */
  followUps: FollowUpVisit[]
  /** Newest first. */
  recommendations: Recommendation[]
  /** Everything officers have done on this child, newest first. The activity log drops old lines; this does not. */
  workLog: WorkLine[]
  /** Corrections made after the record was sent, newest first. Lines are only ever added. */
  changes: RecordChange[]
  /** Middlemen and NGOs of the registers linked to this child. The one place the link is kept. */
  links: string[]
  geoLabel: string
  geoLabelHi: string
  lat: number
  lng: number
  /** Rupees; 0 until the labour superintendent records an amount. With the status and notice, the only compensation record. */
  compensation: number
  /** The notice sent to the employer. */
  compensationNotice: { no: string; date: string }
  photoFileName: string
  /** Watermarked photo captured in the field app (small JPEG data URL). */
  photoDataUrl: string
  memoFileName: string
  firFileName: string
  source: 'manual' | 'memo_scan' | 'field_app' | 'legacy'
  /** When the record was captured on the device (field app only). */
  capturedAt: string
  demoLead: boolean
  createdBy: string
  updatedAt: string
  /** When the case reached its present stage or district. */
  statusSince: string
  profile: ChildProfile
  relief: LrdRelief
  production: ProductionOrder
  sir: SirRecord
}

export type AuditAction =
  | 'login'
  | 'logout'
  | 'view'
  | 'create'
  | 'edit'
  | 'lock'
  | 'export'
  | 'verify'
  | 'return'
  | 'cwc'
  | 'transfer'
  | 'card'
  | 'rehab'
  | 'cci'
  | 'legal'
  | 'reintegration'
  | 'close'
  | 'prosecution'
  | 'compensation'
  | 'timeout'
  | 'sync'
  | 'reset'
  | 'navigate'
  | 'master'
  | 'recommend'
  | 'user'
  | 'settings'

export interface AuditEntry {
  id: string
  at: string
  userId: string
  userName: string
  role: RoleId
  action: AuditAction
  entityId: string
  summaryKey: string
  summaryParams: Record<string, string>
  ip: string
  sessionMinutes: number
  /** Where the action was taken: the web portal or the CLTS Field mobile app. Missing on older entries = web. */
  channel?: Channel
}

/** One line of work kept with the child. The same id as its line in the activity log. */
export type WorkLine = Pick<AuditEntry, 'id' | 'at' | 'userId' | 'userName' | 'role' | 'action' | 'summaryKey' | 'summaryParams' | 'channel'>

/** The two front ends that share one data store. */
export type Channel = 'web' | 'mobile'

export interface CmsItem {
  id: string
  date: string
  title: string
  titleHi: string
  body: string
  bodyHi: string
  kind: 'notice' | 'news' | 'tender'
}

export interface CmsData {
  items: CmsItem[]
  contact: {
    address: string
    addressHi: string
    phone: string
    email: string
  }
}

/** A rescue captured in the field app and waiting for the network. */
export interface QueuedRescue {
  id: string
  capturedAt: string
  /** Day and time of the rescue; the moment of capture when left out. */
  rescueDate?: string
  rescueTime?: string
  name: string
  /** Same match the web registration uses: name, date of birth, and district. */
  dob?: string
  age: number
  gender: Gender
  rescuePlace: string
  employerName: string
  natureOfWork: string
  /** Missing on rescues queued before more than one could be chosen. */
  rescueAgencies?: RescueAgency[]
  guardianName: string
  guardianPhone: string
  noPhone?: boolean
  religion?: string
  aadhaarLast4?: string
  blockId?: string
  lat: number
  lng: number
  accuracy: number
  gpsSource: 'device' | 'sample'
  photoDataUrl: string
  note: string
}

export interface Persisted {
  version: 1
  cases: ChildCase[]
  audit: AuditEntry[]
  seenAlerts: string[]
  fieldQueue: QueuedRescue[]
  users: User[]
  settings: Settings
  locale: Locale
  session: { userId: string; startedAt: string } | null
}

export const STATUS_ORDER: CaseStatus[] = [
  'draft',
  'registered',
  'forwarded_locked',
  'ls_verified',
  'cwc_ordered',
  'rehab_in_progress',
  'card_issued',
  'monitoring',
  'closed',
]

export const PROSECUTION_ORDER: ProsecutionStage[] = [
  'not_started',
  'fir',
  'investigation',
  'chargesheet',
  'trial',
  'convicted',
  'acquitted',
]

export const COMPENSATION_ORDER: CompensationStatus[] = ['not_due', 'notice_issued', 'recovered', 'paid']

export const CLOSURE_REASONS: ClosureReason[] = ['rehab_complete', 'reintegrated', 'aged_out', 'transferred']

export const STATE_ROLES: RoleId[] = ['lc', 'scps', 'cid', 'admin']
