// What an officer has already added on a job, and what was changed later. Shown beside the form that adds more.

import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { actById, institutionLabel, placeName } from '../../data/masters.ts'
import { formatDate, formatDateTime, formatMoney, pickText } from '../../lib/format.ts'
import { TRACKED, visibleChanges, type ChangeSection, type ValueKind } from '../../store/changes.ts'
import { useStore } from '../../store/Store.tsx'
import type { ChildCase, Locale } from '../../store/types.ts'
import type { DutyKind } from '../../store/workflow.ts'

export interface AddedItem {
  key: string
  label: string
  value: string
}

/** The jobs whose entries are listed. Every other form is used again and again, or only when needed. */
const LISTED: DutyKind[] = ['fir', 'legal', 'compensation', 'relief', 'production']

/** Null for a form that keeps no list of its own. */
export function addedItems(childCase: ChildCase, kind: DutyKind, t: TFunction, locale: Locale): AddedItem[] | null {
  if (!LISTED.includes(kind)) return null
  const items: AddedItem[] = []
  const add = (label: string, value: string | false | undefined) => {
    if (value) items.push({ key: `${label}-${items.length}`, label: t(label), value })
  }
  const date = (value: string) => (value ? formatDate(value, locale) : '')
  const money = (value: number) => (value ? formatMoney(value, locale) : '')
  const yes = (on: boolean, on2 = '') => on && [t('common.yes'), on2].filter(Boolean).join(' · ')
  const { relief, production } = childCase
  switch (kind) {
    case 'fir':
      add('case.fir', childCase.firNo)
      add('files.fir', childCase.firFileName)
      add('relief.ipc', childCase.lawSections)
      add('relief.otherLaws', childCase.otherLaws)
      break
    case 'legal':
      add('prosecution.title', childCase.prosecutionStage !== 'not_started' && t(`prosecution.${childCase.prosecutionStage}`))
      for (const event of childCase.legalEvents) items.push({ key: event.id, label: date(event.date), value: [pickText(locale, event.title, event.titleHi), pickText(locale, event.detail, event.detailHi), event.fileName].filter(Boolean).join(' · ') })
      break
    case 'compensation':
      add('compStatus.title', childCase.compensationStatus !== 'not_due' && t(`compStatus.${childCase.compensationStatus}`))
      add('compStatus.amount', money(childCase.compensation))
      add('compStatus.noticeNo', childCase.compensationNotice.no)
      add('compStatus.noticeDate', date(childCase.compensationNotice.date))
      break
    case 'relief':
      add('relief.packageTitle', yes(relief.packageProvided, [money(relief.packageAmount), relief.packageMode && t(`relief.modes.${relief.packageMode}`), date(relief.packageDate)].filter(Boolean).join(' · ')))
      add('relief.dcrwa', yes(relief.dcrwaDeposited))
      add('relief.wagesClaimed', money(relief.wagesClaimed))
      add('relief.wagesCollected', money(relief.wagesCollected))
      add('relief.verified', yes(relief.cmrf.physicallyVerified, date(relief.cmrf.verifiedOn)))
      add('relief.eligible', yes(relief.cmrf.eligible))
      add('relief.demandRaised', yes(relief.cmrf.demandRaised))
      add('relief.demandReceived', yes(relief.cmrf.demandReceived))
      add('relief.transferred', yes(relief.cmrf.transferred, date(relief.cmrf.transferDate)))
      add('relief.fd', relief.cmrf.fdNumber)
      break
    case 'production':
      add('case.produced', date(childCase.producedOn))
      add('production.producedBy', production.producedBy && t(`production.by.${production.producedBy}`))
      add('production.interim', production.interimOrder && t(`production.orders.${production.interimOrder}`))
      add('cwc.institution', production.institutionId && institutionLabel(production.institutionId, locale))
      add('production.orderFile', production.orderFileName)
      add('production.remarks', production.remarks)
      break
  }
  return items
}

/** The list itself. Made of spans, so it can also stand in the heading of a foldable form. */
export function AddedList({ items }: { items: AddedItem[] }) {
  const { t } = useTranslation()
  if (items.length === 0) return <span className="block text-sm text-slate-600">{t('added.none')}</span>
  return (
    <span className="mt-1 grid gap-0.5 text-sm" data-added={items.length}>
      <span className="font-semibold text-brand-800">{t('added.title', { count: items.length })}</span>
      {items.map((item) => (
        <span key={item.key} className="grid gap-x-3 border-t border-slate-100 py-0.5 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)]">
          <span className="text-slate-600">{item.label}</span>
          <span className="min-w-0 break-words font-semibold">{item.value}</span>
        </span>
      ))}
    </span>
  )
}

function shown(kind: ValueKind, value: string, t: TFunction, locale: Locale) {
  if (!value) return t('common.none')
  if (typeof kind === 'object') return value.split(',').map((item) => t(`${kind.words}.${item}`)).join(', ')
  switch (kind) {
    case 'date':
      return formatDate(value, locale)
    case 'money':
      return formatMoney(Number(value), locale)
    case 'yesno':
      return t(value === 'true' ? 'common.yes' : 'common.no')
    case 'block':
    case 'station':
      return placeName(kind, value, locale)
    case 'institution':
      return institutionLabel(value, locale)
    case 'acts':
      return value.split(',').map((id) => { const act = actById(id); return act ? pickText(locale, act.name, act.nameHi) : id }).join(', ')
    default:
      return value
  }
}

/** Every change made after the record was sent: the old value stays readable beside the new one. */
export function ChangeList({ childCase, sections, quiet = false }: { childCase: ChildCase; sections?: ChangeSection[]; /** Shows nothing at all when there is no change. */ quiet?: boolean }) {
  const { t } = useTranslation()
  const { user, users, locale } = useStore()
  if (!user) return null
  const list = visibleChanges(user, childCase, sections)
  if (list.length === 0) return quiet ? null : <p className="text-sm text-slate-600">{t('changes.none')}</p>
  return (
    <div className="grid gap-1.5" data-changes={list.length}>
      {quiet ? <h4 className="text-sm font-bold">{t('changes.title')}</h4> : null}
      <ol className="grid gap-1.5">
        {list.map((item) => {
          const { label, kind } = TRACKED[item.field]
          const by = users.find((person) => person.id === item.byUserId)
          return (
            <li key={item.id} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm">
              <p className="font-semibold">{t(label)}</p>
              <p className="break-words">
                <span className="text-slate-600">{t('changes.was')}</span> {shown(kind, item.from, t, locale)} <span aria-hidden>→</span> <span className="text-slate-600">{t('changes.now')}</span> <b>{shown(kind, item.to, t, locale)}</b>
              </p>
              <p className="text-slate-600">{[formatDateTime(item.at, locale), by ? pickText(locale, by.name, by.nameHi) : ''].filter(Boolean).join(' · ')}</p>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
