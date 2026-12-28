// Defaults and option lists for the fields carried over from the earlier Bihar CLTS (cpmis.org).
// Kept apart from hydrate.ts so forms, reports and the seed loader share one definition.

import type {
  ChildCase,
  ChildProfile,
  CmrfRecord,
  EducationLevel,
  FinalOrderType,
  InterimOrder,
  LrdRelief,
  Placement,
  PhotoReason,
  ProducedBy,
  ProductionOrder,
  SchoolStatus,
  SirRecord,
} from './types.ts'

export const EDUCATION_LEVELS: EducationLevel[] = ['illiterate', 'class_1_5', 'class_6_7', 'class_8_10', 'above_10', 'not_specified']
export const PHOTO_REASONS: PhotoReason[] = ['refused', 'unwell', 'no_camera']
export const FINAL_ORDER_TYPES: FinalOrderType[] = [
  'transferred',
  'restored_family',
  'kinship',
  'adoption',
  'sponsorship',
  'foster',
  'institutional',
  'others',
]
export const PRODUCED_BY: ProducedBy[] = ['leo', 'police', 'ngo', 'childline', 'other']
export const INTERIM_ORDERS: InterimOrder[] = ['cci_interim', 'fit_facility', 'restored_interim', 'medical', 'other']
export const SCHOOL_STATUSES: SchoolStatus[] = ['never', 'dropped_out', 'attending']
export const SIR_PARTS = ['education', 'health', 'family', 'economy', 'reasons', 'status', 'habits', 'social'] as const
export type SirPart = (typeof SIR_PARTS)[number]

/** Relief amounts of the State Action Plan (revised 2017). */
export const RELIEF = { packageLow: 1800, packageHigh: 3000, dcrwa: 5000, cmrf: 25000 } as const

export const HOME_STATE = 'Bihar'

export function blankProfile(): ChildProfile {
  return {
    rescueTime: '',
    dobAvailable: true,
    education: 'not_specified',
    casteName: '',
    fatherName: '',
    motherName: '',
    village: '',
    panchayat: '',
    pincode: '',
    homeDistrict: '',
    homeState: HOME_STATE,
    legacyId: '',
    previousChildId: '',
    noPhone: false,
    photoReason: '',
    saidUnknown: [],
    legalRemark: '',
    medicalOn: '',
    medicalNote: '',
  }
}

export function blankCmrf(): CmrfRecord {
  return {
    physicallyVerified: false,
    verifiedOn: '',
    eligible: false,
    demandRaised: false,
    demandReceived: false,
    bankAvailable: false,
    bankName: '',
    transferred: false,
    transferDate: '',
    fdNumber: '',
  }
}

export function blankRelief(): LrdRelief {
  return {
    packageProvided: false,
    packageDate: '',
    packageAmount: 0,
    packageMode: '',
    dcrwaDeposited: false,
    dcrwaReason: '',
    wagesClaimed: 0,
    wagesCollected: 0,
    cmrf: blankCmrf(),
  }
}

export function blankProduction(): ProductionOrder {
  return { producedBy: '', interimOrder: '', institutionId: '', trackChild: false, orderFileName: '', remarks: '' }
}

export function blankSir(): SirRecord {
  return {
    officer: '',
    schoolStatus: '',
    vocationalTraining: false,
    vocationalType: '',
    health: '',
    family: '',
    economy: '',
    reasons: '',
    status: '',
    habits: '',
    social: '',
    fileName: '',
    updatedOn: '',
  }
}

/** Fills any field a stored record is missing, so older browser data keeps working. */
export function withRecords(input: Partial<Pick<ChildCase, 'profile' | 'relief' | 'production' | 'sir'>>) {
  const relief = { ...blankRelief(), ...(input.relief ?? {}) }
  relief.cmrf = { ...blankCmrf(), ...(input.relief?.cmrf ?? {}) }
  return {
    profile: { ...blankProfile(), ...(input.profile ?? {}) },
    relief,
    production: { ...blankProduction(), ...(input.production ?? {}) },
    sir: { ...blankSir(), ...(input.sir ?? {}) },
  }
}

/** The four outcomes a committee can choose, shared by the portal and the mobile app. */
export const CWC_OUTCOMES = {
  family: { placement: 'parent', label: 'cwc.outFamily' },
  cci: { placement: 'cci', label: 'cwc.outCci' },
  fit: { placement: 'fit_person', label: 'cwc.outFit' },
  transfer: { placement: 'transfer', label: 'cwc.outTransfer' },
} as const satisfies Record<string, { placement: Placement; label: string }>
export type CwcOutcome = keyof typeof CWC_OUTCOMES

/** The final order that matches a placement, used when a committee has not picked one. */
export function finalOrderFor(placement: Placement): FinalOrderType {
  if (placement === 'transfer') return 'transferred'
  if (placement === 'cci') return 'institutional'
  if (placement === 'fit_person') return 'kinship'
  return 'restored_family'
}

export function ageBand(age: number): 'below10' | 'from10to14' | 'from15to18' {
  if (age < 10) return 'below10'
  if (age <= 14) return 'from10to14'
  return 'from15to18'
}

export function isOutsideState(childCase: ChildCase) {
  return Boolean(childCase.profile.homeState) && childCase.profile.homeState !== HOME_STATE
}

/** The labour department's scheme that mirrors the compensation record. */
export const COMPENSATION_SCHEME = 'compensation'

/** The money has been recovered from the employer. */
export function compensationReceived(childCase: Pick<ChildCase, 'compensationStatus'>) {
  return childCase.compensationStatus === 'recovered' || childCase.compensationStatus === 'paid'
}

/** The report is with the committee: every part is written, or the signed file is attached. */
export function sirFiled(sir: SirRecord) {
  const { done, total } = sirProgress(sir)
  return Boolean(sir.fileName) || done === total
}

export function sirProgress(sir: SirRecord) {
  return { done: SIR_PARTS.filter((key) => (key === 'education' ? Boolean(sir.schoolStatus) : Boolean(sir[key]))).length, total: SIR_PARTS.length }
}
