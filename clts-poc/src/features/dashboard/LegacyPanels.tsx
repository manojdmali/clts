// Dashboard panels modelled on the earlier Bihar CLTS (cpmis.org):
//  - CumulativeStats: its "Cumulative Statistics" table (current month, last month, trend)
//  - LegacyBaseline: the 2025 progress and break-ups, beside the same measures for today's cases

import { useTranslation } from 'react-i18next'
import baseline from '../../data/legacy-baseline.json'
import { formatDate, graphNow, pickText } from '../../lib/format.ts'
import { EDUCATION_LEVELS, ageBand, compensationReceived } from '../../store/records.ts'
import type { ChildCase } from '../../store/types.ts'
import { useStore } from '../../store/Store.tsx'
import { rescueDistrictId } from '../../store/workflow.ts'
import { districtLabel } from '../../components/caseUi.tsx'
import { BreakupHead, type BreakupId, caseYear } from '../reports/BreakupHead.tsx'

function monthOf(iso: string | undefined) {
  return iso ? iso.slice(0, 7) : ''
}

function monthKeys(now = new Date()) {
  const key = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
  return { current: key(now), last: key(new Date(now.getFullYear(), now.getMonth() - 1, 1)) }
}

/** `districtId` is '' for the whole state. A case sent away has left `rows`, so transfers are counted from every case. */
export function CumulativeStats({ rows, districtId }: { rows: ChildCase[]; districtId: string }) {
  const { t, i18n } = useTranslation()
  const { cases } = useStore()
  const sent = cases.flatMap((item) => item.transfers ?? []).filter((item) => !districtId || item.fromDistrictId === districtId)
  const { current, last } = monthKeys(graphNow(rows.map((item) => item.rescueDate)))
  const measures: { key: string; count: (month: string) => number }[] = [
    { key: 'rescued', count: (m) => rows.filter((item) => monthOf(item.rescueDate) === m).length },
    {
      key: 'transferredTo',
      count: (m) =>
        sent.filter((item) => monthOf(item.date) === m).length +
        rows.filter((item) => item.cwc?.finalOrderType === 'transferred' && monthOf(item.cwc.orderDate) === m).length,
    },
    {
      key: 'transferredFrom',
      count: (m) =>
        rows.filter(
          (item) =>
            item.transfers?.some((move) => monthOf(move.date) === m && (!districtId || move.toDistrictId === districtId)) ||
            (monthOf(item.rescueDate) === m &&
              item.profile.homeState === 'Bihar' &&
              item.profile.homeDistrict !== '' &&
              item.profile.homeDistrict.toLowerCase() !== districtLabel(rescueDistrictId(item), 'en').toLowerCase()),
        ).length,
    },
    { key: 'investigation', count: (m) => rows.filter((item) => item.status === 'ls_verified' && monthOf(item.rescueDate) === m).length },
    { key: 'cards', count: (m) => rows.filter((item) => monthOf(item.cwc?.cardDate) === m).length },
  ]
  const monthName = (key: string) =>
    new Date(`${key}-01T00:00:00`).toLocaleDateString(i18n.language === 'hi' ? 'hi-IN' : 'en-IN', { month: 'long', year: 'numeric' })

  return (
    <section className="rounded-xl border border-slate-200 bg-white px-3 py-2">
      <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
        <h2 className="text-sm font-bold">{t('cumulative.title')}</h2>
        <p className="text-[11px] text-slate-500">
          {monthName(current)} · {monthName(last)}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-5">
        {measures.map((measure) => {
          const now = measure.count(current)
          const before = measure.count(last)
          const diff = now - before
          const pct = before ? Math.round((diff / before) * 1000) / 10 : null
          return (
            <div key={measure.key} className="border border-slate-200 bg-slate-50 px-2 py-1.5">
              <p className="truncate text-[11px] font-semibold text-slate-600">{t(`cumulative.rows.${measure.key}`)}</p>
              <p className="flex items-baseline gap-1.5">
                <span className="text-lg font-bold tabular-nums leading-none">{now}</span>
                <span
                  className={`text-[11px] font-bold tabular-nums ${diff > 0 ? 'text-brand-800' : diff < 0 ? 'text-amber-800' : 'text-slate-500'}`}
                >
                  {diff > 0 ? '+' : ''}
                  {diff}
                  {pct !== null ? ` (${pct}%)` : ''}
                </span>
              </p>
              <p className="text-[10px] text-slate-500 tabular-nums">
                {monthName(last)} {before}
              </p>
            </div>
          )
        })}
      </div>
    </section>
  )
}

function Compare({
  id,
  year,
  rows,
}: {
  id: Extract<BreakupId, 'age' | 'education' | 'category'>
  year: string
  rows: { label: string; then: number; now: number }[]
}) {
  const max = Math.max(1, ...rows.map((row) => row.now))
  return (
    <article className="border border-ink bg-white">
      <BreakupHead id={id} year={year} compact />
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="border-b border-ink text-left text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
            <th className="px-3 py-1" />
            <th className="px-2 py-1 text-right">2025</th>
            <th className="w-16 px-2 py-1" />
            <th className="px-3 py-1 text-right">{year}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label} className="border-b border-ink/10">
              <td className="px-3 py-1.5">{row.label}</td>
              <td className="px-2 py-1.5 text-right tabular-nums text-slate-600">{row.then}%</td>
              <td className="px-2 py-1.5">
                <span className="block h-1.5 bg-slate-100">
                  <span className="block h-full bg-brand-700" style={{ width: `${Math.round((row.now / max) * 100)}%` }} />
                </span>
              </td>
              <td className="px-3 py-1.5 text-right font-semibold tabular-nums">{row.now}%</td>
            </tr>
          ))}
        </tbody>
      </table>
    </article>
  )
}

export function LegacyBaseline({ rows }: { rows: ChildCase[] }) {
  const { t, i18n } = useTranslation()
  const locale = i18n.language === 'hi' ? 'hi' : 'en'
  const pct = (count: number) => (rows.length ? Math.round((count / rows.length) * 100) : 0)
  const ageTotal = baseline.age.below10 + baseline.age.from10to14 + baseline.age.from15to18
  const p = baseline.progress
  const year = caseYear(rows.map((item) => item.rescueDate))
  const n = (value: number) => value.toLocaleString(locale === 'hi' ? 'hi-IN' : 'en-IN')
  const reliefNow = {
    cmrf: rows.filter((item) => item.relief.cmrf.eligible || item.relief.cmrf.transferred).length,
    package: rows.filter((item) => item.relief.packageProvided).length,
    dcrwa: rows.filter((item) => item.relief.dcrwaDeposited).length,
    cards: rows.filter((item) => item.cwc?.cardApproved).length,
    employer: rows.filter(compensationReceived).length,
  }

  return (
    <section className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-sm">
      <h2 className="font-bold">{t('legacy.title', { date: formatDate(baseline.asOn, locale) })}</h2>
      <p className="mb-3 text-sm text-slate-600">
        {t('legacy.lede', { from: formatDate(baseline.periodFrom, locale) })} {pickText(locale, baseline.source, baseline.sourceHi)}.
      </p>
      <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
        {(
          [
            ['registered', p.registered],
            ['byLeoLs', p.byLeoLs],
            ['byCwc', p.byCwc],
            ['cardsGenerated', p.cardsGenerated],
            ['usersTrained', p.usersTrained],
          ] as const
        ).map(([key, value]) => (
          <div key={key} className="rounded-2xl bg-slate-50 p-3">
            <p className="text-2xl font-bold tabular-nums text-brand-800">{n(value)}</p>
            <p className="text-sm leading-snug text-slate-700">{t(`legacy.progress.${key}`)}</p>
          </div>
        ))}
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <Compare
          id="age"
          year={year}
          rows={(['below10', 'from10to14', 'from15to18'] as const).map((band) => ({
            label: t(`reports.bands.${band}`),
            then: Math.round((baseline.age[band] / ageTotal) * 100),
            now: pct(rows.filter((item) => ageBand(item.age) === band).length),
          }))}
        />
        <Compare
          id="education"
          year={year}
          rows={EDUCATION_LEVELS.map((level) => ({
            label: t(`education.${level}`),
            then: baseline.educationPct[level],
            now: pct(rows.filter((item) => item.profile.education === level).length),
          }))}
        />
        <Compare
          id="category"
          year={year}
          rows={(['SC', 'ST', 'OBC', 'EBC', 'General'] as const).map((category) => ({
            label: t(`caste.${category}`),
            then: baseline.categoryPct[category],
            now: pct(rows.filter((item) => item.caste === category).length),
          }))}
        />
        <article className="border border-ink bg-white">
          <BreakupHead id="relief" year={year} compact />
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-ink text-left text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                <th className="px-3 py-1" />
                <th className="px-3 py-1 text-right">2025</th>
                <th className="px-3 py-1 text-right">{year}</th>
              </tr>
            </thead>
            <tbody>
              {(['cmrf', 'package', 'dcrwa', 'cards', 'employer'] as const).map((key) => (
                <tr key={key} className="border-b border-ink/10">
                  <td className="px-3 py-1.5">{t(`reports.reliefRows.${key}`)}</td>
                  <td className="px-3 py-1.5 text-right tabular-nums text-slate-600">{n(baseline.lrdRehab[key])}</td>
                  <td className="px-3 py-1.5 text-right font-semibold tabular-nums">{n(reliefNow[key])}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </article>
      </div>
      <p className="mt-3 text-xs text-slate-500">{t('legacy.users', { users: baseline.users.join(', ') })}</p>
    </section>
  )
}
