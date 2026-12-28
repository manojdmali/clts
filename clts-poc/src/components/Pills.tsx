// One choice out of a few, all in view: one tap instead of opening a list.

import { useId } from 'react'
import { Check } from 'lucide-react'

export function Pills({
  label,
  error,
  value,
  options,
  text,
  onChange,
}: {
  label: string
  error?: string
  value: string
  options: readonly string[]
  text: (item: string) => string
  onChange: (value: string) => void
}) {
  const name = useId()
  // An older record may hold an answer that is no longer offered: it stays visible.
  const shown = value && !options.includes(value) ? [...options, value] : options
  return (
    <fieldset className="min-w-0" data-invalid={error ? '' : undefined}>
      <legend className="mb-1 text-xs font-semibold tracking-wide text-slate-700">{label}</legend>
      <div className="flex flex-wrap gap-1.5">
        {shown.map((item) => (
          <label
            key={item}
            className={`relative inline-flex min-h-10 cursor-pointer items-center rounded-lg border px-3 text-sm has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-700 sm:min-h-9 ${
              value === item ? 'border-brand-700 bg-brand-700 font-semibold text-white' : error ? 'border-red-600 bg-white hover:bg-slate-50' : 'border-slate-400 bg-white hover:border-brand-600 hover:bg-brand-50'
            }`}
          >
            <input type="radio" className="sr-only" name={name} value={item} checked={value === item} onChange={() => onChange(item)} />
            {text(item)}
          </label>
        ))}
      </div>
      {error ? <span className="mt-1 block text-sm font-semibold text-red-800">{error}</span> : null}
    </fieldset>
  )
}

/** Any number of choices out of a few, such as everyone who took part in the rescue. */
export function MultiPills<T extends string>({
  label,
  hint,
  error,
  value,
  options,
  text,
  onChange,
}: {
  label: string
  hint?: string
  error?: string
  value: T[]
  options: readonly T[]
  text: (item: T) => string
  onChange: (value: T[]) => void
}) {
  return (
    <fieldset className="min-w-0" data-invalid={error ? '' : undefined}>
      <legend className="mb-1 text-xs font-semibold tracking-wide text-slate-700">
        {label}
        {hint ? <span className="font-normal text-slate-600"> ({hint})</span> : null}
      </legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((item) => {
          const on = value.includes(item)
          return (
            <label
              key={item}
              className={`relative inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-sm has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-700 sm:min-h-9 ${
                on ? 'border-brand-700 bg-brand-700 font-semibold text-white' : error ? 'border-red-600 bg-white hover:bg-slate-50' : 'border-slate-400 bg-white hover:border-brand-600 hover:bg-brand-50'
              }`}
            >
              <input
                type="checkbox"
                className="sr-only"
                value={item}
                checked={on}
                // Kept in the order of the list, whatever the order of the taps.
                onChange={() => onChange(options.filter((other) => (other === item ? !on : value.includes(other))))}
              />
              <span aria-hidden className={`flex h-4 w-4 items-center justify-center rounded border ${on ? 'border-white' : 'border-slate-400'}`}>{on ? <Check size={12} strokeWidth={3} /> : null}</span>
              {text(item)}
            </label>
          )
        })}
      </div>
      {error ? <span className="mt-1 block text-sm font-semibold text-red-800">{error}</span> : null}
    </fieldset>
  )
}
