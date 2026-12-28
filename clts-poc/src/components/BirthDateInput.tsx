// Date of birth as three short lists. A calendar opens on the present month, which is slow for a year long past.

import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useStore } from '../store/Store.tsx'
import { SelectInput } from './ui.tsx'

/** Oldest year offered, counted back from this year. */
const YEARS_BACK = 100

const two = (value: number) => String(value).padStart(2, '0')

export function BirthDateInput({
  label,
  error,
  value,
  onChange,
  big = false,
}: {
  label: string
  error?: string
  /** YYYY-MM-DD, or empty until day, month and year are all chosen. */
  value: string
  onChange: (value: string) => void
  /** Phone app size. */
  big?: boolean
}) {
  const { t } = useTranslation()
  const { locale } = useStore()
  const errorId = useId()
  const [parts, setParts] = useState({ year: 0, month: 0, day: 0 })
  const [y, m, d] = value.split('-').map(Number)
  const now = value ? { year: y, month: m, day: d } : parts
  const today = new Date()
  const thisYear = today.getFullYear()

  // Only dates up to today can be chosen, and only days that the month has.
  const lastMonth = (year: number) => (year === thisYear ? today.getMonth() + 1 : 12)
  const lastDay = (year: number, month: number) => {
    if (!month) return 31
    if (year === thisYear && month === today.getMonth() + 1) return today.getDate()
    // Without a year, 29 February stays possible.
    return new Date(year || 2000, month, 0).getDate()
  }
  const pick = (patch: Partial<typeof parts>) => {
    const next = { ...now, ...patch }
    if (next.month > lastMonth(next.year)) next.month = 0
    if (next.day > lastDay(next.year, next.month)) next.day = 0
    setParts(next)
    onChange(next.year && next.month && next.day ? `${next.year}-${two(next.month)}-${two(next.day)}` : '')
  }

  const oldest = Math.min(thisYear - YEARS_BACK, now.year || thisYear)
  const lists = [
    { key: 'day' as const, options: Array.from({ length: lastDay(now.year, now.month) }, (_, index) => ({ value: index + 1, text: String(index + 1) })) },
    {
      key: 'month' as const,
      options: Array.from({ length: lastMonth(now.year) }, (_, index) => ({ value: index + 1, text: new Date(2000, index, 1).toLocaleDateString(locale === 'hi' ? 'hi-IN' : 'en-IN', { month: 'long' }) })),
    },
    { key: 'year' as const, options: Array.from({ length: thisYear - oldest + 1 }, (_, index) => ({ value: thisYear - index, text: String(thisYear - index) })) },
  ]
  return (
    <fieldset className="min-w-0" data-invalid={error ? '' : undefined} aria-describedby={error ? errorId : undefined}>
      <legend className={big ? 'mb-1 font-semibold' : 'mb-1 text-xs font-semibold tracking-wide text-slate-700'}>{label}</legend>
      <div className="grid grid-cols-[minmax(0,3fr)_minmax(0,5fr)_minmax(0,4fr)] gap-2">
        {lists.map(({ key, options }) => (
          <SelectInput key={key} aria-label={`${label.replace(' *', '')}: ${t(`form.${key}`)}`} className={big ? 'min-h-12 rounded-xl text-base' : ''} value={now[key] || ''} onChange={(event) => pick({ [key]: Number(event.target.value) })}>
            <option value="">{t(`form.${key}`)}</option>
            {options.map((item) => (
              <option key={item.value} value={item.value}>{item.text}</option>
            ))}
          </SelectInput>
        ))}
      </div>
      {error ? <span id={errorId} className="mt-1 block text-sm font-semibold text-red-800">{error}</span> : null}
    </fieldset>
  )
}
