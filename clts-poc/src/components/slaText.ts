import type { TFunction } from 'i18next'
import { formatDate } from '../lib/format.ts'
import type { Sla } from '../store/sla.ts'
import type { Locale } from '../store/types.ts'

/** The time limit in words, for the screen and for downloads. */
export function slaText(sla: Sla, t: TFunction, locale: Locale) {
  if (sla.state === 'closed') return t('status.closed')
  if (sla.state === 'visit') return t('sla.visitDue')
  if (sla.left === null) return sla.dueOn ? t('sla.nextVisit', { date: formatDate(sla.dueOn, locale) }) : t('sla.noVisit')
  if (sla.left < 0) return t('sla.lateBy', { count: -sla.left })
  return sla.left === 0 ? t('sla.dueToday') : t('sla.daysLeft', { count: sla.left })
}
