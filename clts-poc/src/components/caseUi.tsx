import { Link } from 'react-router-dom'
import { Calendar, FileText, MapPin, UserRound } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Pager, usePaged } from './listing.tsx'
import type { CaseStatus, ChildCase, ProsecutionStage } from '../store/types.ts'
import { PROSECUTION_ORDER, STATUS_ORDER } from '../store/types.ts'
import { useStore } from '../store/Store.tsx'
import { districtById } from '../data/masters.ts'
import { formatDate, pickText } from '../lib/format.ts'
import { publicUrl } from '../lib/publicUrl.ts'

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

function demoPortrait(gender: ChildCase['gender']) {
  if (gender === 'female') return publicUrl('/demo-child-female.jpg')
  if (gender === 'male') return publicUrl('/demo-child-male.jpg')
  return ''
}

/** Official portrait on the case file. A stored photograph fills the frame. A demonstration passport photo stands in until one is affixed. */
export function ChildPortrait({
  childCase,
  locale,
  compact = false,
}: {
  childCase: ChildCase
  locale: 'en' | 'hi'
  compact?: boolean
}) {
  const { t } = useTranslation()
  const ownPhoto = Boolean(childCase.photoDataUrl)
  const demo = !ownPhoto ? demoPortrait(childCase.gender) : ''
  const src = childCase.photoDataUrl || demo || publicUrl('/child-placeholder.svg')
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

export function CaseTable({ rows, emptyKey = 'case.empty', pageSize = 6 }: { rows: ChildCase[]; emptyKey?: string; pageSize?: number }) {
  const { t } = useTranslation()
  const { locale } = useStore()
  const paged = usePaged(rows, pageSize)
  if (rows.length === 0) {
    return <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-6">{t(emptyKey)}</p>
  }
  return (
    <div className="grid gap-3">
    <div className="overflow-x-auto rounded-3xl border border-slate-200/80 bg-white shadow-sm">
      <table className="w-full min-w-[44rem] border-collapse text-left">
        <thead className="bg-ink text-white">
          <tr>
            <th className="px-3 py-3 font-semibold"><span className="inline-flex items-center gap-2"><UserRound aria-hidden size={16} />{t('table.child')}</span></th>
            <th className="px-3 py-3 font-semibold"><span className="inline-flex items-center gap-2"><MapPin aria-hidden size={16} />{t('table.district')}</span></th>
            <th className="px-3 py-3 font-semibold">{t('table.stage')}</th>
            <th className="px-3 py-3 font-semibold"><span className="inline-flex items-center gap-2"><Calendar aria-hidden size={16} />{t('table.rescue')}</span></th>
            <th className="px-3 py-3 font-semibold"><span className="inline-flex items-center gap-2"><FileText aria-hidden size={16} />{t('table.fir')}</span></th>
          </tr>
        </thead>
        <tbody>
          {paged.slice.map((row) => (
            <tr key={row.id} className="border-t border-slate-100 hover:bg-brand-50/60">
              <td className="px-3 py-3">
                <Link className="font-semibold text-brand-800 underline-offset-2 hover:underline" to={`/app/cases/${row.id}`}>
                  {childLabel(row, locale)}
                </Link>
                <div className="font-mono text-slate-700">{row.childId}</div>
                {row.demoLead && row.status === 'registered' ? (
                  <div className="mt-1 font-semibold text-brand-800">{t('common.startHere')}</div>
                ) : null}
              </td>
              <td className="px-3 py-3">{districtLabel(row.districtId, locale)}</td>
              <td className="px-3 py-3">
                <StatusPill status={row.status} />
              </td>
              <td className="px-3 py-3">{formatDate(row.rescueDate, locale)}</td>
              <td className="px-3 py-3">{row.firNo || t('common.none')}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    <Pager page={paged.page} pages={paged.pages} from={paged.from} to={paged.to} total={paged.total} onPage={paged.setPage} />
    </div>
  )
}

export function Lifecycle({ status }: { status: CaseStatus }) {
  const { t } = useTranslation()
  const current = STATUS_ORDER.indexOf(status)
  return (
    <ol className="flex flex-wrap gap-1.5" aria-label={t('case.lifecycle')}>
      {STATUS_ORDER.map((item, index) => {
        const state = index < current ? 'done' : index === current ? 'now' : 'later'
        const color =
          state === 'now'
            ? 'bg-brand-700 text-white'
            : state === 'done'
              ? 'bg-brand-50 text-brand-800 ring-1 ring-brand-700'
              : 'bg-slate-100 text-slate-500'
        return (
          <li key={item}>
            <span
              className={`inline-flex min-h-8 items-center rounded-full px-2.5 text-xs font-semibold whitespace-nowrap ${color}`}
              aria-current={state === 'now' ? 'step' : undefined}
            >
              {index + 1}. {t(`status.${item}`)}
            </span>
          </li>
        )
      })}
    </ol>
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
