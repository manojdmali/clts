// The tracking dashboard for the administrator and the Labour Commissioner: every child on record, on one screen.
// Every figure is counted from the children's records. No sample figures are used here, so the
// map, the charts and the totals always add up to the same number.

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Map as MapIcon, Maximize2, Minimize2, Table2, TriangleAlert, X } from 'lucide-react'
import { districts } from '../../data/masters.ts'
import { formatDate, formatMoney, formatNumber, graphNow, pickText, todayISO } from '../../lib/format.ts'
import { useStore } from '../../store/Store.tsx'
import { compensationReceived } from '../../store/records.ts'
import type { CaseStatus, ChildCase, Locale } from '../../store/types.ts'
import { PROSECUTION_ORDER } from '../../store/types.ts'
import { canViewCase, isLate } from '../../store/workflow.ts'
import { TrackingMap } from './TrackingMap.tsx'

/** The six steps of a case, in order. Every status belongs to exactly one. Colours are checked for colour blindness on the white panel; every one also carries a name and a number. */
const STAGES: { key: string; statuses: CaseStatus[]; color: string }[] = [
  { key: 'register', statuses: ['draft', 'registered'], color: '#257de0' },
  { key: 'verify', statuses: ['forwarded_locked'], color: '#f47230' },
  { key: 'committee', statuses: ['ls_verified'], color: '#00b894' },
  { key: 'rehab', statuses: ['cwc_ordered', 'rehab_in_progress'], color: '#f2a600' },
  { key: 'followup', statuses: ['card_issued', 'monitoring'], color: '#ee7fac' },
  { key: 'closed', statuses: ['closed'], color: '#008a17' },
]
const BEFORE_ORDER = STAGES.slice(0, 3).flatMap((stage) => stage.statuses)
const inStage = (key: string) => STAGES.find((stage) => stage.key === key)?.statuses ?? []

const GENDERS = [
  { key: 'male', color: '#257de0' },
  { key: 'female', color: '#f47230' },
  { key: 'other', color: '#00b894' },
  { key: 'unknown', color: '#8a97ab' },
] as const

const CASTES = [
  { key: 'SC', color: '#257de0' },
  { key: 'ST', color: '#f47230' },
  { key: 'EBC', color: '#00b894' },
  { key: 'OBC', color: '#f2a600' },
  { key: 'General', color: '#ee7fac' },
  { key: 'unknown', color: '#8a97ab' },
] as const

const PANEL = '#ffffff'
const AXIS = { fill: '#475569', fontSize: 11 }

export type BoardMetric = 'all' | 'before' | 'after' | 'late'
const METRICS: BoardMetric[] = ['all', 'before', 'after', 'late']

type Period = 'all' | 'm1' | 'm3' | 'm12'
const PERIOD_MONTHS: Record<Period, number> = { all: 0, m1: 1, m3: 3, m12: 12 }

interface Slice {
  key: string
  name: string
  value: number
  color: string
  late?: number
}

function monthKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

/** The last `count` months up to `end`, oldest first, as YYYY-MM. */
function lastMonths(end: Date, count: number) {
  return Array.from({ length: count }, (_, index) => monthKey(new Date(end.getFullYear(), end.getMonth() - (count - 1) + index, 1)))
}

function monthName(key: string, locale: Locale, style: 'short' | 'long') {
  return new Date(`${key}-01T00:00:00`).toLocaleDateString(locale === 'hi' ? 'hi-IN' : 'en-IN', style === 'short' ? { month: 'short' } : { month: 'long', year: 'numeric' })
}

function Panel({ title, note, className = '', children }: { title: string; note?: string; className?: string; children: ReactNode }) {
  return (
    <section className={`flex min-h-52 flex-col rounded-lg border border-slate-200 bg-white p-3 xl:min-h-0 ${className}`}>
      <h2 className="flex flex-wrap items-baseline justify-between gap-x-2 text-sm font-bold text-ink">
        {title}
        {note ? <span className="text-xs font-normal text-slate-600">{note}</span> : null}
      </h2>
      <div className="mt-2 min-h-0 flex-1">{children}</div>
    </section>
  )
}

function Tip({ active, payload, label, total }: { active?: boolean; payload?: readonly { name?: unknown; value?: unknown; color?: string; payload?: { color?: string; title?: string } }[]; label?: unknown; total?: number }) {
  if (!active || !payload?.length) return null
  const heading = payload[0].payload?.title ?? (label === undefined ? '' : String(label))
  return (
    <div className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-700 shadow-xl">
      {heading ? <p className="mb-1 font-bold text-ink">{heading}</p> : null}
      {payload.map((item) => (
        <p key={String(item.name)} className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 shrink-0" style={{ background: item.payload?.color ?? item.color }} />
          {String(item.name)}
          <b className="ml-auto pl-3 tabular-nums text-ink">
            {String(item.value)}
            {total ? ` (${Math.round((Number(item.value) / total) * 100)}%)` : ''}
          </b>
        </p>
      ))}
    </div>
  )
}

function Empty() {
  const { t } = useTranslation()
  return <p className="flex h-full items-center justify-center text-center text-sm text-slate-600">{t('board.empty')}</p>
}

/** A donut with the total in the middle, and a legend that carries every number. */
function Donut({ slices, unit }: { slices: Slice[]; unit: string }) {
  const { t } = useTranslation()
  const showLate = slices.some((item) => item.late !== undefined)
  const { locale } = useStore()
  const total = slices.reduce((sum, item) => sum + item.value, 0)
  if (!total) return <Empty />
  return (
    <div className={`grid h-full min-h-40 items-center gap-2 xl:min-h-0 ${showLate ? 'grid-cols-[minmax(0,1fr)_minmax(0,1.9fr)]' : 'grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]'}`}>
      <div className="relative h-full min-h-32 xl:min-h-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={slices.filter((item) => item.value > 0)} dataKey="value" nameKey="name" innerRadius="66%" outerRadius="96%" stroke={PANEL} strokeWidth={2} startAngle={90} endAngle={-270}>
              {slices.filter((item) => item.value > 0).map((item) => (
                <Cell key={item.key} fill={item.color} />
              ))}
            </Pie>
            <Tooltip content={<Tip total={total} />} wrapperStyle={{ zIndex: 20 }} allowEscapeViewBox={{ x: true, y: true }} />
          </PieChart>
        </ResponsiveContainer>
        <p className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center leading-none">
          <span className="text-2xl font-bold tabular-nums text-ink">{formatNumber(total, locale)}</span>
          {showLate ? <span className="sr-only">{unit}</span> : <span className="mt-1 text-[11px] text-slate-600">{unit}</span>}
        </p>
      </div>
      <ul className="grid gap-1 text-xs text-slate-700">
        {showLate ? (
          <li className="flex justify-end gap-1.5 text-[11px] text-slate-600" aria-hidden="true">
            <span>{t('board.metricAll')}</span>
            <span className="w-9 text-right text-red-700">{t('board.metric.late')}</span>
          </li>
        ) : null}
        {slices.map((item) => (
          <li key={item.key} className="flex items-start gap-1.5 leading-tight">
            <span className="mt-0.5 h-2.5 w-2.5 shrink-0" style={{ background: item.color }} aria-hidden="true" />
            <span className="min-w-0 flex-1">{item.name}</span>
            <b className="tabular-nums text-ink">{formatNumber(item.value, locale)}</b>
            {showLate ? (
              <span className="w-9 text-right tabular-nums text-red-700">
                <span aria-hidden="true">{formatNumber(item.late ?? 0, locale)}</span>
                <span className="sr-only">{t('board.lateCount', { count: item.late ?? 0 })}</span>
              </span>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Horizontal bars in one colour, each with its own number. */
function Bars({ rows, color }: { rows: { key: string; name: string; value: number }[]; color: string }) {
  const { locale } = useStore()
  const max = Math.max(1, ...rows.map((row) => row.value))
  if (rows.every((row) => row.value === 0)) return <Empty />
  return (
    <ul className="flex h-full flex-col justify-around gap-1 text-xs text-slate-700">
      {rows.map((row) => (
        <li key={row.key} className="grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_1.5rem] items-center gap-2">
          <span className="truncate" title={row.name}>{row.name}</span>
          <span className="h-2.5 bg-slate-100" aria-hidden="true">
            <span className="block h-full rounded-r-[4px]" style={{ width: `${(row.value / max) * 100}%`, background: color }} />
          </span>
          <b className="text-right tabular-nums text-ink">{formatNumber(row.value, locale)}</b>
        </li>
      ))}
    </ul>
  )
}

function Tile({ label, value, note, color, alert = false }: { label: string; value: string; note: string; color: string; alert?: boolean }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-2.5 py-2" style={{ borderTop: `3px solid ${color}` }}>
      <dt className="flex items-center gap-1.5 text-xs font-semibold leading-tight text-slate-700">
        {alert ? <TriangleAlert className="h-3.5 w-3.5 shrink-0 text-red-700" aria-hidden="true" /> : null}
        {label}
      </dt>
      <dd>
        <span className="block text-2xl font-bold leading-tight tabular-nums text-ink xl:text-xl 2xl:text-2xl">{value}</span>
        <span className="block text-xs leading-tight text-slate-600">{note}</span>
      </dd>
    </div>
  )
}

export function TrackingBoard() {
  const { t } = useTranslation()
  const { user, cases, settings, locale } = useStore()
  const [district, setDistrict] = useState('')
  const [period, setPeriod] = useState<Period>('all')
  const [metric, setMetric] = useState<BoardMetric>('all')
  const [view, setView] = useState<'map' | 'table'>('map')
  const [full, setFull] = useState(false)
  const boardRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const changed = () => setFull(document.fullscreenElement !== null && document.fullscreenElement === boardRef.current)
    document.addEventListener('fullscreenchange', changed)
    return () => document.removeEventListener('fullscreenchange', changed)
  }, [])

  const visible = useMemo(() => (user ? cases.filter((item) => canViewCase(user, item)) : []), [cases, user])
  const end = graphNow(visible.map((item) => item.rescueDate))
  const months = PERIOD_MONTHS[period]
  const from = months ? lastMonths(end, months)[0] : ''
  const to = monthKey(end)
  // The map always shows the whole state for the period; everything else follows the chosen district too.
  const inPeriod = visible.filter((item) => !from || (item.rescueDate.slice(0, 7) >= from && item.rescueDate.slice(0, 7) <= to))
  const rows = district ? inPeriod.filter((item) => item.districtId === district) : inPeriod

  const countIn = (list: ChildCase[], statuses: CaseStatus[]) => list.filter((item) => statuses.includes(item.status)).length
  const byDistrict = districts.map((item) => {
    const own = inPeriod.filter((childCase) => childCase.districtId === item.id)
    const before = countIn(own, BEFORE_ORDER)
    return {
      district: item,
      all: own.length,
      before,
      rehab: countIn(own, inStage('rehab')),
      followup: countIn(own, inStage('followup')),
      closed: countIn(own, inStage('closed')),
      after: own.length - before,
      late: own.filter((childCase) => isLate(childCase, settings)).length,
    }
  })
  const values = Object.fromEntries(byDistrict.map((item) => [item.district.id, item[metric]]))

  // The board fills the window at once, and asks the browser for true full screen as well. Some browsers refuse it.
  const toggleFull = () => {
    if (document.fullscreenElement) void document.exitFullscreen()
    setFull(!full)
    if (!full) boardRef.current?.requestFullscreen?.().catch(() => undefined)
  }

  if (!user) return null

  const total = rows.length
  const n = (value: number) => formatNumber(value, locale)
  const share = (value: number) => t('board.share', { pct: total ? Math.round((value / total) * 100) : 0 })
  const count = (statuses: CaseStatus[]) => rows.filter((item) => statuses.includes(item.status)).length
  const late = rows.filter((item) => isLate(item, settings)).length
  const withFir = rows.filter((item) => item.firNo).length
  const covered = byDistrict.filter((item) => item.all > 0).length
  // Children whose record has no known district cannot be drawn, so the map says how many there are.
  const offMap = inPeriod.length - byDistrict.reduce((sum, item) => sum + item.all, 0)

  const stageSlices: Slice[] = STAGES.map((stage) => {
    const own = rows.filter((item) => stage.statuses.includes(item.status))
    return { key: stage.key, name: t(`board.stage.${stage.key}`), value: own.length, color: stage.color, late: own.filter((item) => isLate(item, settings)).length }
  })
  const genderSlices: Slice[] = GENDERS.map((item) => ({ ...item, name: t(`gender.${item.key}`), value: rows.filter((row) => row.gender === item.key).length })).filter(
    (item) => item.value > 0 || item.key === 'male' || item.key === 'female',
  )
  const known = CASTES.filter((item) => item.key !== 'unknown').map((item) => item.key as string)
  const casteSlices: Slice[] = CASTES.map((item) => ({
    ...item,
    name: t(`caste.${item.key}`),
    value: rows.filter((row) => (item.key === 'unknown' ? !known.includes(row.caste) : row.caste === item.key)).length,
  })).filter((item) => item.value > 0 || item.key !== 'unknown')

  // One bar for each age between the youngest and the oldest child, so a gap shows as a gap.
  const aged = rows.filter((item) => item.age > 0)
  const ages = aged.map((item) => item.age)
  const ageRows = aged.length
    ? Array.from({ length: Math.max(...ages) - Math.min(...ages) + 1 }, (_, index) => {
        const age = Math.min(...ages) + index
        const own = aged.filter((item) => item.age === age)
        return { age, title: t('case.years', { age }), ...Object.fromEntries(GENDERS.map((item) => [item.key, own.filter((row) => row.gender === item.key).length])) }
      })
    : []
  const noAge = total - aged.length

  const trendKeys = lastMonths(end, 12)
  const trendPool = district ? visible.filter((item) => item.districtId === district) : visible
  const trend = trendKeys.map((key) => ({
    name: monthName(key, locale, 'short'),
    title: monthName(key, locale, 'long'),
    rescued: trendPool.filter((item) => item.rescueDate.slice(0, 7) === key).length,
  }))
  const trendTotal = trend.reduce((sum, item) => sum + item.rescued, 0)

  const works = new Map<string, { name: string; value: number }>()
  for (const item of rows) {
    const key = item.natureOfWork.trim().toLowerCase()
    const entry = works.get(key) ?? { name: pickText(locale, item.natureOfWork, item.natureOfWorkHi) || t('common.notRecorded'), value: 0 }
    works.set(key, { ...entry, value: entry.value + 1 })
  }
  const ranked = [...works].map(([key, item]) => ({ key: key || 'none', ...item })).sort((a, b) => b.value - a.value || a.name.localeCompare(b.name))
  const rest = ranked.slice(5).reduce((sum, item) => sum + item.value, 0)
  const workRows = [...ranked.slice(0, 5), ...(rest ? [{ key: 'rest', name: t('board.otherWork'), value: rest }] : [])]

  const legalRows = PROSECUTION_ORDER.map((stage) => ({ key: stage, name: t(`prosecution.${stage}`), value: rows.filter((item) => item.prosecutionStage === stage).length }))

  const due = rows.filter((item) => item.compensationStatus !== 'not_due')
  const sum = (list: ChildCase[]) => list.reduce((amount, item) => amount + item.compensation, 0)
  const dueAmount = sum(due)
  const received = due.filter(compensationReceived)
  const receivedAmount = sum(received)
  const receivedPct = dueAmount ? Math.round((receivedAmount / dueAmount) * 100) : 0

  const focus = districts.find((item) => item.id === district)
  const place = focus ? pickText(locale, focus.name, focus.nameHi) : t('board.allBihar')
  const chip = (on: boolean) =>
    `inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-xs font-bold ${on ? 'bg-brand-700 text-white' : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100'}`
  const select = 'h-9 rounded-lg border border-slate-300 bg-white px-2 text-sm text-ink'

  return (
    <div
      ref={boardRef}
      className={`tracking-board grid content-start gap-3 bg-[#eef1f5] p-3 text-slate-700 sm:p-4 xl:grid-rows-[auto_auto_minmax(0,2.3fr)_minmax(0,1fr)] ${
        full ? 'fixed inset-0 z-50 h-screen overflow-auto xl:min-h-[46rem]' : '-mx-3 -my-5 sm:-mx-4 lg:-mx-6 lg:-my-6 xl:h-[calc(100dvh-3.6rem)] xl:min-h-[48rem]'
      }`}
    >
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div>
          <h1 className="text-xl font-bold leading-tight text-ink">{t('nav.tracking')}</h1>
          <p className="text-xs text-slate-600">
            <b className="text-brand-800">{place}</b> · {t('board.asOn', { date: formatDate(todayISO(), locale) })}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select className={select} aria-label={t('case.district')} value={district} onChange={(event) => setDistrict(event.target.value)}>
            <option value="">{t('board.allBihar')}</option>
            {districts.map((item) => (
              <option key={item.id} value={item.id}>
                {pickText(locale, item.name, item.nameHi)}
              </option>
            ))}
          </select>
          <select className={select} aria-label={t('board.period')} value={period} onChange={(event) => setPeriod(event.target.value as Period)}>
            {(Object.keys(PERIOD_MONTHS) as Period[]).map((item) => (
              <option key={item} value={item}>
                {t(`board.periods.${item}`)}
              </option>
            ))}
          </select>
          {district || period !== 'all' ? (
            <button
              type="button"
              className={chip(false)}
              onClick={() => {
                setDistrict('')
                setPeriod('all')
              }}
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              {t('board.clear')}
            </button>
          ) : null}
          <button type="button" className={chip(false)} onClick={toggleFull}>
            {full ? <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" /> : <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />}
            {t(full ? 'dash.mapExitFull' : 'board.full')}
          </button>
        </div>
      </header>

      <dl className="grid grid-cols-2 gap-2 md:grid-cols-4 xl:grid-cols-8">
        <Tile label={t('board.total')} value={n(total)} note={district ? place : t('board.covered', { count: covered, total: districts.length })} color="#0a5a41" />
        <Tile label={t('board.before')} value={n(count(BEFORE_ORDER))} note={share(count(BEFORE_ORDER))} color="#8a97ab" />
        <Tile label={t('board.stage.rehab')} value={n(count(inStage('rehab')))} note={share(count(inStage('rehab')))} color="#8a97ab" />
        <Tile label={t('board.stage.followup')} value={n(count(inStage('followup')))} note={share(count(inStage('followup')))} color="#8a97ab" />
        <Tile label={t('board.stage.closed')} value={n(count(inStage('closed')))} note={share(count(inStage('closed')))} color="#8a97ab" />
        <Tile label={t('board.late')} value={n(late)} note={share(late)} color={late ? '#dc3c3d' : '#8a97ab'} alert={late > 0} />
        <Tile label={t('board.fir')} value={n(withFir)} note={share(withFir)} color="#8a97ab" />
        <Tile label={t('board.received')} value={formatMoney(receivedAmount, locale)} note={t('board.ofDue', { amount: formatMoney(dueAmount, locale) })} color="#8a97ab" />
      </dl>

      <div className="grid gap-3 md:grid-cols-2 xl:min-h-0 xl:grid-cols-[17.5rem_minmax(0,1fr)_17.5rem] 2xl:grid-cols-[21rem_minmax(0,1fr)_21rem]">
        <div className="grid gap-3 xl:min-h-0 xl:grid-rows-2">
          <Panel title={t('board.ageTitle')} note={noAge ? t('board.noAge', { count: noAge }) : undefined}>
            {ageRows.length ? (
              <div className="flex h-full min-h-44 flex-col xl:min-h-0">
                <ul className="flex flex-wrap gap-x-3 text-xs" aria-hidden="true">
                  {genderSlices.map((item) => (
                    <li key={item.key} className="flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5" style={{ background: item.color }} />
                      {item.name}
                    </li>
                  ))}
                </ul>
                <div className="min-h-0 flex-1">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={ageRows} margin={{ left: 0, right: 0, top: 8, bottom: 0 }}>
                      <CartesianGrid stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="age" tick={AXIS} interval={0} tickLine={false} axisLine={{ stroke: '#cbd5e1' }} height={20} />
                      <YAxis allowDecimals={false} width={22} tick={AXIS} tickLine={false} axisLine={false} />
                      <Tooltip content={<Tip />} cursor={{ fill: '#10243f0d' }} wrapperStyle={{ zIndex: 20 }} />
                      {genderSlices.map((item) => (
                        <Bar key={item.key} dataKey={item.key} name={item.name} stackId="age" fill={item.color} stroke={PANEL} strokeWidth={1} maxBarSize={24} />
                      ))}
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            ) : (
              <Empty />
            )}
          </Panel>
          <Panel title={t('case.gender')}>
            <Donut slices={genderSlices} unit={t('board.children')} />
          </Panel>
        </div>

        <section className="flex min-h-0 flex-col rounded-lg border border-slate-200 bg-white p-3 md:order-first md:col-span-2 xl:order-none xl:col-span-1" aria-labelledby="board-map">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="board-map" className="text-sm font-bold text-ink">{t('board.mapTitle')}</h2>
            <div className="flex gap-1.5">
              <button type="button" className={chip(view === 'map')} aria-pressed={view === 'map'} onClick={() => setView('map')}>
                <MapIcon className="h-3.5 w-3.5" aria-hidden="true" />
                {t('board.viewMap')}
              </button>
              <button type="button" className={chip(view === 'table')} aria-pressed={view === 'table'} onClick={() => setView('table')}>
                <Table2 className="h-3.5 w-3.5" aria-hidden="true" />
                {t('board.viewTable')}
              </button>
            </div>
          </div>
          {view === 'map' ? (
            <>
              <div role="group" aria-label={t('dash.mapShow')} className="mt-2 flex flex-wrap gap-1.5">
                {METRICS.map((item) => (
                  <button key={item} type="button" className={chip(metric === item)} aria-pressed={metric === item} onClick={() => setMetric(item)}>
                    {t(`board.metric.${item}`)}
                    <span className="tabular-nums">{n(byDistrict.reduce((amount, entry) => amount + entry[item], 0))}</span>
                  </button>
                ))}
              </div>
              <TrackingMap
                values={values}
                metricLabel={t(`board.metric.${metric}`)}
                selected={district}
                onSelect={setDistrict}
                details={(id) => {
                  const entry = byDistrict.find((item) => item.district.id === id)
                  return entry ? METRICS.map((item) => ({ key: item, label: t(`board.metric.${item}`), value: entry[item] })) : []
                }}
              />
              {offMap ? <p className="mt-1 text-xs text-red-700">{t('board.offMap', { count: offMap })}</p> : null}
            </>
          ) : (
            <div className="mt-2 max-h-[28rem] min-h-0 flex-1 overflow-auto xl:max-h-none" tabIndex={0} role="region" aria-label={t('board.mapTitle')}>
              <table className="w-full min-w-[30rem] text-left text-xs">
                <thead className="sticky top-0 bg-slate-100 text-slate-700">
                  <tr>
                    <th className="px-2 py-2">{t('case.district')}</th>
                    {(['all', 'before'] as const).map((key) => (
                      <th key={key} className="px-2 py-2 text-right">{t(`board.metric.${key}`)}</th>
                    ))}
                    {(['rehab', 'followup', 'closed'] as const).map((key) => (
                      <th key={key} className="px-2 py-2 text-right">{t(`board.stage.${key}`)}</th>
                    ))}
                    <th className="px-2 py-2 text-right">{t('board.metric.late')}</th>
                  </tr>
                </thead>
                <tbody>
                  {[...byDistrict]
                    .sort((a, b) => b.all - a.all || a.district.name.localeCompare(b.district.name))
                    .map((item) => (
                      <tr key={item.district.id} className={`border-t border-slate-200 ${district === item.district.id ? 'bg-brand-50' : ''}`}>
                        <th scope="row" className="px-2 py-1 font-semibold">
                          <button type="button" className="min-h-6 cursor-pointer text-left text-ink hover:underline" onClick={() => setDistrict(district === item.district.id ? '' : item.district.id)}>
                            {pickText(locale, item.district.name, item.district.nameHi)}
                          </button>
                        </th>
                        {(['all', 'before', 'rehab', 'followup', 'closed', 'late'] as const).map((key) => (
                          <td key={key} className="px-2 py-1 text-right tabular-nums">{n(item[key])}</td>
                        ))}
                      </tr>
                    ))}
                </tbody>
                <tfoot className="sticky bottom-0 bg-slate-100 font-bold text-ink">
                  <tr>
                    <th scope="row" className="px-2 py-2">{t('board.allBihar')}</th>
                    {(['all', 'before', 'rehab', 'followup', 'closed', 'late'] as const).map((key) => (
                      <td key={key} className="px-2 py-2 text-right tabular-nums">{n(byDistrict.reduce((amount, item) => amount + item[key], 0))}</td>
                    ))}
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </section>

        <div className="grid gap-3 xl:min-h-0 xl:grid-rows-2">
          <Panel title={t('board.stageTitle')}>
            <Donut slices={stageSlices} unit={t('board.children')} />
          </Panel>
          <Panel title={t('board.workTitle')}>
            <Bars rows={workRows} color="#257de0" />
          </Panel>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2 xl:min-h-0 xl:grid-cols-[1.35fr_1fr_1fr_1fr]">
        <Panel title={t('board.trendTitle')} note={t('board.trendNote', { count: trendTotal })}>
          <div className="h-full min-h-40 xl:min-h-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trend} margin={{ left: 0, right: 0, top: 4, bottom: 0 }}>
                <CartesianGrid stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="title" tickFormatter={(_, index: number) => trend[index]?.name ?? ''} tick={AXIS} interval={0} tickLine={false} axisLine={{ stroke: '#cbd5e1' }} height={20} />
                <YAxis allowDecimals={false} width={22} tick={AXIS} tickLine={false} axisLine={false} />
                <Tooltip content={<Tip />} cursor={{ fill: '#10243f0d' }} wrapperStyle={{ zIndex: 20 }} />
                <Bar dataKey="rescued" name={t('dash.trendRescued')} fill="#257de0" radius={[4, 4, 0, 0]} maxBarSize={24} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
        <Panel title={t('board.casteTitle')}>
          <Donut slices={casteSlices} unit={t('board.children')} />
        </Panel>
        <Panel title={t('board.legalTitle')}>
          <Bars rows={legalRows} color="#257de0" />
        </Panel>
        <Panel title={t('board.compTitle')} note={t('board.compNote', { count: due.length })}>
          <div className="flex h-full flex-col justify-around gap-2">
            <p className="text-sm">
              <b className="text-2xl tabular-nums text-ink">{receivedPct}%</b> {t('board.compReceived')}
            </p>
            <div className="h-3 bg-slate-100" role="img" aria-label={`${receivedPct}% ${t('board.compReceived')}`}>
              <div className="h-full rounded-r-[4px] bg-[#008a17]" style={{ width: `${receivedPct}%` }} />
            </div>
            <dl className="grid gap-1 text-xs">
              {[
                { key: 'received', list: received },
                { key: 'waiting', list: due.filter((item) => !compensationReceived(item)) },
              ].map(({ key, list }) => (
                <div key={key} className="flex justify-between gap-2">
                  <dt>{t(`board.comp.${key}`, { count: list.length })}</dt>
                  <dd className="font-bold tabular-nums text-ink">{formatMoney(sum(list), locale)}</dd>
                </div>
              ))}
            </dl>
          </div>
        </Panel>
      </div>
    </div>
  )
}
