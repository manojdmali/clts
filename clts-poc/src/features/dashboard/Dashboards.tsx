import { useEffect, useMemo, useState, type ComponentType, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { actById, acts, districts } from '../../data/masters.ts'
import { dataScope } from '../../app/access.ts'
import { useStore } from '../../store/Store.tsx'
import { canViewCase, isStateRole, workQueue } from '../../store/workflow.ts'
import { formatMoney, graphNow, hoursSince, pickText } from '../../lib/format.ts'
import { schemeById } from '../../lib/schemes.ts'
import type { CaseStatus, ChildCase, CompensationStatus, DbtStatus, Locale, RehabEntry } from '../../store/types.ts'
import { COMPENSATION_ORDER, PROSECUTION_ORDER, STATUS_ORDER } from '../../store/types.ts'
import { CaseTable, StatusPill, childLabel, districtLabel } from '../../components/caseUi.tsx'
import { Button, Field, Notice, PageHeading, SelectInput, TextInput } from '../../components/ui.tsx'
import { PREVIEW_EVENT } from '../../components/SessionTimeout.tsx'
import { CumulativeStats, LegacyBaseline } from './LegacyPanels.tsx'
import { AlertTriangle, BadgeCheck, ClipboardList, FolderOpen, HeartHandshake, Users } from 'lucide-react'
import { DataTable } from '../../components/DataTable.tsx'
import { BiharMap, DistrictFocusCard, MapFullscreen, type MapMetric } from './BiharMap.tsx'

const pieColors = ['#64748b', '#0284c7', '#d97706', '#0891b2', '#7c3aed', '#ea580c', '#0a5a41', '#059669', '#334155']

const REHABILITATED: CaseStatus[] = ['rehab_in_progress', 'card_issued', 'monitoring', 'closed']

function PendingByLevel({ rows }: { rows: ChildCase[] }) {
  const { t } = useTranslation()
  const count = (statuses: CaseStatus[]) => rows.filter((item) => statuses.includes(item.status)).length
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <Kpi label={t('dash.pendingLeo')} value={String(count(['draft', 'registered']))} />
      <Kpi label={t('dash.pendingLs')} value={String(count(['forwarded_locked']))} />
      <Kpi label={t('dash.pendingCwc')} value={String(count(['ls_verified']))} />
      <Kpi label={t('dash.pendingDcpu')} value={String(count(['cwc_ordered', 'rehab_in_progress']))} />
    </div>
  )
}

function CompensationRecovery({ rows }: { rows: ChildCase[] }) {
  const { t } = useTranslation()
  const { locale } = useStore()
  const stages: CompensationStatus[] = ['notice_issued', 'recovered', 'paid']
  const total = (status: CompensationStatus) =>
    rows.filter((item) => item.compensationStatus === status).reduce((sum, item) => sum + item.compensation, 0)
  const due = rows.filter((item) => item.compensationStatus !== 'not_due').reduce((sum, item) => sum + item.compensation, 0)
  const settled = total('recovered') + total('paid')
  const rate = due > 0 ? Math.round((settled / due) * 100) : 0
  return (
    <section className="rounded-3xl border border-slate-200/80 bg-white shadow-sm p-4">
      <h2 className="text-xl font-bold">{t('compStatus.dashTitle')}</h2>
      <p className="mt-1">{t('compStatus.dashLede', { rate })}</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        {stages.map((status) => (
          <div key={status} className="rounded-xl bg-slate-50 p-3">
            <p className="text-slate-700">{t(`compStatus.${status}`)}</p>
            <p className="text-2xl font-bold">{formatMoney(total(status), locale)}</p>
            <p>{t('compStatus.cases', { count: rows.filter((item) => item.compensationStatus === status).length })}</p>
          </div>
        ))}
      </div>
    </section>
  )
}

function monthKey(iso: string) {
  return iso.slice(0, 7)
}

function monthLabel(key: string, locale: Locale) {
  const [year, month] = key.split('-').map(Number)
  return new Date(year || 1970, (month || 1) - 1, 1).toLocaleDateString(locale === 'hi' ? 'hi-IN' : 'en-IN', {
    month: 'short',
    year: 'numeric',
  })
}

function MonthlyTrend({ rows }: { rows: ChildCase[] }) {
  const { t } = useTranslation()
  const { locale } = useStore()
  const now = graphNow(rows.map((item) => item.rescueDate))
  const keys = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - 5 + index, 1)
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
  })
  const data = keys.map((key) => {
    const month = rows.filter((item) => monthKey(item.rescueDate) === key)
    return {
      name: monthLabel(key, locale),
      rescued: month.length,
      rehabilitated: month.filter((item) => REHABILITATED.includes(item.status)).length,
    }
  })
  return (
    <section className="h-80 rounded-3xl border border-slate-200/80 bg-white shadow-sm p-3">
      <h2 className="mb-2 font-bold">{t('dash.trendTitle', { year: now.getFullYear() })}</h2>
      <ResponsiveContainer width="100%" height="85%">
        <BarChart data={data} margin={{ left: 0, right: 8, bottom: 8 }}>
          <XAxis dataKey="name" interval={0} tick={{ fontSize: 10 }} angle={-30} textAnchor="end" height={48} />
          <YAxis allowDecimals={false} />
          <Tooltip />
          <Legend />
          <Bar dataKey="rescued" name={t('dash.trendRescued')} fill="#0284c7" />
          <Bar dataKey="rehabilitated" name={t('dash.trendRehab')} fill="#0a5a41" />
        </BarChart>
      </ResponsiveContainer>
    </section>
  )
}

export function ProsecutionTracker() {
  const { t } = useTranslation()
  const { user, cases, locale } = useStore()
  const rows = useMemo(() => cases.filter((item) => item.firNo || item.prosecutionStage !== 'not_started'), [cases])
  if (!user) return null
  const stages = PROSECUTION_ORDER.filter((item) => item !== 'not_started')
  const byAct = acts
    .map((act) => {
      const inAct = rows.filter((item) => item.acts.includes(act.id))
      return {
        act,
        total: inAct.length,
        chargesheet: inAct.filter((item) => ['chargesheet', 'trial', 'convicted', 'acquitted'].includes(item.prosecutionStage)).length,
        convicted: inAct.filter((item) => item.prosecutionStage === 'convicted').length,
      }
    })
    .filter((row) => row.total > 0)
  const open = workQueue(user, cases)
  return (
    <div className="grid gap-5">
      <PageHeading title={t('prosecution.trackerTitle')} lede={t('prosecution.trackerLede')} />
      <ol className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {stages.map((stage) => (
          <li key={stage} className="rounded-3xl border border-slate-200/80 bg-white shadow-sm p-4">
            <p className="text-slate-700">{t(`prosecution.${stage}`)}</p>
            <p className="text-3xl font-bold">{rows.filter((item) => item.prosecutionStage === stage).length}</p>
          </li>
        ))}
      </ol>
      <CompensationRecovery rows={rows} />
      <section className="rounded-3xl border border-slate-200/80 bg-white shadow-sm p-4">
        <h2 className="mb-3 text-xl font-bold">{t('prosecution.byAct')}</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[32rem] text-left">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-2 py-2">{t('case.acts')}</th>
                <th className="px-2 py-2">{t('prosecution.cases')}</th>
                <th className="px-2 py-2">{t('prosecution.chargesheetPlus')}</th>
                <th className="px-2 py-2">{t('prosecution.convicted')}</th>
              </tr>
            </thead>
            <tbody>
              {byAct.map((row) => (
                <tr key={row.act.id} className="border-t border-slate-100">
                  <td className="px-2 py-2">{pickText(locale, row.act.name, row.act.nameHi)}</td>
                  <td className="px-2 py-2">{row.total}</td>
                  <td className="px-2 py-2">{row.chargesheet}</td>
                  <td className="px-2 py-2">{row.convicted}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="rounded-3xl border border-slate-200/80 bg-white shadow-sm p-4">
        <h2 className="mb-3 text-xl font-bold">{t('prosecution.openTitle')}</h2>
        {open.length === 0 ? (
          <p>{t('queue.empty')}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[44rem] text-left">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-2 py-2">{t('table.child')}</th>
                  <th className="px-2 py-2">{t('table.district')}</th>
                  <th className="px-2 py-2">{t('table.fir')}</th>
                  <th className="px-2 py-2">{t('case.acts')}</th>
                  <th className="px-2 py-2">{t('prosecution.title')}</th>
                </tr>
              </thead>
              <tbody>
                {open.map((item) => (
                  <tr key={item.id} className="border-t border-slate-100">
                    <td className="px-2 py-2">
                      <Link className="font-semibold text-brand-800" to={`/app/cases/${item.id}`}>
                        {childLabel(item, locale)}
                      </Link>
                      <div className="font-mono text-slate-700">{item.childId}</div>
                    </td>
                    <td className="px-2 py-2">{districtLabel(item.districtId, locale)}</td>
                    <td className="px-2 py-2">{item.firNo || t('common.none')}</td>
                    <td className="px-2 py-2">
                      {item.acts.map((id) => pickText(locale, actById(id)?.name ?? id, actById(id)?.nameHi ?? '')).join(', ')}
                    </td>
                    <td className="px-2 py-2 font-semibold">{t(`prosecution.${item.prosecutionStage}`)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}

function LiveIndicators() {
  const { t } = useTranslation()
  const { cases, locale } = useStore()
  const count = (statuses: string[]) => cases.filter((item) => statuses.includes(item.status)).length
  const female = cases.filter((item) => item.gender === 'female').length
  const male = cases.filter((item) => item.gender === 'male').length
  const bands = [
    ['dash.ageUnder', cases.filter((item) => item.age < 10).length],
    ['dash.ageMid', cases.filter((item) => item.age >= 10 && item.age <= 14).length],
    ['dash.ageOlder', cases.filter((item) => item.age >= 15).length],
  ] as const
  return (
    <section className="grid gap-3">
      <h2 className="text-xl font-bold">{t('dash.liveTitle')}</h2>
      <p>{t('dash.liveLede')}</p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label={t('dash.liveRescued')} value={String(cases.length)} />
        <Kpi label={t('dash.liveRehab')} value={String(count(REHABILITATED))} />
        <Kpi label={t('dash.liveInquiry')} value={String(count(['forwarded_locked', 'ls_verified']))} />
        <Kpi label={t('dash.cards')} value={String(cases.filter((item) => item.cwc?.cardApproved).length)} />
        <Kpi label={t('dash.pendingLeo')} value={String(count(['draft', 'registered']))} />
        <Kpi label={t('dash.pendingLs')} value={String(count(['forwarded_locked']))} />
        <Kpi label={t('dash.pendingCwc')} value={String(count(['ls_verified']))} />
        <Kpi label={t('dash.pendingDcpu')} value={String(count(['cwc_ordered', 'rehab_in_progress']))} />
        <Kpi label={t('dash.fir')} value={String(cases.filter((item) => item.firNo).length)} />
        <Kpi label={t('dash.compensation')} value={formatMoney(cases.reduce((sum, item) => sum + item.compensation, 0), locale)} />
        <Kpi label={t('gender.female')} value={String(female)} />
        <Kpi label={t('gender.male')} value={String(male)} />
        <Kpi label={t('status.closed')} value={String(count(['closed']))} />
      </div>
      <ul className="grid gap-2 sm:grid-cols-3">
        {bands.map(([key, value]) => (
          <li key={key} className="rounded-3xl border border-slate-200/80 bg-white shadow-sm px-4 py-3 font-semibold">
            {t(key)} · {value}
          </li>
        ))}
      </ul>
      <div className="grid gap-4 lg:grid-cols-2">
        <MonthlyTrend rows={cases} />
        <CompensationRecovery rows={cases} />
      </div>
    </section>
  )
}

function Kpi({ label, value, tone = 'plain' }: { label: string; value: string; tone?: 'plain' | 'alert' }) {
  return (
    <div className={`relative overflow-hidden rounded-3xl border p-4 shadow-sm ${tone === 'alert' ? 'border-red-200 bg-red-50' : 'border-slate-200/80 bg-white'}`}>
      <span className={`absolute inset-y-0 left-0 w-1.5 ${tone === 'alert' ? 'bg-red-700' : 'bg-brand-700'}`} />
      <p className="text-sm text-slate-600">{label}</p>
      <p className="mt-1 text-3xl font-bold tracking-tight">{value}</p>
    </div>
  )
}

const STAT_TONES = {
  sky: { icon: 'bg-sky-50 text-sky-700', value: 'text-sky-900', bar: 'from-sky-500 to-sky-300' },
  amber: { icon: 'bg-amber-50 text-amber-700', value: 'text-amber-800', bar: 'from-amber-500 to-amber-300' },
  brand: { icon: 'bg-brand-50 text-brand-700', value: 'text-brand-800', bar: 'from-brand-600 to-emerald-400' },
  violet: { icon: 'bg-violet-50 text-violet-700', value: 'text-violet-900', bar: 'from-violet-500 to-violet-300' },
  teal: { icon: 'bg-teal-50 text-teal-700', value: 'text-teal-900', bar: 'from-teal-500 to-teal-300' },
  red: { icon: 'bg-red-100 text-red-700', value: 'text-red-800', bar: 'from-red-600 to-red-400' },
  slate: { icon: 'bg-slate-100 text-slate-600', value: 'text-ink', bar: 'from-slate-400 to-slate-300' },
} as const

function Stat({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'slate',
  pct,
  alert = false,
}: {
  label: string
  value: string
  hint?: string
  icon: ComponentType<{ className?: string }>
  tone?: keyof typeof STAT_TONES
  pct?: number
  alert?: boolean
}) {
  const c = STAT_TONES[tone]
  return (
    <div className={`group relative flex flex-col gap-2 overflow-hidden rounded-2xl border p-3.5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${alert ? 'border-red-200 bg-red-50/60' : 'border-slate-200/80 bg-white'}`}>
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 text-xs font-semibold leading-snug text-slate-600">{label}</p>
        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${c.icon}`}>
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
      </div>
      <p className={`text-2xl font-bold leading-none tracking-tight tabular-nums sm:text-[1.7rem] ${c.value}`}>{value}</p>
      {hint ? <p className="text-[11px] leading-snug text-slate-500">{hint}</p> : null}
      {pct !== undefined ? (
        <span className="mt-auto h-1.5 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
          <span className={`block h-full rounded-full bg-gradient-to-r ${c.bar}`} style={{ width: `${Math.max(3, Math.min(100, pct))}%` }} />
        </span>
      ) : null}
    </div>
  )
}

function ChartFrame({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex h-64 flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
      <h2 className="flex items-center gap-2 border-b border-slate-100 bg-gradient-to-r from-brand-50 to-white px-4 py-3 text-sm font-bold">
        <span className="h-4 w-1.5 rounded-full bg-brand-700" aria-hidden="true" />
        {title}
      </h2>
      <div className="min-h-0 flex-1 p-3">{children}</div>
    </section>
  )
}

function CommandBoard() {
  const { t } = useTranslation()
  const { user, cases, users, locale } = useStore()
  // District officers are locked to their own district; state roles can focus any district or the whole state.
  const ownDistrict = user && dataScope(user.role) === 'district' ? user.districtId ?? '' : ''
  const [focus, setFocus] = useState(ownDistrict || 'all')
  const [picked, setPicked] = useState('')
  const [metric, setMetric] = useState<MapMetric>('pending')
  const [fullMap, setFullMap] = useState(false)
  const numberLocale = locale === 'hi' ? 'hi-IN' : 'en-IN'

  useEffect(() => {
    setFocus(ownDistrict || 'all')
    setPicked('')
  }, [user?.id, ownDistrict])

  // Every live count below uses only the cases this officer is allowed to see.
  const visible = useMemo(() => (user ? cases.filter((item) => canViewCase(user, item)) : []), [cases, user])
  const rows = focus === 'all' ? visible : visible.filter((item) => item.districtId === focus)
  const mapSelected = ownDistrict ? picked || ownDistrict : focus === 'all' ? '' : focus
  const selectOnMap = (id: string) => (ownDistrict ? setPicked(id) : setFocus(id || 'all'))
  const samplePool = focus === 'all' ? districts : districts.filter((item) => item.id === focus)
  const delayedIds = useMemo(
    () =>
      new Set(
        visible
          .filter((item) => (item.status === 'registered' || item.status === 'forwarded_locked') && hoursSince(item.rescueDate) >= 24)
          .map((item) => item.id),
      ),
    [visible],
  )
  const oversight = user ? ['lc', 'scps', 'admin', 'dm'].includes(user.role) : false
  const queue = user
    ? oversight
      ? visible.filter(
          (item) => delayedIds.has(item.id) || ['draft', 'registered', 'forwarded_locked', 'ls_verified'].includes(item.status),
        )
      : workQueue(user, visible)
    : []
  const liveCounts = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const item of visible) counts[item.districtId] = (counts[item.districtId] ?? 0) + 1
    return counts
  }, [visible])
  const liveDistricts = new Set(rows.map((item) => item.districtId)).size
  const totalRescues = Math.max(1, districts.reduce((sum, district) => sum + district.sampleRescues, 0))
  const totalPending = Math.max(1, districts.reduce((sum, district) => sum + district.samplePendingCwc, 0))
  const sampleRescues = samplePool.reduce((sum, district) => sum + district.sampleRescues, 0)
  const samplePending = samplePool.reduce((sum, district) => sum + district.samplePendingCwc, 0)
  const sampleRehab = Math.round(samplePool.reduce((sum, district) => sum + district.sampleRehabRate, 0) / (samplePool.length || 1))
  const pie = STATUS_ORDER.map((status) => ({
    status,
    name: t(`status.${status}`),
    value: rows.filter((item) => item.status === status).length,
  })).filter((item) => item.value > 0)
  const focusDistrict = districts.find((item) => item.id === focus)
  const rescueBars = (focus === 'all'
    ? [...districts].sort((a, b) => b.sampleRescues - a.sampleRescues).slice(0, 8)
    : districts.filter((item) => item.division === focusDistrict?.division)
  )
    .slice(0, 6)
    .map((district) => ({
    id: district.id,
    name: pickText(locale, district.name, district.nameHi),
    rescues: district.sampleRescues,
  }))
  const genderPie = (['female', 'male', 'other'] as const)
    .map((gender) => ({ gender, name: t(`gender.${gender}`), value: rows.filter((item) => item.gender === gender).length }))
    .filter((item) => item.value > 0)
  const ageBars = [
    { name: t('dash.ageUnder'), cases: rows.filter((item) => item.age < 10).length },
    { name: t('dash.ageMid'), cases: rows.filter((item) => item.age >= 10 && item.age <= 14).length },
    { name: t('dash.ageOlder'), cases: rows.filter((item) => item.age >= 15).length },
  ]
  const casteBars = (['SC', 'ST', 'EBC', 'OBC', 'General'] as const)
    .map((caste) => ({ name: t(`caste.${caste}`), cases: rows.filter((item) => item.caste === caste).length }))
    .filter((item) => item.cases > 0)
  const levelBars = [
    { name: t('dash.shortLeo'), cases: rows.filter((item) => item.status === 'draft' || item.status === 'registered').length },
    { name: t('dash.shortLs'), cases: rows.filter((item) => item.status === 'forwarded_locked').length },
    { name: t('dash.shortCwc'), cases: rows.filter((item) => item.status === 'ls_verified').length },
    { name: t('dash.shortDcpu'), cases: rows.filter((item) => item.status === 'cwc_ordered' || item.status === 'rehab_in_progress').length },
  ]
  const compName: Record<string, string> = {
    notice_issued: t('dash.compNotice'),
    recovered: t('dash.compRecovered'),
    paid: t('dash.compPaid'),
  }
  const compBars = COMPENSATION_ORDER.filter((status) => status !== 'not_due').map((status) => ({
    name: compName[status],
    amount: rows.filter((item) => item.compensationStatus === status).reduce((sum, item) => sum + item.compensation, 0),
  }))
  const now = graphNow(rows.map((item) => item.rescueDate))
  const trend = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - 5 + index, 1)
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
    const month = rows.filter((item) => monthKey(item.rescueDate) === key)
    return {
      name: monthLabel(key, locale),
      rescued: month.length,
      rehabilitated: month.filter((item) => REHABILITATED.includes(item.status)).length,
    }
  })
  const waiting = queue.length
  const urgent = queue.some((item) => delayedIds.has(item.id))
  const shownQueue = (focus === 'all' ? queue : queue.filter((item) => item.districtId === focus)).slice(0, 4)
  const actionRows = shownQueue.length > 0 ? shownQueue : queue.slice(0, 4)
  const issued = rows.filter((item) => item.cwc?.cardApproved).length
  const genderColor: Record<string, string> = { female: '#be185d', male: '#0369a1', other: '#64748b' }

  if (!user) return null

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[.18em] text-amber-700">{focusDistrict ? pickText(locale, focusDistrict.name, focusDistrict.nameHi) : t('dash.allDistricts')}</p>
          <h1 className="text-xl font-bold text-ink sm:text-2xl">{t('dash.boardTitle')}</h1>
          <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
            <span className={`rounded-full px-2 py-0.5 font-semibold ${ownDistrict ? 'bg-slate-100 text-slate-700' : 'bg-sky-50 text-sky-800'}`}>
              {ownDistrict ? t('dash.scopeDistrict') : t('dash.scopeState')}
            </span>
            {t('dash.countNote')}
          </p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          {waiting > 0 ? (
            <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold text-white ${urgent ? 'bg-red-700' : 'bg-amber-600'}`}>
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              {t('dash.actionCount', { count: waiting })}
            </span>
          ) : null}
          {user.role === 'admin' ? (
            <>
              <span className="text-sm font-semibold">{t('admin.users')}: {users.length}</span>
              <Link className="text-sm font-semibold text-brand-800" to="/app/masters">{t('nav.masters')}</Link>
              <Link className="text-sm font-semibold text-brand-800" to="/app/audit">{t('nav.audit')}</Link>
              <Button variant="secondary" className="min-h-10 px-3" onClick={() => window.dispatchEvent(new Event(PREVIEW_EVENT))}>
                {t('session.preview')}
              </Button>
            </>
          ) : null}
          <label className="flex min-w-0 flex-1 items-center gap-2 text-sm font-semibold sm:flex-none">
            {t('dash.focusLabel')}
            <select
              className="min-h-10 min-w-0 flex-1 rounded-full border border-slate-300 bg-white px-3 font-normal disabled:bg-slate-50 sm:w-56 sm:flex-none"
              value={focus}
              disabled={Boolean(ownDistrict)}
              onChange={(event) => setFocus(event.target.value)}
            >
              {ownDistrict ? null : <option value="all">{t('dash.allDistricts')}</option>}
              {districts.filter((district) => !ownDistrict || district.id === ownDistrict).map((district) => (
                <option key={district.id} value={district.id}>
                  {pickText(locale, district.name, district.nameHi)}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Stat icon={Users} tone="sky" label={t('dash.rescues')} value={sampleRescues.toLocaleString(numberLocale)} hint={t('dash.hintSample', { count: samplePool.length })} pct={(sampleRescues / totalRescues) * 100} />
        <Stat icon={ClipboardList} tone="amber" label={t('dash.pending')} value={samplePending.toLocaleString(numberLocale)} hint={t('dash.hintPending')} pct={(samplePending / totalPending) * 100} />
        <Stat icon={HeartHandshake} tone="brand" label={t('dash.rehabRate')} value={`${sampleRehab}%`} hint={t('dash.hintRehab')} pct={sampleRehab} />
        <Stat icon={FolderOpen} tone="violet" label={t('dash.liveCases')} value={String(rows.length)} hint={t('dash.hintLive', { count: liveDistricts })} pct={(rows.length / Math.max(1, visible.length)) * 100} />
        <Stat icon={BadgeCheck} tone="teal" label={t('dash.cards')} value={String(issued)} hint={t('dash.hintCards', { count: rows.length })} pct={(issued / Math.max(1, rows.length)) * 100} />
        <Stat icon={AlertTriangle} tone={waiting > 0 ? 'red' : 'slate'} alert={waiting > 0} label={t('dash.yourWork')} value={String(waiting)} hint={waiting === 0 ? t('dash.hintWork') : urgent ? t('dash.pastDayHint') : t('dash.hintWorkOpen')} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <section className="relative isolate overflow-hidden rounded-3xl bg-[#0b1a33] p-4 text-white shadow-lg sm:p-5" aria-labelledby="mapTitle">
          <div className="pointer-events-none absolute inset-0 -z-10 opacity-60" aria-hidden="true" style={{ backgroundImage: 'linear-gradient(rgba(148,163,184,.08) 1px, transparent 1px), linear-gradient(90deg, rgba(148,163,184,.08) 1px, transparent 1px)', backgroundSize: '32px 32px' }} />
          <div className="pointer-events-none absolute -right-24 -top-24 -z-10 h-72 w-72 rounded-full bg-amber-500/15 blur-3xl" aria-hidden="true" />
          <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[.18em] text-amber-300">{t('dash.mapKicker')}</p>
              <h2 id="mapTitle" className="text-lg font-bold">{t('dash.mapLabel')}</h2>
            </div>
            <p className="max-w-sm text-xs text-slate-300">{t('dash.mapHint')}</p>
          </div>
          <BiharMap metric={metric} onMetric={setMetric} selected={mapSelected} onSelect={selectOnMap} liveCounts={liveCounts} onFullscreen={() => setFullMap(true)} />
          <MapFullscreen open={fullMap} onClose={() => setFullMap(false)} metric={metric} onMetric={setMetric} selected={mapSelected} onSelect={selectOnMap} liveCounts={liveCounts} />
        </section>

        <div className="grid content-start gap-4 md:grid-cols-2 xl:grid-cols-1">
          <DistrictFocusCard selected={mapSelected} metric={metric} liveCounts={liveCounts} onSelect={selectOnMap} />
          <section className={`overflow-hidden rounded-2xl border shadow-sm ${waiting > 0 ? 'border-red-200 bg-white' : 'border-slate-200/80 bg-white'}`}>
            <h2 className={`flex items-center justify-between gap-2 px-4 py-2.5 text-sm font-bold ${waiting > 0 ? 'bg-red-700 text-white' : 'bg-brand-50 text-ink'}`}>
              {t('dash.actionTitle')}
              {waiting > 0 ? <span className="rounded-full bg-white/20 px-2 py-0.5 text-xs">{waiting}</span> : null}
            </h2>
            <div className="grid gap-2 p-3">
              {urgent ? <p className="text-xs font-semibold text-red-800">{t('dash.pastDayHint')}</p> : null}
              {actionRows.length === 0 ? <p className="text-sm">{t('dash.actionClear')}</p> : null}
              {actionRows.map((item) => (
                <Link
                  key={item.id}
                  to={`/app/cases/${item.id}`}
                  className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 transition hover:shadow-sm ${delayedIds.has(item.id) ? 'border-red-300 bg-red-50' : 'border-slate-200 bg-slate-50 hover:bg-white'}`}
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">{childLabel(item, locale)}</span>
                    <span className="block font-mono text-[11px] text-slate-600">{item.childId}</span>
                    {delayedIds.has(item.id) ? <span className="mt-1 inline-flex rounded-full bg-red-700 px-2 py-0.5 text-[10px] font-bold text-white">{t('dash.pastDay')}</span> : null}
                  </span>
                  <StatusPill status={item.status} />
                </Link>
              ))}
            </div>
          </section>
        </div>
      </div>

      {isStateRole(user.role) ? (
        <div className="grid gap-3">
          <section className="rounded-xl border border-slate-200 bg-white px-3 py-2">
            <h2 className="mb-2 text-sm font-bold">{t('dash.pendencyTitle')}</h2>
            <PendingByLevel rows={rows} />
          </section>
          <section className="rounded-xl border border-slate-200 bg-white px-3 py-2">
            <h2 className="mb-2 text-sm font-bold">{t('dash.prosecutionTitle')}</h2>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
              {PROSECUTION_ORDER.filter((stage) => stage !== 'not_started').map((stage) => (
                <div key={stage} className="border border-slate-200 bg-slate-50 px-2 py-1.5">
                  <p className="text-[11px] font-semibold text-slate-600">{t(`prosecution.${stage}`)}</p>
                  <p className="text-lg font-bold tabular-nums leading-none">
                    {rows.filter((item) => item.prosecutionStage === stage).length}
                  </p>
                </div>
              ))}
            </div>
          </section>
          <CompensationRecovery rows={rows} />
        </div>
      ) : null}

      <CumulativeStats rows={oversight ? rows : visible.filter((item) => focus === 'all' || item.districtId === focus)} />

      <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-4">
        <ChartFrame title={t('dash.donutTitle')}>
          <div className="grid h-full grid-cols-[minmax(0,1fr)_7.5rem] items-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={pie} dataKey="value" nameKey="name" innerRadius={38} outerRadius={58} paddingAngle={2}>
                  {pie.map((entry) => (
                    <Cell key={entry.status} fill={pieColors[STATUS_ORDER.indexOf(entry.status)] ?? '#64748b'} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
            <ul className="grid max-h-full gap-0.5 overflow-auto text-[11px]">
              {pie.map((entry) => (
                <li key={entry.status} className="flex items-center gap-1">
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: pieColors[STATUS_ORDER.indexOf(entry.status)] ?? '#64748b' }} />
                  <span className="min-w-0 truncate">{entry.name} · {entry.value}</span>
                </li>
              ))}
            </ul>
          </div>
        </ChartFrame>
        <ChartFrame title={t('dash.topRescues')}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rescueBars} layout="vertical" margin={{ left: 4, right: 8 }}>
              <CartesianGrid strokeDasharray="3 3" horizontal={false} />
              <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
              <YAxis type="category" dataKey="name" width={84} interval={0} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar
                dataKey="rescues"
                name={t('dash.rescues')}
                radius={[0, 6, 6, 0]}
                cursor="pointer"
                onClick={(item) => {
                  const id = (item as { id?: string }).id
                  if (id) setFocus(id)
                }}
              >
                {rescueBars.map((entry) => (
                  <Cell key={entry.id} fill={entry.id === focus ? '#b45309' : '#0a5a41'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartFrame>
        <ChartFrame title={t('dash.graphTitle', { year: now.getFullYear() })}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={trend} margin={{ left: 0, right: 8, top: 8, bottom: 8 }}>
              <defs>
                <linearGradient id="rescueFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0284c7" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="#0284c7" stopOpacity={0.03} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" interval={0} tick={{ fontSize: 10 }} angle={-30} textAnchor="end" height={46} />
              <YAxis allowDecimals={false} width={28} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend />
              <Area type="monotone" dataKey="rescued" name={t('dash.trendRescued')} stroke="#0284c7" fill="url(#rescueFill)" strokeWidth={2} />
              <Area type="monotone" dataKey="rehabilitated" name={t('dash.trendRehab')} stroke="#0a5a41" fill="#0a5a4122" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </ChartFrame>
        <ChartFrame title={t('dash.genderMix')}>
          <div className="grid h-full grid-cols-[minmax(0,1fr)_6.5rem] items-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={genderPie} dataKey="value" nameKey="name" innerRadius={38} outerRadius={58} paddingAngle={2}>
                  {genderPie.map((entry) => (
                    <Cell key={entry.gender} fill={genderColor[entry.gender]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
            <ul className="grid gap-1 text-xs">
              {genderPie.map((entry) => (
                <li key={entry.gender} className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: genderColor[entry.gender] }} />
                  {entry.name} · {entry.value}
                </li>
              ))}
            </ul>
          </div>
        </ChartFrame>
        <ChartFrame title={t('dash.barStage')}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={ageBars} margin={{ left: 0, right: 8, top: 8 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 9 }} interval={0} tickFormatter={(value: string) => value.replace(/ years?( and above)?/i, (m) => (m.includes('above') ? '+' : ''))} />
              <YAxis allowDecimals={false} width={28} />
              <Tooltip />
              <Bar dataKey="cases" name={t('dash.liveCases')} fill="#7c3aed" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartFrame>
        <ChartFrame title={t('dash.casteMix')}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={casteBars} margin={{ left: 0, right: 8, top: 8 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis allowDecimals={false} width={28} />
              <Tooltip />
              <Bar dataKey="cases" name={t('dash.liveCases')} fill="#0e7490" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartFrame>
        <ChartFrame title={t('dash.levelMix')}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={levelBars} margin={{ left: 0, right: 8, top: 8 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 9 }} interval={0} />
              <YAxis allowDecimals={false} width={28} />
              <Tooltip />
              <Bar dataKey="cases" name={t('dash.liveCases')} fill="#d97706" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartFrame>
        <ChartFrame title={t('dash.compMix')}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={compBars} margin={{ left: 0, right: 8, top: 8 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis allowDecimals={false} width={44} tick={{ fontSize: 10 }} tickFormatter={(value: number) => new Intl.NumberFormat(locale === 'hi' ? 'hi-IN' : 'en-IN', { notation: 'compact', maximumFractionDigits: 1 }).format(value)} />
              <Tooltip formatter={(value) => formatMoney(Number(value), locale)} />
              <Bar dataKey="amount" name={t('dash.compensation')} fill="#0a5a41" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartFrame>
      </div>

      {['lc', 'scps', 'admin'].includes(user.role) ? <LegacyBaseline rows={rows} /> : null}
    </div>
  )
}

export function StateDashboard({ mode }: { mode: 'command' | 'outcomes' }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { cases, locale } = useStore()
  const [metric, setMetric] = useState<MapMetric>('pending')
  const [picked, setPicked] = useState('')
  const [fullMap, setFullMap] = useState(false)
  const liveCounts = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const item of cases) counts[item.districtId] = (counts[item.districtId] ?? 0) + 1
    return counts
  }, [cases])
  const rescues = districts.reduce((sum, district) => sum + district.sampleRescues, 0)
  const pending = districts.reduce((sum, district) => sum + district.samplePendingCwc, 0)
  const rehab = Math.round(districts.reduce((sum, district) => sum + district.sampleRehabRate, 0) / districts.length)
  const cards = cases.filter((item) => item.cwc?.cardApproved).length
  const watching = cases.filter((item) => item.status === 'monitoring').length
  const top = [...districts]
    .sort((a, b) => b.sampleRescues - a.sampleRescues)
    .slice(0, 8)
    .map((district) => ({ name: pickText(locale, district.name, district.nameHi), rescues: district.sampleRescues, rate: district.sampleRehabRate }))
  const pie = STATUS_ORDER.map((status) => ({
    status,
    name: t(`status.${status}`),
    value: cases.filter((item) => item.status === status).length,
  })).filter((item) => item.value > 0)

  return (
    <div className="grid gap-5">
      <PageHeading
        title={mode === 'command' ? t('dash.commandTitle') : t('dash.outcomesTitle')}
        lede={mode === 'command' ? t('dash.commandLede') : t('dash.outcomesLede')}
      />
      <LiveIndicators />
      <p className="font-semibold text-slate-700">{t('common.sample')}</p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label={t('dash.rescues')} value={rescues.toLocaleString('en-IN')} />
        <Kpi label={t('dash.pending')} value={String(pending)} />
        <Kpi label={t('dash.rehabRate')} value={`${rehab}%`} />
        <Kpi label={t('dash.liveCases')} value={String(cases.length)} />
      </div>
      {mode === 'outcomes' ? (
        <div className="grid gap-3 sm:grid-cols-3">
          <Kpi label={t('dash.cards')} value={String(cards)} />
          <Kpi label={t('dash.monitoring')} value={String(watching)} />
          <Kpi
            label={t('dash.enrolled')}
            value={String(cases.reduce((sum, item) => sum + item.rehab.filter((entry) => entry.enrolled).length, 0))}
          />
        </div>
      ) : (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]">
          <section className="overflow-hidden rounded-3xl bg-[#0b1a33] p-4 text-white shadow-lg sm:p-5">
            <h2 className="mb-3 text-lg font-bold">{t('dash.mapLabel')}</h2>
            <BiharMap metric={metric} onMetric={setMetric} selected={picked} onSelect={setPicked} liveCounts={liveCounts} onFullscreen={() => setFullMap(true)} />
            <MapFullscreen open={fullMap} onClose={() => setFullMap(false)} metric={metric} onMetric={setMetric} selected={picked} onSelect={setPicked} liveCounts={liveCounts} />
          </section>
          <DistrictFocusCard selected={picked} metric={metric} liveCounts={liveCounts} onSelect={setPicked} />
        </div>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="h-80 rounded-3xl border border-slate-200/80 bg-white shadow-sm p-3">
          <h2 className="mb-2 font-bold">{mode === 'command' ? t('dash.topDistricts') : t('dash.rehabRate')}</h2>
          <ResponsiveContainer width="100%" height="85%">
            <BarChart data={top} layout="vertical" margin={{ left: 24, right: 8 }}>
              <XAxis type="number" />
              <YAxis type="category" dataKey="name" width={120} />
              <Tooltip />
              <Bar dataKey={mode === 'command' ? 'rescues' : 'rate'} fill="#0a5a41" />
            </BarChart>
          </ResponsiveContainer>
        </section>
        <section className="h-80 rounded-3xl border border-slate-200/80 bg-white shadow-sm p-3">
          <h2 className="mb-2 font-bold">{t('dash.statusMix')}</h2>
          <ResponsiveContainer width="100%" height="85%">
            <PieChart>
              <Pie data={pie} dataKey="value" nameKey="name" outerRadius={90}>
                {pie.map((entry, index) => (
                  <Cell key={entry.status} fill={pieColors[STATUS_ORDER.indexOf(entry.status as CaseStatus)] ?? pieColors[index]} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </section>
      </div>
      <DataTable
        title={t('dash.ranking')}
        rows={districts}
        rowKey={(district) => district.id}
        searchPlaceholder={t('dash.filterDistricts')}
        initialSort={{ key: 'rescues', dir: 'desc' }}
        minWidth="40rem"
        filters={[
          {
            key: 'division',
            label: t('dash.division'),
            options: [...new Set(districts.map((district) => district.division))].sort().map((division) => {
              const sample = districts.find((district) => district.division === division)
              return { value: division, label: sample ? pickText(locale, sample.division, sample.divisionHi) : division }
            }),
            test: (district, value) => district.division === value,
          },
        ]}
        columns={[
          {
            key: 'name',
            header: t('case.district'),
            sort: (district) => pickText(locale, district.name, district.nameHi),
            search: (district) => `${district.name} ${district.nameHi}`,
            cell: (district) => (
              <button type="button" className="font-semibold text-brand-800 hover:underline" onClick={() => navigate(`/app/district/${district.id}`)}>
                {pickText(locale, district.name, district.nameHi)}
              </button>
            ),
          },
          { key: 'rescues', header: t('dash.rescues'), sort: (district) => district.sampleRescues, cell: (district) => <span className="tabular-nums">{district.sampleRescues}</span> },
          {
            key: 'rehab',
            header: t('dash.rehabRate'),
            sort: (district) => district.sampleRehabRate,
            cell: (district) => (
              <span className="flex items-center gap-2">
                <span className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-100"><span className="block h-full bg-brand-600" style={{ width: `${district.sampleRehabRate}%` }} /></span>
                <span className="tabular-nums">{district.sampleRehabRate}%</span>
              </span>
            ),
          },
          { key: 'pending', header: t('dash.pending'), sort: (district) => district.samplePendingCwc, cell: (district) => <span className="tabular-nums">{district.samplePendingCwc}</span> },
          { key: 'live', header: t('dash.pocCases'), sort: (district) => liveCounts[district.id] ?? 0, cell: (district) => <span className="tabular-nums">{liveCounts[district.id] ?? 0}</span> },
        ]}
      />
      {mode === 'outcomes' ? <CaseTable rows={cases.filter((item) => ['cwc_ordered', ...REHABILITATED].includes(item.status))} /> : null}
    </div>
  )
}

export function DistrictDashboard({ districtId, mode = 'dm' }: { districtId: string; mode?: 'dm' | 'dcpu' }) {
  const { t } = useTranslation()
  const { user, cases, locale } = useStore()
  const district = districts.find((item) => item.id === districtId)
  const rows = useMemo(() => cases.filter((item) => item.districtId === districtId), [cases, districtId])
  if (!district || !user) return <Notice>{t('common.notAllowed')}</Notice>
  const allowed = isStateRole(user.role) || user.districtId === districtId
  const delayed = rows.filter(
    (item) => (item.status === 'registered' || item.status === 'forwarded_locked') && hoursSince(item.rescueDate) >= 24,
  )
  return (
    <div className="grid gap-5">
      <PageHeading
        title={`${mode === 'dcpu' ? t('dash.convergenceTitle') : t('dash.districtTitle')} — ${districtLabel(districtId, locale)}`}
        lede={mode === 'dcpu' ? t('dash.convergenceLede') : t('dash.districtLede')}
      />
      <div className="grid gap-3 sm:grid-cols-3">
        <Kpi label={t('dash.rescues')} value={String(district.sampleRescues)} />
        <Kpi label={t('dash.pending')} value={String(district.samplePendingCwc)} />
        <Kpi label={t('dash.liveCases')} value={String(rows.length)} />
      </div>
      <p>{t('common.sample')}</p>
      {!allowed ? <Notice tone="warn">{t('common.notYourDistrict')}</Notice> : null}
      {allowed ? (
        <>
          <section className="grid gap-3">
            <h2 className="text-xl font-bold">{t('dash.pendingTitle')}</h2>
            <PendingByLevel rows={rows} />
          </section>
          <section className="grid gap-2">
            <h2 className="text-xl font-bold">{t('dash.prosecutionTitle')}</h2>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
              {PROSECUTION_ORDER.filter((stage) => stage !== 'not_started').map((stage) => (
                <div key={stage} className="border border-ink bg-white px-2 py-1.5">
                  <p className="text-[11px] font-semibold text-slate-600">{t(`prosecution.${stage}`)}</p>
                  <p className="text-lg font-bold tabular-nums leading-none">{rows.filter((item) => item.prosecutionStage === stage).length}</p>
                </div>
              ))}
            </div>
          </section>
          <CompensationRecovery rows={rows} />
          <section className="rounded-3xl border border-slate-200/80 bg-white shadow-sm p-4">
            <h2 className="mb-3 text-xl font-bold">{t('dash.delayed')}</h2>
            {delayed.length === 0 ? <p>{t('dash.noDelayed')}</p> : <CaseTable rows={delayed} />}
          </section>
          <CaseTable rows={rows} />
          {mode === 'dcpu' ? (
            <section className="rounded-3xl border border-slate-200/80 bg-white shadow-sm p-4">
              <h2 className="mb-3 text-xl font-bold">{t('dcpu.title')}</h2>
              <ul className="grid gap-3">
                {rows.map((item) => (
                  <li key={item.id}>
                    <p className="font-semibold">{childLabel(item, locale)}</p>
                    <p>{pickText(locale, item.reintegration, item.reintegrationHi) || t('common.none')}</p>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </>
      ) : null}
    </div>
  )
}

export function DistrictRoute() {
  const { districtId = '' } = useParams()
  return <DistrictDashboard districtId={districtId} />
}

function ConvergenceQueue() {
  const { t } = useTranslation()
  const { user, cases, locale, saveRehab } = useStore()
  const [drafts, setDrafts] = useState<Record<string, RehabEntry>>({})
  if (!user) return null
  const department = user.role === 'nodal_education' ? 'education' : user.role === 'nodal_health' ? 'health' : 'social_welfare'
  const rows = workQueue(user, cases)
  const entry = (child: ChildCase, schemeId: string) => drafts[`${child.id}:${schemeId}`] ?? child.rehab.find((item) => item.schemeId === schemeId)
  const patch = (child: ChildCase, schemeId: string, next: Partial<RehabEntry>) => {
    const current = entry(child, schemeId)
    if (!current) return
    setDrafts((all) => ({ ...all, [`${child.id}:${schemeId}`]: { ...current, ...next } }))
  }
  return (
    <div className="grid gap-3">
      <PageHeading title={t('converge.title')} lede={t('converge.lede')} />
      {rows.length === 0 ? <Notice>{t('converge.empty')}</Notice> : null}
      {rows.map((child) => {
        const mine = child.rehab.filter((item) => item.recommended && schemeById(item.schemeId)?.department === department)
        return (
          <section key={child.id} className="border border-ink bg-white">
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-ink bg-[#f4f6f8] px-3 py-2">
              <div>
                <Link className="font-bold text-brand-800" to={`/app/cases/${child.id}`}>{childLabel(child, locale)}</Link>
                <p className="font-mono text-xs text-slate-600">{child.childId}</p>
              </div>
              <StatusPill status={child.status} />
            </header>
            <div className="grid gap-3 p-3">
              {mine.map((item) => {
                const scheme = schemeById(item.schemeId)
                const row = entry(child, item.schemeId)
                if (!scheme || !row) return null
                return (
                  <div key={item.schemeId} className="grid gap-2 border border-slate-200 p-3">
                    <p className="font-semibold">{pickText(locale, scheme.name, scheme.nameHi)}</p>
                    <label className="flex items-center gap-2 text-sm font-semibold">
                      <input
                        type="checkbox"
                        className="h-4 w-4"
                        checked={row.enrolled}
                        onChange={(event) => patch(child, item.schemeId, { enrolled: event.target.checked })}
                      />
                      {t('rehab.enrolled')}
                    </label>
                    <Field label={t('converge.orderNo')}>
                      <TextInput value={row.sanctionNote} onChange={(event) => patch(child, item.schemeId, { sanctionNote: event.target.value })} />
                    </Field>
                    <Field label={t('rehab.dbt')}>
                      <SelectInput value={row.dbtStatus} onChange={(event) => patch(child, item.schemeId, { dbtStatus: event.target.value as DbtStatus })}>
                        {(['pending', 'processing', 'credited'] as DbtStatus[]).map((status) => (
                          <option key={status} value={status}>{t(`dbt.${status}`)}</option>
                        ))}
                      </SelectInput>
                    </Field>
                    <Button
                      onClick={() => {
                        const next = child.rehab.map((saved) => (saved.schemeId === item.schemeId ? row : saved))
                        if (saveRehab(child.id, next)) {
                          setDrafts((all) => {
                            const copy = { ...all }
                            delete copy[`${child.id}:${item.schemeId}`]
                            return copy
                          })
                        }
                      }}
                    >
                      {t('converge.save')}
                    </Button>
                  </div>
                )
              })}
            </div>
          </section>
        )
      })}
    </div>
  )
}

export function RoleHome() {
  const { user } = useStore()
  if (user && (user.role === 'nodal_education' || user.role === 'nodal_health' || user.role === 'nodal_social')) {
    return <ConvergenceQueue />
  }
  return <CommandBoard />
}

export type { ChildCase }
