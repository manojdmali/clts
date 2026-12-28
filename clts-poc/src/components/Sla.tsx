// How a case's time limit and the people responsible for it are shown, the same everywhere.

import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { canOpen } from '../app/access.ts'
import { departmentLabel } from '../data/masters.ts'
import { formatDate, pickText } from '../lib/format.ts'
import { responsibleFor, slaGroup, slaOf, type Responsible, type Sla } from '../store/sla.ts'
import { useStore } from '../store/Store.tsx'
import type { ChildCase } from '../store/types.ts'
import { SLA_LOOK } from './slaLook.ts'
import { slaText } from './slaText.ts'

export function SlaPill({ sla }: { sla: Sla }) {
  const { t } = useTranslation()
  const { locale } = useStore()
  const { icon: Icon, pill } = SLA_LOOK[slaGroup(sla)]
  return (
    <span className={`inline-flex min-h-7 max-w-full items-center gap-1.5 rounded-lg px-2.5 py-1 text-left text-sm font-bold leading-tight ${pill}`}>
      <Icon aria-hidden size={14} className="shrink-0" /> <span className="min-w-0">{slaText(sla, t, locale)}</span>
    </span>
  )
}

export function SlaCell({ childCase }: { childCase: ChildCase }) {
  const { t } = useTranslation()
  const { settings, locale } = useStore()
  const sla = slaOf(childCase, settings)
  return (
    <div className="grid min-w-[9.5rem] max-w-[14rem] content-start justify-items-start gap-1">
      <SlaPill sla={sla} />
      {sla.kind && sla.kind !== 'step' ? <span className="text-xs font-semibold">{t(`sla.clock.${sla.kind}`)}</span> : null}
      {sla.limit !== null ? <span className="text-xs text-slate-600">{sla.kind === 'order' ? t('sla.dueMonths', { date: formatDate(sla.dueOn, locale), count: settings.orderMonths }) : t('sla.dueLimit', { date: formatDate(sla.dueOn, locale), count: sla.limit })}</span> : null}
    </div>
  )
}

/**
 * Who must act. One department: its name, the officer and the post. Several: one short line each, and those
 * without an officer together at the end. The case page (wide) always shows each of them in full.
 */
export function ResponsibleList({ childCase, wide = false }: { childCase: ChildCase; wide?: boolean }) {
  const { t } = useTranslation()
  const { user, users, locale } = useStore()
  const list = responsibleFor(childCase, users)
  if (list.length === 0) return <span className="text-sm text-slate-600">{t('sla.nobody')}</span>
  const names = (item: Responsible) => item.officers.map((officer) => pickText(locale, officer.name, officer.nameHi)).join(', ')
  const nobody = <span className="text-sm font-semibold text-amber-900">{t('sla.noOfficer')}</span>
  const add = user && canOpen(user.role, 'users') ? (
    <Link to="/app/users" className="text-sm font-semibold text-brand-800 underline underline-offset-2">{t('officers.addOfficer')}</Link>
  ) : null

  if (wide || list.length === 1) {
    return (
      <ul className={wide ? 'grid gap-2 sm:grid-cols-2 xl:grid-cols-4' : 'min-w-[12rem]'}>
        {list.map((item) => (
          <li key={item.role} className={`leading-snug ${wide ? 'rounded-lg border border-slate-200 bg-white px-3 py-2' : ''}`}>
            <span className="block text-sm font-bold">{departmentLabel(item.department, locale)}</span>
            <span className="flex flex-wrap gap-x-2 text-sm">{item.officers.length ? names(item) : <>{nobody}{add}</>}</span>
            <span className="block text-xs text-slate-600">{t(`roles.${item.role}`)}</span>
          </li>
        ))}
      </ul>
    )
  }

  // These offices go by their own name: the committee shares a department with Social Welfare, and officers know the superintendent by the post.
  const label = (item: Responsible) => (['cwc', 'ls', 'dcpu'].includes(item.role) ? t(`roles.${item.role}`) : departmentLabel(item.department, locale))
  const missing = list.filter((item) => item.officers.length === 0)
  return (
    <ul className="grid min-w-[12rem] content-start gap-0.5 text-sm leading-snug">
      {list.filter((item) => item.officers.length > 0).map((item) => (
        <li key={item.role}><b>{label(item)}:</b> {names(item)}</li>
      ))}
      {missing.length > 0 ? (
        <li>
          <b>{missing.map(label).join(', ')}</b>
          <span className="flex flex-wrap gap-x-2">{nobody}{add}</span>
        </li>
      ) : null}
    </ul>
  )
}
