import { Link } from 'react-router-dom'
import { Building2, Calendar, ChevronRight, Clock3, FileText, History, MapPin, UserRound } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { ReactNode } from 'react'
import type { TFunction } from 'i18next'
import { DataTable, type Column, type Filter } from './DataTable.tsx'
import { ResponsibleList, SlaCell } from './Sla.tsx'
import { SLA_GROUPS, responsibleFor, slaGroup, slaOf, slaRank } from '../store/sla.ts'
import { SLA_LOOK } from './slaLook.ts'
import type { CaseStatus, ChildCase, ProsecutionStage, RescueAgency } from '../store/types.ts'
import { PROSECUTION_ORDER, STATUS_ORDER } from '../store/types.ts'
import { casePhases, type PhaseState } from '../store/phases.ts'
import { isReRescue } from '../store/workflow.ts'
import { useStore } from '../store/Store.tsx'
import { departmentLabel, departments, districtById } from '../data/masters.ts'
import { formatDate, pickText } from '../lib/format.ts'
import { publicUrl } from '../lib/publicUrl.ts'

export const PHASE_COLOR: Record<PhaseState, string> = { done: 'bg-brand-700', now: 'bg-amber-400', later: 'bg-slate-200', none: 'border border-dashed border-slate-400' }

const statusClass: Record<CaseStatus, string> = {
  draft: 'bg-slate-200 text-slate-900',
  registered: 'bg-sky-100 text-sky-950',
  forwarded_locked: 'bg-amber-100 text-amber-950',
  ls_verified: 'bg-cyan-100 text-cyan-950',
  cwc_ordered: 'bg-violet-100 text-violet-950',
  rehab_in_progress: 'bg-orange-100 text-orange-950',
  card_issued: 'bg-brand-100 text-brand-800',
  monitoring: 'bg-emerald-100 text-emerald-950',
  closed: 'bg-slate-700 text-white',
}

export function StatusPill({ status }: { status: CaseStatus }) {
  const { t } = useTranslation()
  return (
    <span className={`inline-flex min-h-8 items-center rounded-full px-3 font-semibold ${statusClass[status]}`}>
      {t(`status.${status}`)}
    </span>
  )
}

export function childLabel(childCase: ChildCase, locale: 'en' | 'hi') {
  return pickText(locale, childCase.name, childCase.nameHi)
}

/** A sample face, only for the seeded records that never had a photograph. A child registered without one gets the empty frame. */
export function demoPortrait({ gender, profile }: ChildCase) {
  if (profile.photoReason !== 'older') return ''
  if (gender === 'female') return publicUrl('/demo-child-female.jpg')
  if (gender === 'male') return publicUrl('/demo-child-male.jpg')
  return ''
}

/** Official portrait on the case file. A stored photograph fills the frame. A demonstration passport photo stands in until one is affixed. */
export function ChildPortrait({
  childCase,
  locale,
  compact = false,
  photoOnly = false,
}: {
  childCase: ChildCase
  locale: 'en' | 'hi'
  compact?: boolean
  /** A small photograph for a page header that already shows the name and ID. */
  photoOnly?: boolean
}) {
  const { t } = useTranslation()
  const ownPhoto = Boolean(childCase.photoDataUrl)
  const demo = !ownPhoto ? demoPortrait(childCase) : ''
  const src = childCase.photoDataUrl || demo || publicUrl('/child-placeholder.svg')
  if (photoOnly) {
    return <img src={src} alt={ownPhoto ? t('files.photo') : ''} className="h-20 w-16 shrink-0 rounded-lg border border-slate-300 bg-[#e7f2ea] object-cover object-top" />
  }
  return (
    <figure className={compact ? 'mx-auto w-full max-w-44 border-2 border-brand-800 bg-white' : 'w-40 shrink-0 border-2 border-brand-800 bg-white'}>
      <div className="m-1 border border-brand-800 bg-[#e7f2ea]">
        <img
          src={src}
          alt={ownPhoto || demo ? childLabel(childCase, locale) : ''}
          className={`${compact ? 'h-32' : 'h-48'} w-full ${ownPhoto || demo ? 'object-cover object-top' : 'object-contain p-6'}`}
        />
      </div>
      <figcaption className="bg-brand-800 px-2 py-1 text-center text-[10px] font-bold tracking-wide text-white uppercase">
        {ownPhoto ? t('files.photo') : demo ? t('files.demoPhoto') : t('form.affix')}
      </figcaption>
      <p className="px-2 pt-1 text-center text-sm font-bold leading-tight">{childLabel(childCase, locale)}</p>
      <p className="px-2 text-center font-mono text-[11px] text-slate-600">{childCase.childId}</p>
      <p className="px-2 pb-2 text-center text-xs text-slate-600">
        {t('case.years', { age: childCase.age })} · {t(`gender.${childCase.gender}`)}
      </p>
    </figure>
  )
}

export function districtLabel(id: string, locale: 'en' | 'hi') {
  const district = districtById(id)
  if (!district) return id
  return pickText(locale, district.name, district.nameHi)
}

/** Who sent this case here, when, and what the sending committee wrote. */
export function TransferNote({ childCase, locale }: { childCase: ChildCase; locale: 'en' | 'hi' }) {
  const { t } = useTranslation()
  const { users } = useStore()
  if (!childCase.transfers?.length) return null
  return (
    <section className="grid gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
      {childCase.transfers.map((item, index) => {
        const by = users.find((person) => person.id === item.byUserId)
        return (
          <div key={`${item.date}-${index}`}>
            <p className="font-semibold">
              {t('cwc.transferLine', {
                from: districtLabel(item.fromDistrictId, locale),
                to: districtLabel(item.toDistrictId, locale),
                date: formatDate(item.date, locale),
              })}
            </p>
            <p>
              {by ? `${pickText(locale, by.name, by.nameHi)}: ` : ''}
              {pickText(locale, item.note, item.noteHi)}
            </p>
          </div>
        )
      })}
    </section>
  )
}

export function CaseTable({
  rows,
  emptyKey = 'case.empty',
  pageSize = 10,
  toolbar,
  title,
  initialQuery,
  initialFilters,
  byDelay = false,
}: {
  rows: ChildCase[]
  emptyKey?: string
  pageSize?: number
  toolbar?: ReactNode | ((shown: ChildCase[]) => ReactNode)
  title?: ReactNode
  initialQuery?: string
  initialFilters?: Record<string, string>
  /** The most delayed first, under a heading for each time-limit group. Otherwise one list, the latest change on top. */
  byDelay?: boolean
}) {
  const { t } = useTranslation()
  const { locale, settings, users } = useStore()
  const districtIds = [...new Set(rows.map((row) => row.districtId))]
  const columns: Array<Column<ChildCase>> = [
    {
      key: 'child',
      header: <span className="inline-flex items-center gap-1.5"><UserRound aria-hidden size={14} className="shrink-0" />{t('table.child')}</span>,
      sort: (row) => childLabel(row, locale),
      search: (row) => [row.childId, row.name, row.nameHi, row.firNo, row.employerName, row.aadhaarLast4, t(`gender.${row.gender}`)].join(' '),
      cell: (row) => (
        <div className="min-w-[11rem]">
          <Link className="font-semibold text-brand-800 underline-offset-2 hover:underline" to={`/app/cases/${row.id}`}>
            {childLabel(row, locale)}
          </Link>
          <div className="font-mono text-[11px] text-slate-600">{row.childId}</div>
          <ReRescueTag childCase={row} />
          <div className="text-xs text-slate-600">{t('case.years', { age: row.age })} · {t(`gender.${row.gender}`)}</div>
          {row.demoLead && row.status === 'registered' ? <div className="mt-0.5 text-xs font-semibold text-brand-800">{t('common.startHere')}</div> : null}
        </div>
      ),
    },
    {
      key: 'sla',
      header: <span className="inline-flex items-center gap-1.5"><Clock3 aria-hidden size={14} className="shrink-0" />{t('sla.title')}</span>,
      sort: (row) => slaRank(slaOf(row, settings)),
      search: () => '',
      cell: (row) => <SlaCell childCase={row} />,
    },
    {
      key: 'responsible',
      header: <span className="inline-flex items-center gap-1.5"><Building2 aria-hidden size={14} className="shrink-0" />{t('sla.responsible')}</span>,
      search: (row) => responsibleFor(row, users).flatMap((item) => [departmentLabel(item.department, locale), t(`roles.${item.role}`), ...item.officers.flatMap((officer) => [officer.name, officer.nameHi])]).join(' '),
      cell: (row) => <ResponsibleList childCase={row} />,
    },
    {
      key: 'district',
      header: <span className="inline-flex items-center gap-1.5"><MapPin aria-hidden size={14} className="shrink-0" />{t('table.district')}</span>,
      sort: (row) => districtLabel(row.districtId, locale),
      cell: (row) => districtLabel(row.districtId, locale),
    },
    {
      key: 'stage',
      header: t('table.stage'),
      sort: (row) => STATUS_ORDER.indexOf(row.status),
      search: (row) => t(`status.${row.status}`),
      cell: (row) => <StatusPill status={row.status} />,
    },
    {
      key: 'rescue',
      header: <span className="inline-flex items-center gap-1.5"><Calendar aria-hidden size={14} className="shrink-0" />{t('table.rescue')}</span>,
      sort: (row) => row.rescueDate,
      cell: (row) => <span className="whitespace-nowrap">{formatDate(row.rescueDate, locale)}</span>,
    },
    {
      key: 'updated',
      header: <span className="inline-flex items-center gap-1.5"><History aria-hidden size={14} className="shrink-0" />{t('table.updated')}</span>,
      sort: (row) => Date.parse(row.updatedAt) || 0,
      search: () => '',
      cell: (row) => <span className="whitespace-nowrap">{formatDate(row.updatedAt.slice(0, 10), locale)}</span>,
    },
    {
      key: 'fir',
      header: <span className="inline-flex items-center gap-1.5"><FileText aria-hidden size={14} className="shrink-0" />{t('table.fir')}</span>,
      sort: (row) => row.firNo,
      hideBelow: 'lg',
      cell: (row) => row.firNo || <span className="text-slate-400">{t('common.none')}</span>,
    },
  ]
  const filters: Array<Filter<ChildCase>> = [
    {
      key: 'district',
      label: t('table.district'),
      options: districtIds.map((id) => ({ value: id, label: districtLabel(id, locale) })).sort((a, b) => a.label.localeCompare(b.label)),
      test: (row, value) => row.districtId === value,
    },
    {
      key: 'stage',
      label: t('table.stage'),
      options: STATUS_ORDER.filter((status) => rows.some((row) => row.status === status)).map((status) => ({ value: status, label: t(`status.${status}`) })),
      test: (row, value) => row.status === value,
    },
    {
      key: 'department',
      label: t('sla.department'),
      options: departments.map((item) => ({ value: item.id, label: departmentLabel(item.id, locale) })),
      test: (row, value) => responsibleFor(row, users).some((item) => item.department === value),
    },
    {
      key: 'gender',
      label: t('table.dtGender'),
      options: (['female', 'male', 'other'] as const).filter((gender) => rows.some((row) => row.gender === gender)).map((gender) => ({ value: gender, label: t(`gender.${gender}`) })),
      test: (row, value) => row.gender === value,
    },
  ]
  return (
    <DataTable
      rows={rows}
      columns={columns}
      rowKey={(row) => row.id}
      filters={filters.filter((filter) => filter.options.length > 1)}
      pageSize={pageSize}
      pageSizes={[...new Set([pageSize, 10, 25, 50])].sort((a, b) => a - b)}
      initialSort={byDelay ? { key: 'sla', dir: 'asc' } : { key: 'updated', dir: 'desc' }}
      minWidth="68rem"
      groups={!byDelay ? undefined : SLA_GROUPS.map((key) => {
        const { icon: Icon, head, text } = SLA_LOOK[key]
        return { key, label: t(`sla.group_${key}`), className: head, icon: <Icon aria-hidden size={16} className={`shrink-0 ${text}`} /> }
      })}
      groupOf={byDelay ? (row) => slaGroup(slaOf(row, settings)) : undefined}
      searchPlaceholder={t('table.dtCaseSearch')}
      empty={t(emptyKey)}
      toolbar={toolbar}
      initialQuery={initialQuery}
      initialFilters={initialFilters}
      title={title}
    />
  )
}

/** The nine phases of the case. Several can be under way at once. */
export function PhaseBar({ childCase }: { childCase: ChildCase }) {
  const { t } = useTranslation()
  const { settings } = useStore()
  return (
    <ol className="grid grid-cols-3 gap-x-1.5 gap-y-2 lg:grid-cols-9" aria-label={t('step.phases')}>
      {casePhases(childCase, settings).map(({ key, state }, index) => (
        <li key={key} aria-current={state === 'now' ? 'step' : undefined} className="grid content-start gap-1">
          <span aria-hidden className={`h-1.5 rounded-full ${PHASE_COLOR[state]}`} />
          <span className={`text-xs leading-tight ${state === 'now' ? 'font-bold text-ink' : state === 'done' ? 'font-semibold text-brand-800' : 'text-slate-600'}`}>
            {index + 1}. {t(`phases.short.${key}`)}
            {state === 'done' || state === 'none' ? <span className="sr-only"> ({t(`phases.state.${state}`)})</span> : null}
          </span>
        </li>
      ))}
    </ol>
  )
}

/** The child was rescued before, so the first rehabilitation did not hold. */
export function ReRescueTag({ childCase }: { childCase: ChildCase }) {
  const { t } = useTranslation()
  if (!isReRescue(childCase)) return null
  return <span className="inline-flex rounded-md bg-red-700 px-2 py-0.5 text-xs font-bold text-white">{t('failure.tag')}</span>
}

/** Everyone who took part in the rescue, on one line. */
export function agencyNames(agencies: RescueAgency[], t: TFunction) {
  return agencies.length > 0 ? agencies.map((item) => t(`agency.${item}`)).join(', ') : t('agency.unknown')
}

/** One foldable section with a short line that says what is inside. */
export function Fold({ title, note, added, open, oneLine = false, children }: { title: string; note?: string; /** What has been recorded so far; readable without opening the section. */ added?: ReactNode; open?: boolean; /** Title and note side by side, for a short form. */ oneLine?: boolean; children: ReactNode }) {
  return (
    <details open={open} className="group/fold rounded-xl border border-slate-200 bg-white">
      <summary className={`flex cursor-pointer list-none items-center gap-3 px-3 ${oneLine ? 'min-h-10 py-1.5' : 'min-h-11 py-2'} [&::-webkit-details-marker]:hidden`}>
        <ChevronRight aria-hidden size={16} className="shrink-0 transition-transform group-open/fold:rotate-90" />
        <span className={`min-w-0 flex-1 ${oneLine ? 'flex flex-wrap items-baseline gap-x-3' : ''}`}>
          <span className="block font-semibold">{title}</span>
          {note ? <span className="block text-sm text-slate-600">{note}</span> : null}
          {added}
        </span>
      </summary>
      <div className="grid gap-3 border-t border-slate-100 p-3">{children}</div>
    </details>
  )
}

export function ProsecutionSteps({ stage }: { stage: ProsecutionStage }) {
  const { t } = useTranslation()
  const path: ProsecutionStage[] =
    stage === 'acquitted'
      ? PROSECUTION_ORDER.filter((item) => item !== 'convicted')
      : PROSECUTION_ORDER.filter((item) => item !== 'acquitted')
  const current = path.indexOf(stage)
  return (
    <ol className="flex flex-wrap gap-2" aria-label={t('prosecution.title')}>
      {path.map((item, index) => {
        const done = index < current
        const now = index === current
        return (
          <li
            key={item}
            aria-current={now ? 'step' : undefined}
            className={`rounded-full border px-3 py-1 font-semibold ${
              now ? 'border-brand-700 bg-brand-700 text-white' : done ? 'border-brand-700 bg-brand-50' : 'border-slate-200 bg-white text-slate-600'
            }`}
          >
            {t(`prosecution.${item}`)}
          </li>
        )
      })}
    </ol>
  )
}
