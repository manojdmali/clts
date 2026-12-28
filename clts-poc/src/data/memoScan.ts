import type { Gender, Locale, RescueAgency } from '../store/types.ts'

/** Hides "Fill from rescue memo" and the memo file in registration for now. Set to true to bring both back. */
export const RESCUE_MEMO: boolean = false

/** Bank account and IFSC wait for a later requirement. Set to true to bring the fields back; saved numbers are kept. */
export const BANK_ACCOUNT: boolean = false

export const memoScan = {
  name: 'Anita Kumari',
  nameHi: 'अनीता कुमारी',
  dob: '2015-08-19',
  age: 11,
  gender: 'female' as Gender,
  religion: 'hindu',
  caste: 'EBC',
  aadhaarLast4: '9021',
  rescueDate: '2026-12-03',
  rescuePlace: 'Manpur household unit',
  rescuePlaceHi: 'मानपुर, घरेलू इकाई',
  districtId: 'gaya',
  blockId: 'gaya-manpur',
  stationId: 'ps-manpur',
  employerName: 'Household brass unit',
  natureOfWork: 'Brass polishing',
  natureOfWorkHi: 'पीतल की पॉलिश',
  rescueAgencies: ['flying_squad'] as RescueAgency[],
  guardianName: 'Usha Devi',
  guardianRelation: 'mother' as const,
  guardianPhone: '9800000099',
  familyIncome: 60000,
  bankAccount: 'XXXXXX9021',
  ifsc: 'PUNB0012345',
  firNo: '',
  acts: ['clpra'],
  referredOn: '2026-12-03',
  village: 'Manpur, Bunkar Tola',
  homeDistrict: 'Gaya',
  source: 'memo_scan' as const,
}

export const castes = ['General', 'EBC', 'OBC', 'SC', 'ST']
export const religions = ['hindu', 'muslim', 'christian', 'sikh']
export const agencies: RescueAgency[] = ['flying_squad', 'police', 'ngo', 'labour']

export function emptyDraft(locale: Locale) {
  return {
    name: '',
    nameHi: '',
    dob: '',
    age: 0,
    gender: 'female' as Gender,
    religion: 'hindu',
    caste: 'General',
    aadhaarLast4: '',
    rescueDate: '',
    rescuePlace: '',
    rescuePlaceHi: '',
    districtId: 'gaya',
    blockId: 'gaya-sadar',
    stationId: 'ps-gaya',
    employerName: '',
    natureOfWork: '',
    natureOfWorkHi: '',
    rescueAgencies: ['flying_squad'] as RescueAgency[],
    guardianName: '',
    guardianRelation: 'mother' as const,
    guardianPhone: '',
    familyIncome: 0,
    bankAccount: '',
    ifsc: '',
    firNo: '',
    acts: ['clpra'] as string[],
    producedOn: '',
    geoLabel: locale === 'hi' ? 'नमूना स्थान' : 'Sample location',
    geoLabelHi: 'नमूना स्थान',
    lat: 24.79,
    lng: 85.0,
    compensation: 20000,
    source: 'manual' as const,
  }
}
