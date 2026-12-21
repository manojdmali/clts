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

export type Gender = 'female' | 'male' | 'other'
export type Placement = 'cci' | 'parent' | 'fit_person'
export type DbtStatus = 'pending' | 'processing' | 'credited'
export type SchemeDept = 'education' | 'health' | 'social_welfare' | 'labour'
export type RescueAgency = 'flying_squad' | 'police' | 'ngo' | 'labour'
export type Relation = 'mother' | 'father' | 'guardian' | 'relative'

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

export interface CwcOrder {
  inquiryNote: string
  inquiryNoteHi: string
  sirFileName: string
  placement: Placement
  fitPersonName: string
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

export type EducationLevel = 'illiterate' | 'class_1_5' | 'class_6_7' | 'class_8_10' | 'above_10' | 'not_specified'
export type MaritalStatus = 'unmarried' | 'married' | 'not_specified'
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
  maritalStatus: MaritalStatus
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
  /** ₹20,000 from the employer (M.C. Mehta judgment) reached the child's rehabilitation fund. */
  employerFundBenefited: boolean
  employerFundReason: string
  /** Minimum Wages Act: back wages claimed and collected (₹). */
  wagesClaimed: number
  wagesCollected: number
  ipcSections: string
  otherLaws: string
  cmrf: CmrfRecord
}

/** Production before the Child Welfare Committee and the preliminary order. */
export interface ProductionOrder {
  producedBy: ProducedBy | ''
  interimOrder: InterimOrder | ''
  /** Registered on the national Track the Child portal. */
  trackChild: boolean
  orderFileName: string
}

/** Social investigation report (SIR), captured by the committee in eight parts. */
export interface SirRecord {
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
  updatedOn: string
}

export interface CciNote {
  id: string
  date: string
  education: string
  educationHi: string
  health: string
  healthHi: string
  counselling: string
  counsellingHi: string
  fileName?: string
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
  blockId: string
  stationId: string
  employerName: string
  natureOfWork: string
  natureOfWorkHi: string
  rescueAgency: RescueAgency
  guardianName: string
  guardianRelation: Relation
  guardianPhone: string
  familyIncome: number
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
  legalEvents: LegalEvent[]
  producedOn: string
  cwc: CwcOrder | null
  rehab: RehabEntry[]
  cciNotes: CciNote[]
  reintegration: string
  reintegrationHi: string
  geoLabel: string
  geoLabelHi: string
  lat: number
  lng: number
  compensation: number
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
  name: string
  /** Same match the web registration uses: name, date of birth, and district. */
  dob?: string
  age: number
  gender: Gender
  rescuePlace: string
  employerName: string
  natureOfWork: string
  rescueAgency: RescueAgency
  guardianName: string
  guardianPhone: string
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
