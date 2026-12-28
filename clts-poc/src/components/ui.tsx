import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react'
import { FILE_LIMIT, readFileAsDataUrl, saveStoredFile } from '../lib/files.ts'

const inputClass =
  'min-h-10 w-full rounded-sm border border-ink/30 bg-white px-2 text-sm text-ink disabled:cursor-not-allowed disabled:border-slate-300 disabled:bg-slate-200 disabled:text-slate-600 read-only:not-disabled:not-[select]:bg-slate-100'

export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string
  hint?: string
  error?: string
  children: ReactNode
}) {
  return (
    <label className="block" data-invalid={error ? '' : undefined}>
      <span className="mb-1 block text-xs font-semibold tracking-wide text-slate-700">{label}</span>
      {children}
      {error ? <span className="mt-1 block text-sm font-semibold text-red-800">{error}</span> : null}
      {hint ? <span className="mt-1 block text-xs text-slate-600">{hint}</span> : null}
    </label>
  )
}

export function TextInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${inputClass} ${props.className ?? ''}`} />
}

export function SelectInput(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`${inputClass} ${props.className ?? ''}`} />
}

export function FileField({
  label,
  hint,
  action,
  value,
  disabled,
  onPick,
}: {
  label: string
  hint?: string
  action: string
  value: string
  disabled?: boolean
  onPick: (fileName: string) => void
}) {
  return (
    <div>
      <span className="mb-1 block text-xs font-semibold tracking-wide text-slate-700">{label}</span>
      <label className="flex min-h-10 w-full cursor-pointer flex-wrap items-center justify-between gap-3 rounded-sm border border-dashed border-ink/40 bg-white px-2 py-1.5 text-sm">
        <span className="min-w-0 flex-1 truncate">{value || hint}</span>
        <span className="inline-flex min-h-8 shrink-0 items-center bg-brand-700 px-3 text-sm font-semibold text-white">{action}</span>
        <input
          type="file"
          disabled={disabled}
          className="sr-only"
          onChange={(event) => {
            const file = event.target.files?.[0]
            if (!file) {
              onPick('')
              return
            }
            onPick(file.name)
            if (file.size <= FILE_LIMIT) {
              void readFileAsDataUrl(file).then((dataUrl) => saveStoredFile(file.name, dataUrl))
            }
          }}
        />
      </label>
    </div>
  )
}

export function TextArea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      {...props}
      className={`min-h-20 w-full rounded-sm border border-ink/30 bg-white px-2 py-1.5 text-sm text-ink ${props.className ?? ''}`}
    />
  )
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost'
}

export function Button({ variant = 'primary', className = '', type = 'button', ...props }: ButtonProps) {
  const styles = {
    primary: 'bg-brand-700 text-white hover:bg-brand-800',
    secondary: 'border border-ink bg-white text-ink hover:bg-slate-50',
    danger: 'border border-red-300 bg-white text-red-900 hover:bg-red-50',
    ghost: 'bg-transparent text-brand-800 hover:bg-brand-50',
  }[variant]
  return (
    <button
      type={type}
      {...props}
      className={`inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-sm px-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${styles} ${className}`}
    />
  )
}

export function ScreenBar({ title, note, children }: { title: string; note?: string; children?: ReactNode }) {
  return (
    <div className="grid gap-1">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-lg font-bold">{title}</h1>
        {children ? <div className="flex flex-wrap items-center gap-2 [&_select]:min-h-10 [&_select]:w-auto">{children}</div> : null}
      </div>
      {note ? <p className="text-xs text-slate-500">{note}</p> : null}
    </div>
  )
}

export function Stat({
  label,
  value,
  valueClass = 'text-ink',
  boxClass = '',
}: {
  label: string
  value: string
  valueClass?: string
  boxClass?: string
}) {
  return (
    <div className={`rounded-sm border border-ink/20 bg-white px-3 py-2 ${boxClass}`}>
      <p className="truncate text-xs font-semibold text-slate-500" title={label}>
        {label}
      </p>
      <p className={`text-2xl font-bold leading-tight tracking-tight ${valueClass}`}>{value}</p>
    </div>
  )
}

export function PageHeading({ title, lede, meta }: { title: string; lede?: string; meta?: ReactNode }) {
  return (
    <header className="border border-ink bg-white">
      <div className="border-b border-ink bg-ink px-4 py-2.5 text-white">
        <h1 className="text-lg font-bold tracking-tight">{title}</h1>
      </div>
      {lede || meta ? (
        <div className="grid gap-2 px-4 py-2">
          {lede ? <p className="text-sm leading-relaxed text-slate-700">{lede}</p> : null}
          {meta ? <div className="flex flex-wrap items-center gap-2">{meta}</div> : null}
        </div>
      ) : null}
    </header>
  )
}

export function DetailGrid({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="grid border border-ink/15 sm:grid-cols-2">
      {rows.map(([label, value]) => (
        <div key={label} className="border-b border-r border-ink/10 px-3 py-1.5">
          <dt className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">{label}</dt>
          <dd className="text-sm font-semibold text-ink">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border border-ink bg-white">
      <h2 className="border-b border-ink bg-[#f4f6f8] px-3 py-2 text-sm font-bold tracking-wide text-ink uppercase">{title}</h2>
      <div className="grid gap-3 p-3">{children}</div>
    </section>
  )
}

export function Notice({ tone = 'info', children }: { tone?: 'info' | 'warn' | 'ok' | 'danger'; children: ReactNode }) {
  const styles = {
    info: 'border-sky-200 bg-sky-50',
    warn: 'border-amber-300 bg-amber-50',
    ok: 'border-brand-100 bg-brand-50',
    danger: 'border-red-300 bg-red-50',
  }[tone]
  return <p className={`rounded-sm border px-3 py-2 text-sm ${styles}`}>{children}</p>
}
