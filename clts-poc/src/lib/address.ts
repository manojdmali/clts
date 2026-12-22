import type { TFunction } from 'i18next'
import type { ChildCase } from '../store/types.ts'

/** The family's permanent address on one line. */
export function homeAddress(childCase: ChildCase, t: TFunction) {
  const p = childCase.profile
  return [p.village, p.panchayat && `${t('profile.panchayat')} ${p.panchayat}`, p.homeDistrict, p.homeState, p.pincode].filter(Boolean).join(', ') || t('common.none')
}
