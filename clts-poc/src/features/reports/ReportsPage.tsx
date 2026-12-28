import { useCallback, useMemo, useState, type ComponentType, type ReactNode } from 'react'
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { AlarmClock, ArrowLeft, ArrowRight, CalendarClock, ClipboardList, Download, Eye, FileDown, FileSpreadsheet, FolderKanban, HeartHandshake, LayoutGrid, Printer, Scale, Search, ShieldCheck, SearchX, TriangleAlert, Users } from 'lucide-react'
import { canOpen, canSeeReport, dataScope } from '../../app/access.ts'
import { benefitsPending, canViewCase, lastCareNote, nextVisitOn, visitDue, livesIn } from '../../store/workflow.ts'
import { actById, departmentLabel, districts, institutionLabel } from '../../data/masters.ts'
import { downloadCsvReport, downloadXlsx, printReport, type Report } from '../../lib/export.ts'
import { formatDateTime, formatNumber, hoursSince, pickText, todayISO } from '../../lib/format.ts'
import { schemes } from '../../lib/schemes.ts'
import { useStore } from '../../store/Store.tsx'
import type { AuditEntry, CaseStatus, ChildCase, Locale, User, Settings } from '../../store/types.ts'
import { districtLabel } from '../../components/caseUi.tsx'
import registers from '../../data/registers.json'
import { childrenOf } from '../../store/childWork.ts'
import { compensationReceived, EDUCATION_LEVELS, RELIEF, ageBand, finalOrderFor, isOutsideState, sirFiled } from '../../store/records.ts'
import { DataTable, type Column } from '../../components/DataTable.tsx'
import { Notice, ScreenBar, SelectInput, Stat } from '../../components/ui.tsx'
import { DetailList, Modal } from '../../components/Modal.tsx'
import { BreakupHead, caseYear, isBreakup } from './BreakupHead.tsx'
import { TRACKING_IDS, applyPicks, buildTracking, isTracking, type RichReport, type Tone, type TrackingId } from './trackingReports.ts'

export const REPORT_IDS = [
  ...TRACKING_IDS,
  'district',
  'pending',
  'prosecution',
  'compensation',
  'schemes',
  'register',
  // From the MIS report list of the earlier Bihar CLTS (cpmis.org)
  'age',
  'category',
  'education',
  'interstate',
  'repeat',
  'delays',
  'cardTime',
  'cmrf',
  'relief',
  'wages',
  'cci',
  'middlemen',
  // Follow-up visits, and what the Labour Commissioner recommended
  'visits',
  'recommendations',
  'audit',
] as const
type ReportId = (typeof REPORT_IDS)[number]
type Period = 'all' | 'day' | 'week' | 'month'
type ReportRow = { index: number; cells: Array<string | number> }

const REHABILITATED: CaseStatus[] = ['rehab_in_progress', 'card_issued', 'monitoring', 'closed']

const waitingWith: Partial<Record<CaseStatus, string>> = {
  draft: 'roles.leo',
  registered: 'roles.leo',
  forwarded_locked: 'roles.cwc',
  ls_verified: 'roles.cwc',
  cwc_ordered: 'roles.dcpu',
  rehab_in_progress: 'roles.dcpu',
}

function inPeriod(item: ChildCase, period: Period) {
  if (period === 'all') return true
  const hours = hoursSince(item.rescueDate)
  if (period === 'day') return item.rescueDate === todayISO()
  if (period === 'week') return hours < 7 * 24
  return hours < 30 * 24
}

function days(from: string, to: string) {
  if (!from || !to) return ''
  return Math.max(0, Math.round((new Date(to).getTime() - new Date(from).getTime()) / 86400000))
}

function share(part: number, total: number) {
  return total ? `${Math.round((part / total) * 100)}%` : '0%'
}

function buildStandard(id: Exclude<ReportId, TrackingId>, rows: ChildCase[], t: TFunction, locale: Locale, auditRows: AuditEntry[], users: User[], settings: Settings): Report {
  const name = (item: ChildCase) => pickText(locale, item.name, item.nameHi)
  const district = (item: ChildCase) => districtLabel(item.districtId, locale)
  const title = t(`reports.${id}.title`)
  switch (id) {
    case 'district': {
      const used = districts.filter((d) => rows.some((item) => item.districtId === d.id))
      return {
        title,
        header: [t('case.district'), t('reports.rescued'), t('reports.rehabilitated'), t('status.closed'), t('dash.cards'), t('reports.rehabPct')],
        rows: used.map((d) => {
          const inD = rows.filter((item) => item.districtId === d.id)
          const rehab = inD.filter((item) => REHABILITATED.includes(item.status)).length
          return [
            pickText(locale, d.name, d.nameHi),
            inD.length,
            rehab,
            inD.filter((item) => item.status === 'closed').length,
            inD.filter((item) => item.cwc?.cardApproved).length,
            inD.length ? Math.round((rehab / inD.length) * 100) : 0,
          ]
        }),
      }
    }
    case 'pending':
      return {
        title,
        header: [t('case.id'), t('case.name'), t('case.district'), t('table.stage'), t('reports.waitingWith'), t('reports.daysOpen')],
        rows: rows
          .filter((item) => waitingWith[item.status])
          .map((item) => [
            item.childId,
            name(item),
            district(item),
            t(`status.${item.status}`),
            t(item.status === 'ls_verified' && !sirFiled(item.sir) ? 'roles.dcpu' : (waitingWith[item.status] ?? '')),
            Math.max(0, Math.floor(hoursSince(item.rescueDate) / 24)),
          ]),
      }
    case 'prosecution':
      return {
        title,
        header: [t('case.id'), t('case.name'), t('case.district'), t('case.fir'), t('case.acts'), t('prosecution.title')],
        rows: rows
          .filter((item) => item.firNo || item.prosecutionStage !== 'not_started')
          .map((item) => [
            item.childId,
            name(item),
            district(item),
            item.firNo,
            item.acts.map((a) => pickText(locale, actById(a)?.name ?? a, actById(a)?.nameHi ?? '')).join(', '),
            t(`prosecution.${item.prosecutionStage}`),
          ]),
      }
    case 'compensation':
      return {
        title,
        header: [t('case.id'), t('case.name'), t('case.district'), t('case.employer'), t('reports.amount'), t('compStatus.title'), t('compStatus.noticeNo'), t('compStatus.noticeDate')],
        rows: rows
          .filter((item) => item.compensationStatus !== 'not_due')
          .map((item) => [item.childId, name(item), district(item), item.employerName, item.compensation, t(`compStatus.${item.compensationStatus}`), item.compensationNotice.no || '—', item.compensationNotice.date || '—']),
      }
    case 'schemes':
      return {
        title,
        header: [t('reports.scheme'), t('reports.department'), t('reports.recommended'), t('reports.enrolled'), t('reports.credited'), t('reports.completed')],
        rows: schemes.map((scheme) => {
          const entries = rows.flatMap((item) => item.rehab.filter((entry) => entry.schemeId === scheme.id && entry.recommended))
          return [
            pickText(locale, scheme.name, scheme.nameHi),
            departmentLabel(scheme.department, locale),
            entries.length,
            entries.filter((entry) => entry.enrolled).length,
            entries.filter((entry) => entry.dbtStatus === 'credited').length,
            entries.filter((entry) => entry.completed).length,
          ]
        }),
      }
    case 'register':
      return {
        title,
        header: [t('case.id'), t('case.name'), t('case.age'), t('case.gender'), t('case.district'), t('case.rescueDate'), t('case.employer'), t('table.stage')],
        rows: rows.map((item) => [
          item.childId,
          name(item),
          item.age,
          t(`gender.${item.gender}`),
          district(item),
          item.rescueDate,
          item.employerName,
          t(`status.${item.status}`),
        ]),
      }
    case 'age': {
      const bands = ['below10', 'from10to14', 'from15to18'] as const
      return {
        title,
        header: [t('reports.ageBand'), t('reports.children'), t('reports.share'), t('gender.female'), t('gender.male')],
        rows: bands.map((band) => {
          const inBand = rows.filter((item) => ageBand(item.age) === band)
          return [
            t(`reports.bands.${band}`),
            inBand.length,
            share(inBand.length, rows.length),
            inBand.filter((item) => item.gender === 'female').length,
            inBand.filter((item) => item.gender === 'male').length,
          ]
        }),
      }
    }
    case 'category': {
      const categories = ['SC', 'ST', 'OBC', 'EBC', 'General', ...(rows.some((item) => item.caste === 'unknown') ? ['unknown'] : [])]
      return {
        title,
        header: [t('case.caste'), t('reports.children'), t('reports.share')],
        rows: categories.map((category) => {
          const count = rows.filter((item) => item.caste === category).length
          return [t(`caste.${category}`), count, share(count, rows.length)]
        }),
      }
    }
    case 'education':
      return {
        title,
        header: [t('profile.education'), t('reports.children'), t('reports.share')],
        rows: EDUCATION_LEVELS.map((level) => {
          const count = rows.filter((item) => item.profile.education === level).length
          return [t(`education.${level}`), count, share(count, rows.length)]
        }),
      }
    case 'interstate':
      return {
        title,
        header: [t('case.id'), t('case.name'), t('reports.rescuedIn'), t('profile.homeState'), t('profile.homeDistrict'), t('finalOrder.title')],
        rows: [...rows]
          .sort((a, b) => Number(isOutsideState(b)) - Number(isOutsideState(a)))
          .map((item) => [
            item.childId,
            name(item),
            district(item),
            isOutsideState(item) ? `${item.profile.homeState} (${t('profile.outsideShort')})` : item.profile.homeState,
            item.profile.homeDistrict,
            item.cwc ? t(`finalOrder.${item.cwc.finalOrderType ?? finalOrderFor(item.cwc.placement)}`) : '—',
          ]),
      }
    case 'repeat':
      return {
        title,
        header: [t('case.id'), t('case.name'), t('case.district'), t('case.rescueDate'), t('profile.previous'), t('reports.previousRescue'), t('profile.legacyId')],
        rows: rows
          .filter((item) => item.profile.previousChildId)
          .map((item) => {
            const earlier = rows.filter((other) => other.id !== item.id && other.childId === item.profile.previousChildId && other.rescueDate < item.rescueDate).sort((a, b) => b.rescueDate.localeCompare(a.rescueDate))[0]
            return [
              item.childId,
              name(item),
              district(item),
              item.rescueDate,
              item.profile.previousChildId,
              earlier?.rescueDate ?? '—',
              earlier?.profile.legacyId || '—',
            ]
          }),
      }
    case 'delays':
      return {
        title,
        header: [t('case.id'), t('case.name'), t('case.district'), t('case.rescueDate'), t('form.referredOn'), t('case.produced'), t('reports.hoursToCwc'), t('reports.daysToOrder')],
        rows: rows
          // A child not yet produced is a delay too, so registered cases are listed until the committee records the date.
          .filter((item) => item.producedOn || !['draft', 'closed'].includes(item.status))
          .map((item) => {
            if (!item.producedOn) {
              return [item.childId, name(item), district(item), item.rescueDate, item.referral.date || '—', t('reports.awaited'), t('reports.awaited'), t('reports.awaited')]
            }
            const hours = Math.max(0, Math.round((new Date(item.producedOn).getTime() - new Date(item.rescueDate).getTime()) / 3600000))
            return [
              item.childId,
              name(item),
              district(item),
              item.rescueDate,
              item.referral.date || '—',
              item.producedOn,
              hours > 24 ? `${hours} (${t('reports.late')})` : hours,
              item.cwc ? days(item.producedOn, item.cwc.orderDate) : t('reports.awaited'),
            ]
          }),
      }
    case 'cardTime':
      return {
        title,
        header: [t('case.id'), t('case.name'), t('case.district'), t('case.rescueDate'), t('reports.cardDate'), t('reports.days')],
        rows: rows
          .filter((item) => item.cwc?.cardApproved)
          .map((item) => [item.childId, name(item), district(item), item.rescueDate, item.cwc?.cardDate ?? '—', days(item.rescueDate, item.cwc?.cardDate ?? '')]),
      }
    case 'cmrf':
      return {
        title,
        header: [t('case.id'), t('case.name'), t('case.district'), t('relief.verified'), t('relief.demandRaised'), t('relief.demandReceived'), t('relief.transferDate'), t('relief.fd'), t('reports.amount')],
        rows: rows
          .filter((item) => item.relief.cmrf.eligible || item.relief.cmrf.demandRaised)
          .map((item) => {
            const c = item.relief.cmrf
            const yn = (value: boolean) => (value ? t('common.yes') : t('common.no'))
            return [item.childId, name(item), district(item), yn(c.physicallyVerified), yn(c.demandRaised), yn(c.demandReceived), c.transferDate || '—', c.fdNumber || '—', c.transferred ? RELIEF.cmrf : 0]
          }),
      }
    case 'relief': {
      const count = (test: (item: ChildCase) => boolean) => rows.filter(test).length
      const cmrf = count((item) => item.relief.cmrf.transferred)
      const pkg = rows.filter((item) => item.relief.packageProvided)
      const dcrwa = count((item) => item.relief.dcrwaDeposited)
      const cards = count((item) => Boolean(item.cwc?.cardApproved))
      const employer = rows.filter(compensationReceived)
      return {
        title,
        header: [t('reports.benefit'), t('reports.children'), t('reports.amount')],
        rows: [
          [t('reports.reliefRows.cmrf'), cmrf, cmrf * RELIEF.cmrf],
          [t('reports.reliefRows.package'), pkg.length, pkg.reduce((sum, item) => sum + item.relief.packageAmount, 0)],
          [t('reports.reliefRows.dcrwa'), dcrwa, dcrwa * RELIEF.dcrwa],
          [t('reports.reliefRows.cards'), cards, '—'],
          [t('reports.reliefRows.employer'), employer.length, employer.reduce((sum, item) => sum + item.compensation, 0)],
        ],
      }
    }
    case 'wages':
      return {
        title,
        header: [t('case.id'), t('case.name'), t('case.district'), t('case.employer'), t('relief.wagesClaimed'), t('relief.wagesCollected')],
        rows: rows
          .filter((item) => item.relief.wagesClaimed > 0)
          .map((item) => [item.childId, name(item), district(item), item.employerName, item.relief.wagesClaimed, item.relief.wagesCollected]),
      }
    case 'cci':
      return {
        title,
        header: [t('case.id'), t('case.name'), t('case.district'), t('cwc.institution'), t('cwc.orderOn'), t('reports.lastCare'), t('table.stage')],
        rows: rows
          .filter((item) => livesIn(item) || (item.cwc && (item.cwc.placement === 'cci' || item.cwc.finalOrderType === 'institutional')))
          .map((item) => [item.childId, name(item), district(item), institutionLabel(item.cwc?.institutionId || livesIn(item), locale) || '—', item.cwc?.orderDate || '—', lastCareNote(item) || '—', t(`status.${item.status}`)]),
      }
    case 'visits':
      return {
        title,
        header: [t('case.id'), t('case.name'), t('case.district'), t('reports.visitCount'), t('reports.lastVisit'), t('dcpu.living'), t('dcpu.next'), t('reports.visitState'), t('reports.benefitsOpen')],
        rows: rows
          .filter((item) => ['cwc_ordered', 'rehab_in_progress', 'card_issued', 'monitoring'].includes(item.status))
          .sort((a, b) => Number(visitDue(b, settings)) - Number(visitDue(a, settings)) || (nextVisitOn(a, settings) || '9999').localeCompare(nextVisitOn(b, settings) || '9999'))
          .map((item) => {
            const last = item.followUps[0]
            return [
              item.childId,
              name(item),
              district(item),
              item.followUps.length,
              last?.date || '—',
              last?.livingWith ? t(`livingWith.${last.livingWith}`) : '—',
              nextVisitOn(item, settings) || '—',
              t(visitDue(item, settings) ? 'reports.visitDue' : nextVisitOn(item, settings) ? 'reports.visitPlanned' : 'reports.visitNone'),
              t(benefitsPending(item) ? 'common.yes' : 'common.no'),
            ]
          }),
      }
    case 'recommendations':
      return {
        title,
        header: [t('case.id'), t('case.name'), t('case.district'), t('reports.sentOn'), t('recommend.to'), t('recommend.text'), t('reports.answeredOn'), t('recommend.answer')],
        rows: rows.flatMap((item) =>
          item.recommendations.map((entry) => [item.childId, name(item), district(item), entry.date, t(`recommend.office.${entry.to}`), entry.text, entry.answer?.date ?? t('recommend.waiting'), entry.answer?.text ?? '—']),
        ),
      }
    case 'middlemen':
      return {
        title,
        header: [t('registers.name'), t('case.district'), t('registers.route'), t('registers.statusLabel'), t('registers.linked')],
        rows: registers.middlemen.map((item) => [
          item.name,
          districtLabel(item.district, locale),
          pickText(locale, item.route, item.routeHi),
          t(`registers.status.${item.status}`),
          childrenOf('middlemen', item.id, rows).map((row) => row.childId).join(', ') || '—',
        ]),
      }
    case 'audit':
      return {
        title,
        header: [t('audit.when'), t('audit.who'), t('audit.role'), t('audit.action'), t('audit.what'), t('audit.channel')],
        rows: auditRows.map((item) => {
          const actor = users.find((person) => person.id === item.userId)
          return [
            formatDateTime(item.at, locale),
            actor ? pickText(locale, actor.name, actor.nameHi) : item.userName,
            t(`roles.${item.role}`),
            t(`audit.actionLabel.${item.action}`),
            t(item.summaryKey, item.summaryParams),
            item.channel === 'mobile' ? t('audit.channelMobile') : t('audit.channelWeb'),
          ]
        }),
      }
  }
}

const TONE_CLASS: Record<Tone, string> = { late: 'font-bold text-red-800', soon: 'font-semibold text-amber-900', good: 'text-brand-800' }
const STAT_CLASS: Record<Tone, string> = { late: 'text-red-800', soon: 'text-amber-800', good: 'text-brand-800' }

/** Report groups for the catalogue tabs. */
export const REPORT_GROUPS: Array<{ key: string; icon: ComponentType<{ className?: string }>; ids: ReportId[] }> = [
  { key: 'tracking', icon: ClipboardList, ids: [...TRACKING_IDS] },
  { key: 'cases', icon: FolderKanban, ids: ['district', 'pending', 'register', 'delays', 'repeat'] },
  { key: 'profile', icon: Users, ids: ['age', 'category', 'education', 'interstate'] },
  { key: 'rehab', icon: HeartHandshake, ids: ['schemes', 'cardTime', 'relief', 'cmrf', 'cci', 'visits', 'recommendations'] },
  { key: 'legal', icon: Scale, ids: ['prosecution', 'compensation', 'wages'] },
  { key: 'registers', icon: ShieldCheck, ids: ['middlemen', 'audit'] },
]
const ORDERED: ReportId[] = REPORT_GROUPS.flatMap((group) => group.ids)
const groupOf = (id: ReportId) => REPORT_GROUPS.find((group) => group.ids.includes(id)) ?? REPORT_GROUPS[0]

function isReportId(value: string): value is ReportId {
  return (REPORT_IDS as readonly string[]).includes(value)
}

/** Cases and activity-log lines this officer may report on: their district, or the state for state roles. */
function useReportScope(period: Period, districtId: string) {
  const { user, users, cases, audit, settings, locale } = useStore()
  const visible = useMemo(
    () => (user ? cases.filter((item) => canViewCase(user, item) && inPeriod(item, period) && (!districtId || item.districtId === districtId)) : []),
    [cases, districtId, period, user],
  )
  const auditRows = useMemo(() => {
    if (!user) return []
    const inDistrict = new Set(cases.filter((item) => item.districtId === districtId).map((item) => item.id))
    const everyone = canOpen(user.role, 'audit')
    return audit.filter((item) => {
      if (!everyone && item.userId !== user.id) return false
      if (period === 'day' && item.at.slice(0, 10) !== todayISO()) return false
      if (period === 'week' && hoursSince(item.at) >= 7 * 24) return false
      if (period === 'month' && hoursSince(item.at) >= 30 * 24) return false
      if (!districtId) return true
      return Boolean(item.entityId && inDistrict.has(item.entityId))
    })
  }, [audit, cases, districtId, period, user])
  const build = useCallback(
    (id: ReportId, t: TFunction): RichReport => {
      if (!user) return { title: '', header: [], rows: [] }
      return isTracking(id)
        ? buildTracking({ id, viewer: user, rows: visible, allCases: cases, districtId, users, settings, t, locale })
        : buildStandard(id, visible, t, locale, auditRows, users, settings)
    },
    [auditRows, cases, districtId, locale, settings, user, users, visible],
  )
  return { visible, auditRows, build }
}

/** An institution's children may come from any district, so its reports are not cut to one. */
function reportDistrict(user: User | null) {
  return user && user.role !== 'cci' && dataScope(user.role) === 'district' ? user.districtId ?? '' : ''
}

function ScopeFilters({ districtId, setDistrictId, period, setPeriod, withPeriod }: { withPeriod: boolean; districtId: string; setDistrictId: (id: string) => void; period: Period; setPeriod: (period: Period) => void }) {
  const { t } = useTranslation()
  const { user, locale } = useStore()
  if (!user) return null
  if (user.role === 'cci') districtId = user.districtId ?? ''
  const own = dataScope(user.role) === 'district'
  const options = own ? districts.filter((item) => item.id === user.districtId) : districts
  return (
    <>
      <SelectInput className="h-10 max-w-48 text-sm" value={districtId} disabled={own} onChange={(event) => setDistrictId(event.target.value)} aria-label={t('reports.districtFilter')}>
        {own ? null : <option value="">{t('search.allDistricts')}</option>}
        {options.map((item) => (
          <option key={item.id} value={item.id}>
            {pickText(locale, item.name, item.nameHi)}
          </option>
        ))}
      </SelectInput>
      {withPeriod ? <SelectInput className="h-10 max-w-40 text-sm" value={period} onChange={(event) => setPeriod(event.target.value as Period)} aria-label={t('reports.periodLabel')}>
        {(['all', 'day', 'week', 'month'] as Period[]).map((item) => (
          <option key={item} value={item}>
            {t(`reports.period.${item}`)}
          </option>
        ))}
      </SelectInput> : null}
    </>
  )
}

/** The four lists to open first each morning. */
const TODAY: Array<{ id: TrackingId; icon: ComponentType<{ className?: string }>; look: string }> = [
  { id: 'overdue', icon: AlarmClock, look: 'border-red-300 text-red-800' },
  { id: 'week', icon: CalendarClock, look: 'border-amber-300 text-amber-900' },
  { id: 'risk', icon: TriangleAlert, look: 'border-orange-300 text-orange-900' },
  { id: 'gaps', icon: SearchX, look: 'border-sky-300 text-sky-900' },
]

/** Catalogue of every report this role may open: search, group tabs and a quick-pick dropdown. */
export function ReportsHome() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { user, locale, logExport } = useStore()
  const [query, setQuery] = useState('')
  const [params, setParams] = useSearchParams()
  const group = params.get('group') ?? 'all'
  const setGroup = (next: string) => setParams(next === 'all' ? {} : { group: next })
  const [preview, setPreview] = useState<ReportId | null>(null)
  const { build } = useReportScope('all', reportDistrict(user))
  const allowed = useMemo(() => (user ? ORDERED.filter((id) => canSeeReport(user.role, id)) : []), [user])
  const built = useMemo(
    () => Object.fromEntries(allowed.map((id) => [id, build(id, t)])) as Record<ReportId, RichReport>,
    [allowed, build, t],
  )
  const counts = Object.fromEntries(allowed.map((id) => [id, built[id].rows.length])) as Record<ReportId, number>
  if (!user) return null
  const stamp = (id: ReportId): Report => ({
    ...built[id],
    subtitle: `${t('reports.period.all')} · ${t('reports.generated', { when: formatDateTime(new Date().toISOString(), locale), name: pickText(locale, user.name, user.nameHi) })}`,
  })
  // The figures match what opens: an officer's own office first.
  const today = TODAY.filter((item) => allowed.includes(item.id)).map((item) => {
    const report = applyPicks(built[item.id], built[item.id].preset ?? {})
    return { ...item, value: item.id === 'risk' ? new Set(report.rows.map((row) => row[0])).size : report.rows.length }
  })
  const pack = allowed.filter(isTracking)
  const q = query.trim().toLowerCase()
  const shown = allowed.filter((id) => {
    if (group !== 'all' && groupOf(id).key !== group) return false
    if (!q) return true
    return `${t(`reports.${id}.title`)} ${t(`reports.${id}.lede`)}`.toLowerCase().includes(q)
  })
  const groups = REPORT_GROUPS.filter((item) => item.ids.some((id) => allowed.includes(id)))

  return (
    <div className="grid gap-4">
      <ScreenBar title={t('reports.title')} note={t('reports.lede')}>
        <label className="min-w-0">
          <span className="sr-only">{t('reports.jumpTo')}</span>
          <SelectInput className="h-10 max-w-72 text-sm" value="" onChange={(event) => event.target.value && navigate(`/app/reports/${event.target.value}`)}>
            <option value="">{t('reports.jumpTo')}</option>
            {groups.map((item) => (
              <optgroup key={item.key} label={t(`reports.groups.${item.key}`)}>
                {item.ids.filter((id) => allowed.includes(id)).map((id) => (
                  <option key={id} value={id}>
                    {t(`reports.${id}.title`)}
                  </option>
                ))}
              </optgroup>
            ))}
          </SelectInput>
        </label>
        {pack.length > 0 ? (
          <button
            type="button"
            onClick={() => {
              downloadXlsx(`clts-tracking-${todayISO()}.xlsx`, pack.map(stamp))
              logExport(`${t('watch.pack')} (Excel)`)
            }}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-brand-700 px-3 text-sm font-semibold text-white hover:bg-brand-800"
          >
            <FileSpreadsheet className="h-4 w-4" aria-hidden /> {t('watch.packButton')}
          </button>
        ) : null}
      </ScreenBar>

      {today.length > 0 ? (
        <section aria-labelledby="track-today">
          <h2 id="track-today" className="mb-2 font-bold text-ink">{t('watch.today')}</h2>
          <ul className="grid grid-cols-2 gap-2 lg:grid-cols-4">
            {today.map(({ id, icon: Icon, value, look }) => (
              <li key={id}>
                <Link data-today={id} to={`/app/reports/${id}`} className={`flex h-full items-center gap-3 rounded-xl border bg-white p-3 hover:border-brand-700 ${value ? look : 'border-slate-200 text-slate-600'}`}>
                  <Icon className="h-6 w-6 shrink-0" aria-hidden />
                  <span className="min-w-0">
                    <span className="block text-2xl font-bold leading-tight tabular-nums">{value}</span>
                    <span className="block text-sm font-semibold text-ink">{t(`watch.tile.${id}`)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-3 shadow-sm lg:flex-row lg:items-center">
        <label className="relative min-w-0 lg:w-80">
          <span className="sr-only">{t('reports.searchReports')}</span>
          <Search aria-hidden size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t('reports.searchReports')}
            className="h-9 w-full rounded-lg border border-slate-300 pl-9 pr-3 text-sm"
          />
        </label>
        <div role="tablist" aria-label={t('reports.title')} className="flex flex-wrap gap-1.5">
          {[{ key: 'all', icon: LayoutGrid }, ...groups].map((item) => {
            const Icon = item.icon
            const n = item.key === 'all' ? allowed.length : allowed.filter((id) => groupOf(id).key === item.key).length
            return (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={group === item.key}
                onClick={() => setGroup(item.key)}
                className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold ${group === item.key ? 'bg-brand-700 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}
              >
                <Icon className="h-4 w-4" aria-hidden />
                {t(`reports.groups.${item.key}`)}
                <span className={`rounded-full px-1.5 text-[11px] ${group === item.key ? 'bg-white/20' : 'bg-white'}`}>{n}</span>
              </button>
            )
          })}
        </div>
      </div>

      <nav aria-label={t('reports.also')} className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-semibold text-slate-600">{t('reports.also')}</span>
        {[
          { to: '/app/reports/charts', label: t('reports.charts.title') },
          ...(canOpen(user.role, 'registers') ? ['middlemen', 'ngos', 'mukhias'].map((tab) => ({ to: `/app/registers?tab=${tab}`, label: t(`registers.tabs.${tab}`) })) : []),
          ...(canOpen(user.role, 'audit') ? [{ to: '/app/audit', label: t('nav.audit') }] : []),
        ].map((item) => (
          <Link key={item.to} to={item.to} className="inline-flex min-h-9 items-center rounded-lg border border-slate-300 bg-white px-3 font-semibold text-brand-800 hover:border-brand-600">
            {item.label}
          </Link>
        ))}
      </nav>

      {shown.length === 0 ? <Notice>{t('reports.noReportMatch')}</Notice> : null}
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {shown.map((id) => {
          const g = groupOf(id)
          const Icon = g.icon
          return (
            <li key={id} className="group flex h-full flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-brand-600 hover:shadow-md">
              <span className="flex items-start justify-between gap-2">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                  <Icon className="h-5 w-5" aria-hidden />
                </span>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">{t(`reports.groups.${g.key}`)}</span>
              </span>
              <Link to={`/app/reports/${id}`} className="block">
                <span className="block font-bold leading-snug text-ink group-hover:text-brand-800">{t(`reports.${id}.title`)}</span>
                <span className="mt-1 block text-sm text-slate-600">{t(`reports.${id}.lede`)}</span>
              </Link>
              <span className="text-xs font-semibold text-slate-500">{t('reports.rows', { count: counts[id] ?? 0 })} · {built[id].header.length} {t('reports.columns')}</span>
              <span className="mt-auto grid gap-2 border-t border-slate-100 pt-3">
                <span className="flex flex-wrap items-center gap-1.5">
                  <button type="button" onClick={() => setPreview(id)} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-300 px-2.5 text-xs font-semibold text-slate-700 hover:border-brand-600 hover:text-brand-800">
                    <Eye className="h-3.5 w-3.5" aria-hidden /> {t('reports.quickView')}
                  </button>
                  <DownloadIcons report={stamp(id)} id={id} />
                </span>
                <Link to={`/app/reports/${id}`} className="inline-flex h-8 items-center justify-center gap-1 rounded-lg bg-brand-700 px-2.5 text-xs font-bold text-white hover:bg-brand-800">
                  {t('reports.open')} <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                </Link>
              </span>
            </li>
          )
        })}
      </ul>

      <Modal
        open={Boolean(preview)}
        onClose={() => setPreview(null)}
        size="lg"
        icon={preview ? (() => { const PreviewIcon = groupOf(preview).icon; return <PreviewIcon className="h-5 w-5" aria-hidden /> })() : null}
        title={preview ? t(`reports.${preview}.title`) : ''}
        subtitle={preview ? `${t(`reports.groups.${groupOf(preview).key}`)} · ${t(`reports.${preview}.lede`)}` : ''}
        footer={
          preview ? (
            <>
              <button type="button" onClick={() => setPreview(null)} className="inline-flex h-9 items-center rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700">
                {t('common.close')}
              </button>
              <Link to={`/app/reports/${preview}`} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand-700 px-3 text-sm font-bold text-white hover:bg-brand-800">
                {t('reports.openFull')} <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </>
          ) : null
        }
      >
        {preview ? <ReportPreview report={stamp(preview)} id={preview} /> : null}
      </Modal>
    </div>
  )
}

const PREVIEW_ROWS = 8

/** Quick look at a report: size, the first rows, and the downloads. */
function ReportPreview({ report, id }: { report: Report; id: ReportId }) {
  const { t } = useTranslation()
  return (
    <div className="grid gap-4">
      <div className="grid grid-cols-3 gap-2">
        {[
          [t('reports.rowsLabel'), report.rows.length],
          [t('reports.columnsLabel'), report.header.length],
          [t('reports.periodLabel'), t('reports.period.all')],
        ].map(([label, value]) => (
          <div key={String(label)} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</p>
            <p className="text-lg font-bold text-ink">{value}</p>
          </div>
        ))}
      </div>
      <div className="overflow-hidden rounded-xl border border-slate-200">
        <div className="max-h-72 overflow-auto">
          <table className="w-full min-w-[36rem] text-left text-sm">
            <thead className="sticky top-0 bg-slate-50 text-[11px] uppercase tracking-wide text-slate-600">
              <tr>
                {report.header.map((head) => (
                  <th key={head} className="whitespace-nowrap px-3 py-2 font-bold">{head}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {report.rows.slice(0, PREVIEW_ROWS).map((row, index) => (
                <tr key={index} className="border-t border-slate-100">
                  {row.map((cell, c) => (
                    <td key={c} className="px-3 py-1.5">{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="border-t border-slate-100 bg-slate-50/70 px-3 py-1.5 text-xs text-slate-500">
          {report.rows.length === 0 ? t('reports.empty') : t('reports.previewNote', { shown: Math.min(PREVIEW_ROWS, report.rows.length), total: report.rows.length })}
        </p>
      </div>
      <DownloadPanel report={report} id={id} />
    </div>
  )
}

function useDownloads(report: Report, id: ReportId) {
  const { t } = useTranslation()
  const { logExport } = useStore()
  const what = t(`reports.${id}.title`)
  const file = `clts-${id}-${todayISO()}`
  return {
    excel: () => {
      downloadXlsx(`${file}.xlsx`, report)
      logExport(`${what} (Excel)`)
    },
    pdf: () => {
      const ok = printReport(report, t('reports.footer'))
      if (ok) logExport(`${what} (PDF)`)
      return ok
    },
    csv: () => {
      downloadCsvReport(`${file}.csv`, report)
      logExport(`${what} (CSV)`)
    },
    file,
    what,
  }
}

/** Three small download buttons for a catalogue card. */
function DownloadIcons({ report, id }: { report: Report; id: ReportId }) {
  const { t } = useTranslation()
  const run = useDownloads(report, id)
  const cls = 'inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:border-brand-600 hover:text-brand-800'
  return (
    <>
      <button type="button" className={cls} title={t('reports.excel')} aria-label={`${t('reports.excel')}: ${run.what}`} onClick={run.excel}>
        <FileSpreadsheet className="h-4 w-4" aria-hidden />
      </button>
      <button type="button" className={cls} title={t('reports.pdf')} aria-label={`${t('reports.pdf')}: ${run.what}`} onClick={run.pdf}>
        <Printer className="h-4 w-4" aria-hidden />
      </button>
      <button type="button" className={cls} title="CSV" aria-label={`CSV: ${run.what}`} onClick={run.csv}>
        <FileDown className="h-4 w-4" aria-hidden />
      </button>
    </>
  )
}

/** Download section: one tile per format, and this officer's recent downloads of the report. */
function DownloadPanel({ report, id }: { report: Report; id: ReportId }) {
  const { t } = useTranslation()
  const { user, audit, locale } = useStore()
  const run = useDownloads(report, id)
  const [blocked, setBlocked] = useState(false)
  const recent = audit.filter((entry) => entry.action === 'export' && entry.userId === user?.id && String(entry.summaryParams.what ?? '').startsWith(run.what)).slice(0, 4)
  const tiles = [
    { key: 'excel', icon: FileSpreadsheet, title: t('reports.excel'), body: t('reports.excelBody'), name: `${run.file}.xlsx`, go: () => run.excel() },
    { key: 'pdf', icon: Printer, title: t('reports.pdf'), body: t('reports.pdfBody'), name: t('reports.pdfName'), go: () => setBlocked(!run.pdf()) },
    { key: 'csv', icon: FileDown, title: 'CSV', body: t('reports.csvBody'), name: `${run.file}.csv`, go: () => run.csv() },
  ]
  return (
    <section aria-labelledby={`dl-${id}`} className="rounded-2xl border border-slate-200 bg-white p-3">
      <h3 id={`dl-${id}`} className="mb-2 flex items-center gap-2 text-sm font-bold text-ink">
        <Download className="h-4 w-4 text-brand-700" aria-hidden /> {t('reports.downloadTitle')}
      </h3>
      {blocked ? <Notice tone="warn">{t('reports.popup')}</Notice> : null}
      <div className="grid gap-2 sm:grid-cols-3">
        {tiles.map((tile) => (
          <button key={tile.key} type="button" onClick={tile.go} className="group flex items-start gap-3 rounded-xl border border-slate-200 p-3 text-left transition hover:border-brand-600 hover:bg-brand-50/40">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700 group-hover:bg-brand-700 group-hover:text-white">
              <tile.icon className="h-4 w-4" aria-hidden />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-bold text-ink">{tile.title}</span>
              <span className="block text-xs text-slate-600">{tile.body}</span>
              <span className="mt-1 block truncate font-mono text-[11px] text-slate-400">{tile.name}</span>
            </span>
          </button>
        ))}
      </div>
      <div className="mt-3 border-t border-slate-100 pt-2">
        <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">{t('reports.recentDownloads')}</p>
        {recent.length === 0 ? (
          <p className="mt-1 text-xs text-slate-500">{t('reports.noDownloads')}</p>
        ) : (
          <ul className="mt-1 grid gap-1">
            {recent.map((entry) => (
              <li key={entry.id} className="flex justify-between gap-2 text-xs">
                <span className="truncate text-slate-700">{String(entry.summaryParams.what)}</span>
                <span className="shrink-0 tabular-nums text-slate-500">{formatDateTime(entry.at, locale)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}

/** One report: filters, summary, exports and the full searchable table. */
export function ReportsPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { reportId = '' } = useParams()
  const { user, locale, logExport } = useStore()
  const [period, setPeriod] = useState<Period>('all')
  const [districtId, setDistrictId] = useState(() => (reportDistrict(user)))
  const [blocked, setBlocked] = useState(false)
  const [rowView, setRowView] = useState<number | null>(null)
  const selected: ReportId = isReportId(reportId) ? reportId : 'district'
  const scope = selected === 'institutions' ? 'all' : period
  const { visible, auditRows, build } = useReportScope(scope, districtId)
  /** Filters chosen above the table, for each report. */
  const [picked, setPicked] = useState<Record<string, Record<number, string>>>({})
  const year = caseYear(visible.map((item) => item.rescueDate))
  const whole = useMemo(() => build(selected, t), [build, selected, t])
  const pickers = (whole.pickOn ?? []).map((column) => {
    const first = whole.preset?.[column] ?? ''
    const options = [...new Set([...(first ? [first] : []), ...whole.rows.map((row) => String(row[column]))])].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    const chosen = picked[selected]?.[column] ?? first
    return { column, label: whole.header[column], options, value: options.includes(chosen) ? chosen : '' }
  })
  const picksKey = pickers.map((item) => `${item.column}=${item.value}`).join('|')
  const report: RichReport = useMemo(() => {
    if (!user) return whole
    const built = applyPicks(whole, Object.fromEntries(pickers.map((item) => [item.column, item.value])))
    const chosen = pickers.filter((item) => item.value).map((item) => `${item.label}: ${item.value} · `).join('')
    const stamp = `${chosen}${scope === 'all' && selected === 'institutions' ? '' : `${t(`reports.period.${period}`)} · `}${t('reports.generated', { when: formatDateTime(new Date().toISOString(), locale), name: pickText(locale, user.name, user.nameHi) })}`
    return {
      ...built,
      title: isBreakup(selected) ? `CLTS — ${built.title}` : built.title,
      subtitle: isBreakup(selected) ? `${t('app.name')} · ${t('reports.year', { year })} · ${stamp}` : stamp,
    }
    // picksKey stands for the pickers, which are made again on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locale, period, picksKey, selected, t, user, whole, year])
  if (!user) return null
  if (!isReportId(reportId)) return <Navigate to="/app/reports" replace />
  if (!canSeeReport(user.role, selected)) return <Notice tone="warn">{t('common.notAllowed')}</Notice>

  const allowed = ORDERED.filter((id) => canSeeReport(user.role, id))
  const index = allowed.indexOf(selected)
  const file = `clts-${selected}-${todayISO()}`
  const what = t(`reports.${selected}.title`)
  const g = groupOf(selected)
  const GroupIcon = g.icon
  const rehabilitated = visible.filter((item) => REHABILITATED.includes(item.status)).length
  const closed = visible.filter((item) => item.status === 'closed').length
  const cards = visible.filter((item) => item.cwc?.cardApproved).length
  const auditOfficers = new Set(auditRows.map((item) => item.userId)).size
  const auditOnCase = auditRows.filter((item) => item.entityId.startsWith('case-')).length
  const auditExports = auditRows.filter((item) => item.action === 'export').length
  const exportButton = 'inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50'

  return (
    <div className="grid gap-3">
      <nav aria-label={t('reports.breadcrumb')} className="flex flex-wrap items-center gap-1 text-sm text-slate-500">
        <Link to="/app/reports" className="inline-flex items-center gap-1 font-semibold text-brand-800 hover:underline">
          <ArrowLeft className="h-4 w-4" aria-hidden /> {t('reports.title')}
        </Link>
        <span aria-hidden>/</span>
        <span>{t(`reports.groups.${g.key}`)}</span>
      </nav>

      <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
              <GroupIcon className="h-5 w-5" aria-hidden />
            </span>
            <div className="min-w-0">
              <h1 className="text-xl font-bold leading-tight text-ink">{what}</h1>
              <p className="text-sm text-slate-600">{t(`reports.${selected}.lede`)}</p>
              <p className="mt-1 text-xs text-slate-500">{report.subtitle}</p>
            </div>
          </div>
          <label className="w-full sm:w-auto">
            <span className="sr-only">{t('reports.switchReport')}</span>
            <SelectInput className="h-10 w-full text-sm sm:w-72" value={selected} onChange={(event) => navigate(`/app/reports/${event.target.value}`)}>
              {REPORT_GROUPS.map((item) => {
                const ids = item.ids.filter((id) => allowed.includes(id))
                return ids.length ? (
                  <optgroup key={item.key} label={t(`reports.groups.${item.key}`)}>
                    {ids.map((id) => (
                      <option key={id} value={id}>
                        {t(`reports.${id}.title`)}
                      </option>
                    ))}
                  </optgroup>
                ) : null
              })}
            </SelectInput>
          </label>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
          <ScopeFilters districtId={districtId} setDistrictId={setDistrictId} period={period} setPeriod={setPeriod} withPeriod={selected !== 'institutions'} />
          {pickers.map((item) => (
            <SelectInput
              key={item.column}
              className={`h-10 max-w-56 text-sm ${item.value ? 'border-brand-700 font-semibold' : ''}`}
              value={item.value}
              onChange={(event) => setPicked((old) => ({ ...old, [selected]: { ...old[selected], [item.column]: event.target.value } }))}
              aria-label={item.label}
            >
              <option value="">{t('watch.all', { what: item.label })}</option>
              {item.options.map((option) => <option key={option} value={option}>{option}</option>)}
            </SelectInput>
          ))}
          <div className="flex flex-wrap gap-2 sm:ml-auto">
            <button
              type="button"
              className={exportButton}
              onClick={() => {
                downloadXlsx(`${file}.xlsx`, report)
                logExport(`${what} (Excel)`)
              }}
            >
              <FileSpreadsheet aria-hidden size={16} /> {t('reports.excel')}
            </button>
            <button
              type="button"
              className={exportButton}
              onClick={() => {
                const ok = printReport(report, t('reports.footer'))
                setBlocked(!ok)
                if (ok) logExport(`${what} (PDF)`)
              }}
            >
              <Printer aria-hidden size={16} /> {t('reports.pdf')}
            </button>
            <button
              type="button"
              className={exportButton}
              onClick={() => {
                downloadCsvReport(`${file}.csv`, report)
                logExport(`${what} (CSV)`)
              }}
            >
              <FileDown aria-hidden size={16} /> CSV
            </button>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {report.stats ? (
          report.stats(report.rows).map((item) => <Stat key={item.label} label={item.label} value={formatNumber(item.value, locale)} valueClass={item.value && item.tone ? STAT_CLASS[item.tone] : 'text-ink'} />)
        ) : selected === 'audit' ? (
          <>
            <Stat label={t('reports.actions')} value={String(auditRows.length)} valueClass="text-brand-800" />
            <Stat label={t('reports.officers')} value={String(auditOfficers)} />
            <Stat label={t('reports.caseActions')} value={String(auditOnCase)} />
            <Stat label={t('reports.exports')} value={String(auditExports)} valueClass="text-amber-700" />
          </>
        ) : (
          <>
            <Stat label={t('reports.rescued')} value={String(visible.length)} valueClass="text-brand-800" />
            <Stat label={t('reports.rehabilitated')} value={String(rehabilitated)} />
            <Stat label={t('status.closed')} value={String(closed)} />
            <Stat label={t('dash.cards')} value={String(cards)} valueClass="text-amber-700" />
          </>
        )}
      </div>

      {isBreakup(selected) ? <BreakupHead id={selected} year={year} /> : null}
      {blocked ? <Notice tone="warn">{t('reports.popup')}</Notice> : null}
      <DataTable
        key={`${selected}-${districtId}-${period}-${picksKey}`}
        title={t('reports.rows', { count: report.rows.length })}
        rows={report.rows.map((cells, rowIndex) => ({ index: rowIndex, cells }))}
        rowKey={(row) => String(row.index)}
        columns={report.header.map((head, c): Column<ReportRow> => ({
          key: `c${c}`,
          header: head,
          sort: (row: ReportRow) => {
            const cell = row.cells[c]
            const n = typeof cell === 'number' ? cell : Number(String(cell).replace(/[,%₹\s]/g, ''))
            return Number.isFinite(n) && String(cell).trim() !== '' ? n : String(cell ?? '')
          },
          search: (row: ReportRow) => String(row.cells[c] ?? ''),
          cell: (row: ReportRow) => {
            const cell = row.cells[c]
            const caseId = c === 0 ? report.caseIds?.[row.index] : undefined
            if (caseId) return <Link to={`/app/cases/${caseId}`} title={t('watch.openChild')} className="whitespace-nowrap font-semibold text-brand-800 underline underline-offset-2">{cell}</Link>
            const tone = report.tones?.[String(cell)]
            if (tone) return <span className={`${isTracking(selected) ? 'whitespace-nowrap' : ''} ${TONE_CLASS[tone]}`}>{cell}</span>
            return /^\d{4}-\d{2}-\d{2}$/.test(String(cell)) ? <span className="whitespace-nowrap">{cell}</span> : cell
          },
        })).concat([
          {
            key: 'view',
            header: '',
            cell: (row: ReportRow) => (
              <button type="button" onClick={() => setRowView(row.index)} className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2 text-xs font-semibold text-slate-700 hover:border-brand-600 hover:text-brand-800">
                <Eye className="h-3.5 w-3.5" aria-hidden /> {t('reports.view')}
              </button>
            ),
          },
        ])}
        empty={t(whole.preset && report.rows.length === 0 && whole.rows.length > 0 && pickers.some((item) => item.value && item.value === whole.preset?.[item.column]) ? 'watch.nothing' : 'reports.empty')}
        minWidth={selected === 'steps' ? '88rem' : isTracking(selected) ? '64rem' : '40rem'}
      />

      <DownloadPanel report={report} id={selected} />

      <Modal
        open={rowView !== null}
        onClose={() => setRowView(null)}
        icon={<GroupIcon className="h-5 w-5" aria-hidden />}
        title={rowView !== null ? String(report.rows[rowView]?.[0] ?? '') : ''}
        subtitle={`${what} · ${t('reports.rowOf', { n: (rowView ?? 0) + 1, total: report.rows.length })}`}
        footer={
          rowView !== null ? (
            <>
              <button type="button" disabled={rowView <= 0} onClick={() => setRowView(rowView - 1)} className="mr-auto inline-flex h-9 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40">
                <ArrowLeft className="h-4 w-4" aria-hidden /> {t('common.prev')}
              </button>
              <button type="button" disabled={rowView >= report.rows.length - 1} onClick={() => setRowView(rowView + 1)} className="inline-flex h-9 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40">
                {t('common.next')} <ArrowRight className="h-4 w-4" aria-hidden />
              </button>
              <button
                type="button"
                onClick={() => {
                  const one = { ...report, rows: [report.rows[rowView]] }
                  downloadCsvReport(`${file}-row-${rowView + 1}.csv`, one)
                  logExport(`${what} (CSV, 1 row)`)
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700"
              >
                <FileDown className="h-4 w-4" aria-hidden /> {t('reports.rowCsv')}
              </button>
              <button
                type="button"
                onClick={() => {
                  const ok = printReport({ ...report, rows: [report.rows[rowView]] }, t('reports.footer'))
                  setBlocked(!ok)
                  if (ok) logExport(`${what} (PDF, 1 row)`)
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand-700 px-3 text-sm font-bold text-white"
              >
                <Printer className="h-4 w-4" aria-hidden /> {t('reports.rowPdf')}
              </button>
            </>
          ) : null
        }
      >
        {rowView !== null && report.rows[rowView] ? <DetailList items={report.header.map((head, c): [string, ReactNode] => [head, report.rows[rowView][c]])} /> : null}
      </Modal>

      <div className="flex flex-wrap justify-between gap-2">
        {index > 0 ? (
          <Link to={`/app/reports/${allowed[index - 1]}`} className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-brand-800 hover:bg-brand-50">
            <ArrowLeft className="h-4 w-4" aria-hidden /> {t(`reports.${allowed[index - 1]}.title`)}
          </Link>
        ) : <span />}
        {index < allowed.length - 1 ? (
          <Link to={`/app/reports/${allowed[index + 1]}`} className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-brand-800 hover:bg-brand-50">
            {t(`reports.${allowed[index + 1]}.title`)} <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        ) : null}
      </div>
    </div>
  )
}
