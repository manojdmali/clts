import { todayISO } from './format.ts'

/** A calendar day in YYYY-MM-DD form. */
export function isDay(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value)
}

export function afterToday(value: string, today = todayISO()) {
  return Boolean(value) && value > today
}

export function beforeDay(value: string, start: string) {
  return Boolean(value && start) && value < start
}

/** Registration dates that cannot stand together. Empty when the dates are usable. */
export function registrationDateProblem(input: {
  dob?: string
  rescueDate?: string
  referredOn?: string
  medicalOn?: string
}) {
  const rescue = input.rescueDate ?? ''
  if (afterToday(rescue) || afterToday(input.referredOn ?? '') || afterToday(input.medicalOn ?? '') || afterToday(input.dob ?? '')) return 'errors.futureDate'
  if (input.dob && rescue && input.dob > rescue) return 'errors.dobAfterRescue'
  if (input.referredOn && rescue && beforeDay(input.referredOn, rescue)) return 'errors.referredBeforeRescue'
  if (input.medicalOn && rescue && beforeDay(input.medicalOn, rescue)) return 'errors.medicalBeforeRescue'
  return ''
}

/** A later case date: not before the start day, and not after today. */
export function laterDateProblem(value: string, start: string, kind: 'produced' | 'order' | 'admission' | 'visit' | 'notice' | 'event') {
  if (!value) return ''
  if (afterToday(value)) return 'errors.futureDate'
  if (start && beforeDay(value, start)) return `errors.${kind}Before`
  return ''
}
