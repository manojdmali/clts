import type { Locale } from '../store/types.ts'

export function parseDay(iso: string) {
  const [year, month, day] = iso.slice(0, 10).split('-').map(Number)
  return new Date(year || 1970, (month || 1) - 1, day || 1)
}

/**
 * End month for charts. Case rescues are in 2026; a computer clock still on 2025
 * would otherwise draw an empty Jul–Dec 2025 axis.
 */
export function graphNow(rescueDates: string[], clock = new Date()) {
  const dataYear = rescueDates.reduce((max, date) => {
    const year = Number(date.slice(0, 4))
    return year > max ? year : max
  }, 0)
  const year = dataYear > clock.getFullYear() ? dataYear : clock.getFullYear()
  return new Date(year, clock.getMonth(), 1)
}

export function todayISO(now = new Date()) {
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

/** The clock time now, as HH:MM for a time field. */
export function timeNow(now = new Date()) {
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
}

/** The date a number of days after another, as YYYY-MM-DD. */
export function addDays(iso: string, days: number) {
  const date = parseDay(iso)
  date.setDate(date.getDate() + days)
  return todayISO(date)
}

/** The same day a number of months later; the last day of the month when that day does not exist. */
export function addMonths(iso: string, months: number) {
  const date = parseDay(iso)
  const day = date.getDate()
  date.setDate(1)
  date.setMonth(date.getMonth() + months)
  date.setDate(Math.min(day, new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()))
  return todayISO(date)
}

/** Whole days from one date to another. */
export function daysBetween(from: string, to: string) {
  return Math.round((parseDay(to).getTime() - parseDay(from).getTime()) / 864e5)
}

export function hoursSince(isoDate: string, now = new Date()) {
  if (!isoDate) return 0
  return (now.getTime() - parseDay(isoDate).getTime()) / 36e5
}

export function formatDate(value: string, locale: Locale) {
  if (!value) return '—'
  const date = parseDay(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString(locale === 'hi' ? 'hi-IN' : 'en-IN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}

export function formatDateTime(iso: string, locale: Locale) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return date.toLocaleString(locale === 'hi' ? 'hi-IN' : 'en-IN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function formatNumber(value: number, locale: Locale) {
  return value.toLocaleString(locale === 'hi' ? 'hi-IN' : 'en-IN')
}

export function formatMoney(value: number, locale: Locale) {
  return `₹${formatNumber(value, locale)}`
}

export function pickText(locale: Locale, en: string, hi: string) {
  if (locale === 'hi' && hi.trim()) return hi
  return en
}

export function ageFromDob(dob: string, now = new Date()) {
  const born = parseDay(dob)
  let age = now.getFullYear() - born.getFullYear()
  const month = now.getMonth() - born.getMonth()
  if (month < 0 || (month === 0 && now.getDate() < born.getDate())) age -= 1
  return age
}
