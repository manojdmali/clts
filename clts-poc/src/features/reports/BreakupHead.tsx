import { useTranslation } from 'react-i18next'

export const BREAKUP_IDS = ['age', 'education', 'category', 'relief'] as const
export type BreakupId = (typeof BREAKUP_IDS)[number]

export function isBreakup(id: string): id is BreakupId {
  return (BREAKUP_IDS as readonly string[]).includes(id)
}

/** Latest rescue year in the rows, so the heading matches the cases on screen. */
export function caseYear(dates: string[]) {
  const years = dates.map((date) => date.slice(0, 4)).filter((year) => /^\d{4}$/.test(year))
  return years.sort().at(-1) ?? '2026'
}

/** Official head for the four CLTS break-up reports. */
export function BreakupHead({ id, year, compact = false }: { id: BreakupId; year: string; compact?: boolean }) {
  const { t } = useTranslation()
  return (
    <header className="border-b border-ink bg-white">
      <div className="flex items-center justify-between gap-2 bg-brand-800 px-3 py-1.5 text-white">
        <p className={`font-bold tracking-wide uppercase ${compact ? 'text-[10px]' : 'text-[11px]'}`}>
          CLTS{compact ? '' : ` · ${t('app.name')}`}
        </p>
        <p className={`shrink-0 font-bold tabular-nums ${compact ? 'text-[10px]' : 'text-[11px]'}`}>{t('reports.year', { year })}</p>
      </div>
      <div className="px-3 py-2">
        <h2 className={`font-bold leading-tight ${compact ? 'text-sm' : 'text-base'}`}>{t(`reports.${id}.title`)}</h2>
        {compact ? null : <p className="text-sm text-slate-600">{t(`reports.${id}.lede`)}</p>}
      </div>
    </header>
  )
}
