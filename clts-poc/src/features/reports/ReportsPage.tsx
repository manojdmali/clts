import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { FileDown, FileSpreadsheet, Printer } from 'lucide-react'
import { actById, districts, userById } from '../../data/masters.ts'
import { downloadCsvReport, downloadXlsx, printReport, type Report } from '../../lib/export.ts'
import { formatDateTime, hoursSince, pickText, todayISO } from '../../lib/format.ts'
import { schemes } from '../../lib/schemes.ts'
import { useStore } from '../../store/Store.tsx'
import type { AuditEntry, CaseStatus, ChildCase, Locale } from '../../store/types.ts'
import { districtLabel } from '../../components/caseUi.tsx'
import registers from '../../data/registers.json'
import { EDUCATION_LEVELS, RELIEF, ageBand, finalOrderFor, isOutsideState } from '../../store/records.ts'
import { Pager, usePaged } from '../../components/listing.tsx'
import { Button, Notice, ScreenBar, SelectInput, Stat } from '../../components/ui.tsx'
import { BreakupHead, caseYear, isBreakup } from './BreakupHead.tsx'

export const REPORT_IDS = [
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
  'audit',
] as const
type ReportId = (typeof REPORT_IDS)[number]
type Period = 'all' | 'day' | 'week' | 'month'

const REHABILITATED: CaseStatus[] = ['rehab_in_progress', 'card_issued', 'monitoring', 'closed']

const waitingWith: Partial<Record<CaseStatus, string>> = {
  draft: 'roles.leo',
  registered: 'roles.leo',
  forwarded_locked: 'roles.ls',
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

function buildReport(id: ReportId, rows: ChildCase[], t: TFunction, locale: Locale, auditRows: AuditEntry[]): Report {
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
            t(waitingWith[item.status] ?? ''),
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
        header: [t('case.id'), t('case.name'), t('case.district'), t('case.employer'), t('reports.amount'), t('compStatus.title')],
        rows: rows
          .filter((item) => item.compensationStatus !== 'not_due')
          .map((item) => [item.childId, name(item), district(item), item.employerName, item.compensation, t(`compStatus.${item.compensationStatus}`)]),
      }
    case 'schemes':
      return {
        title,
        header: [t('reports.scheme'), t('reports.department'), t('reports.recommended'), t('reports.enrolled'), t('reports.credited')],
        rows: schemes.map((scheme) => {
          const entries = rows.flatMap((item) => item.rehab.filter((entry) => entry.schemeId === scheme.id && entry.recommended))
          return [
            pickText(locale, scheme.name, scheme.nameHi),
            t(`dept.${scheme.department}`),
            entries.length,
            entries.filter((entry) => entry.enrolled).length,
            entries.filter((entry) => entry.dbtStatus === 'credited').length,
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
      const categories = ['SC', 'ST', 'OBC', 'EBC', 'General']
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
            const earlier = rows.find((other) => other.childId === item.profile.previousChildId)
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
        header: [t('case.id'), t('case.name'), t('case.district'), t('case.rescueDate'), t('case.produced'), t('reports.hoursToCwc'), t('reports.daysToOrder')],
        rows: rows
          .filter((item) => item.producedOn)
          .map((item) => {
            const hours = Math.max(0, Math.round((new Date(item.producedOn).getTime() - new Date(item.rescueDate).getTime()) / 3600000))
            return [
              item.childId,
              name(item),
              district(item),
              item.rescueDate,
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
      const employer = count((item) => item.relief.employerFundBenefited)
      return {
        title,
        header: [t('reports.benefit'), t('reports.children'), t('reports.amount')],
        rows: [
          [t('reports.reliefRows.cmrf'), cmrf, cmrf * RELIEF.cmrf],
          [t('reports.reliefRows.package'), pkg.length, pkg.reduce((sum, item) => sum + item.relief.packageAmount, 0)],
          [t('reports.reliefRows.dcrwa'), dcrwa, dcrwa * RELIEF.dcrwa],
          [t('reports.reliefRows.cards'), cards, '—'],
          [t('reports.reliefRows.employer'), employer, employer * RELIEF.employerFund],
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
        header: [t('case.id'), t('case.name'), t('case.district'), t('cwc.orderOn'), t('finalOrder.title'), t('table.stage')],
        rows: rows
          .filter((item) => item.cwc && (item.cwc.placement === 'cci' || item.cwc.finalOrderType === 'institutional'))
          .map((item) => [item.childId, name(item), district(item), item.cwc?.orderDate ?? '', t('finalOrder.institutional'), t(`status.${item.status}`)]),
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
          item.caseIds.map((caseId) => rows.find((row) => row.id === caseId)?.childId ?? '').filter(Boolean).join(', ') || '—',
        ]),
      }
    case 'audit':
      return {
        title,
        header: [t('audit.when'), t('audit.who'), t('audit.role'), t('audit.action'), t('audit.what'), t('audit.channel')],
        rows: auditRows.map((item) => {
          const actor = userById(item.userId)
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

export function ReportsPage() {
  const { t } = useTranslation()
  const { user, cases, audit, locale, logExport } = useStore()
  const [selected, setSelected] = useState<ReportId>('district')
  const [period, setPeriod] = useState<Period>('all')
  const [districtId, setDistrictId] = useState('')
  const [blocked, setBlocked] = useState(false)

  const visible = useMemo(
    () =>
      user
        ? cases.filter((item) => inPeriod(item, period) && (!districtId || item.districtId === districtId))
        : [],
    [cases, districtId, period, user],
  )
  const auditRows = useMemo(() => {
    if (!user) return []
    const inDistrict = new Set(cases.filter((item) => item.districtId === districtId).map((item) => item.id))
    return audit.filter((item) => {
      if (period === 'day' && item.at.slice(0, 10) !== todayISO()) return false
      if (period === 'week' && hoursSince(item.at) >= 7 * 24) return false
      if (period === 'month' && hoursSince(item.at) >= 30 * 24) return false
      if (!districtId) return true
      return Boolean(item.entityId && inDistrict.has(item.entityId))
    })
  }, [audit, cases, districtId, period, user])
  const year = caseYear(visible.map((item) => item.rescueDate))
  const report: Report = useMemo(() => {
    if (!user) return { title: '', header: [], rows: [] }
    const built = buildReport(selected, visible, t, locale, auditRows)
    const stamp = `${t(`reports.period.${period}`)} · ${t('reports.generated', { when: formatDateTime(new Date().toISOString(), locale), name: pickText(locale, user.name, user.nameHi) })}`
    return {
      ...built,
      title: isBreakup(selected) ? `CLTS — ${built.title}` : built.title,
      subtitle: isBreakup(selected) ? `${t('app.name')} · ${t('reports.year', { year })} · ${stamp}` : stamp,
    }
  }, [auditRows, locale, period, selected, t, user, visible, year])
  const paged = usePaged(report.rows, 8)
  useEffect(() => {
    paged.setPage(1)
  }, [districtId, period, selected, paged.setPage])
  if (!user) return null

  const file = `clts-${selected}-${todayISO()}`
  const what = t(`reports.${selected}.title`)
  const rehabilitated = visible.filter((item) => REHABILITATED.includes(item.status)).length
  const closed = visible.filter((item) => item.status === 'closed').length
  const cards = visible.filter((item) => item.cwc?.cardApproved).length
  const auditOfficers = new Set(auditRows.map((item) => item.userId)).size
  const auditOnCase = auditRows.filter((item) => item.entityId.startsWith('case-')).length
  const auditExports = auditRows.filter((item) => item.action === 'export').length

  return (
    <div className="grid gap-3">
      <ScreenBar title={t('reports.title')} note={t('reports.lede')}>
        <SelectInput className="max-w-48" value={districtId} onChange={(event) => setDistrictId(event.target.value)}>
          <option value="">{t('search.allDistricts')}</option>
          {districts.map((item) => (
            <option key={item.id} value={item.id}>
              {pickText(locale, item.name, item.nameHi)}
            </option>
          ))}
        </SelectInput>
        <SelectInput className="max-w-40" value={period} onChange={(event) => setPeriod(event.target.value as Period)}>
          {(['all', 'day', 'week', 'month'] as Period[]).map((item) => (
            <option key={item} value={item}>
              {t(`reports.period.${item}`)}
            </option>
          ))}
        </SelectInput>
        <Button
          variant="secondary"
          onClick={() => {
            downloadXlsx(`${file}.xlsx`, report)
            logExport(`${what} (Excel)`)
          }}
        >
          <FileSpreadsheet aria-hidden size={18} />
          {t('reports.excel')}
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            const ok = printReport(report, t('reports.footer'))
            setBlocked(!ok)
            if (ok) logExport(`${what} (PDF)`)
          }}
        >
          <Printer aria-hidden size={18} />
          {t('reports.pdf')}
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            downloadCsvReport(`${file}.csv`, report)
            logExport(`${what} (CSV)`)
          }}
        >
          <FileDown aria-hidden size={18} />
          CSV
        </Button>
      </ScreenBar>
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {selected === 'audit' ? (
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
      <div className="grid gap-3 lg:grid-cols-[16rem_1fr]">
        <nav aria-label={t('reports.title')} className="grid content-start gap-1">
          {REPORT_IDS.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={selected === id}
              onClick={() => setSelected(id)}
              className={`cursor-pointer rounded-xl border px-3 py-2 text-left ${
                selected === id ? 'border-brand-700 bg-brand-50 font-semibold' : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <span className="block text-sm font-semibold">{t(`reports.${id}.title`)}</span>
            </button>
          ))}
        </nav>
        <section className="grid content-start gap-3">
          {isBreakup(selected) ? <BreakupHead id={selected} year={year} /> : <h2 className="text-base font-bold">{report.title}</h2>}
          {selected === 'audit' ? <p className="text-sm text-slate-600">{t('reports.audit.lede')}</p> : null}
          {blocked ? <Notice tone="warn">{t('reports.popup')}</Notice> : null}
          {report.rows.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-4">{t('reports.empty')}</p>
          ) : (
            <div className="overflow-x-auto rounded-3xl border border-slate-200/80 bg-white shadow-sm">
              <table className="w-full min-w-[40rem] text-left">
                <thead className="bg-ink text-white">
                  <tr>
                    {report.header.map((cell) => (
                      <th key={cell} className="px-3 py-3 font-semibold">
                        {cell}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {paged.slice.map((row, index) => (
                    <tr key={`${paged.page}-${index}`} className="border-t border-slate-100 hover:bg-brand-50/60">
                      {row.map((cell, c) => (
                        <td key={c} className="px-3 py-3">
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Pager page={paged.page} pages={paged.pages} from={paged.from} to={paged.to} total={paged.total} onPage={paged.setPage} />
        </section>
      </div>
    </div>
  )
}
