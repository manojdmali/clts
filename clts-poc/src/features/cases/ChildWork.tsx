// The detailed record of each officer's work on this child, and the records elsewhere in the system that belong to it.

import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, CircleAlert, CircleDashed, Clock, Eye, Minus, X, type LucideIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { canOpen } from '../../app/access.ts'
import { StatusPill, districtLabel } from '../../components/caseUi.tsx'
import { Button, SelectInput } from '../../components/ui.tsx'
import { BusyForm, useBusySubmit } from '../../components/BusyForm.tsx'
import registers from '../../data/registers.json'
import { formatDate, pickText } from '../../lib/format.ts'
import { WORK_ROLES, canLink, childWork, mukhiaOf, otherRescues, type LinkKind, type WorkItem, type WorkState } from '../../store/childWork.ts'
import { useStore } from '../../store/Store.tsx'
import type { ChildCase } from '../../store/types.ts'
import { canViewCase } from '../../store/workflow.ts'

const LOOK: Record<WorkState, { icon: LucideIcon; pill: string }> = {
  done: { icon: Check, pill: 'bg-brand-100 text-brand-800' },
  now: { icon: Clock, pill: 'bg-amber-100 text-amber-950' },
  gap: { icon: CircleAlert, pill: 'bg-red-50 text-red-900' },
  later: { icon: CircleDashed, pill: 'bg-slate-100 text-slate-700' },
  none: { icon: Minus, pill: 'bg-slate-50 text-slate-600' },
}
const COUNTED: WorkState[] = ['done', 'now', 'gap', 'later']

export function ChildWork({ childCase }: { childCase: ChildCase }) {
  const { t } = useTranslation()
  const { user, users, audit, settings, locale } = useStore()
  if (!user) return null
  const items = childWork(user, childCase, users, audit, settings)
  const counted = items.filter((item) => item.key !== 'oversee')
  const nameOf = (id: string) => {
    const person = users.find((item) => item.id === id)
    if (person) return pickText(locale, person.name, person.nameHi)
    return childCase.workLog.find((line) => line.userId === id)?.userName ?? id
  }
  const people = (item: WorkItem) => {
    if (item.by) return nameOf(item.by)
    const posted = item.posted.map((person) => pickText(locale, person.name, person.nameHi)).join(', ')
    return posted ? t('childwork.posted', { name: posted }) : ''
  }

  return (
    <div className="grid gap-3">
      <p className="text-sm text-slate-600">{t('childwork.lede')}</p>
      <ul className="flex flex-wrap gap-2">
        {COUNTED.map((state) => {
          const { icon: Icon, pill } = LOOK[state]
          return (
            <li key={state} className={`inline-flex min-h-8 items-center gap-1.5 rounded-lg px-2.5 text-sm font-semibold ${pill}`}>
              <Icon aria-hidden size={14} /> {t(`childwork.count_${state}`)}: <b className="tabular-nums">{counted.filter((item) => item.state === state).length}</b>
            </li>
          )
        })}
      </ul>
      <ol className="grid gap-2">
        {WORK_ROLES.filter((role) => items.some((item) => item.role === role)).map((role) => (
          <li key={role} className={`grid gap-2 rounded-xl border bg-white p-3 lg:grid-cols-[14rem_1fr] ${role === user.role ? 'border-2 border-brand-700' : 'border-slate-200'}`}>
            <h2 className="text-sm font-bold">
              {t(`roles.${role}`)}
              {role === user.role ? <span className="ml-2 rounded bg-brand-700 px-1.5 py-0.5 text-xs text-white">{t('childwork.you')}</span> : null}
            </h2>
            <ul className="grid gap-2">
              {items.filter((item) => item.role === role).map((item) => {
                const oversee = item.key === 'oversee'
                const { pill } = LOOK[item.state]
                const Icon = oversee ? Eye : LOOK[item.state].icon
                const who = people(item)
                return (
                  <li key={item.key} data-task={item.key} data-state={item.state} className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                    <span className="min-w-0 flex-1 basis-56">
                      <span className="block text-sm font-semibold">{t(`childwork.task.${item.key}`)}</span>
                      {item.detail.map((line) => (
                        <span key={line.key} className="block text-sm text-slate-700">{t(line.key, line.params ?? {})}</span>
                      ))}
                      {who || item.date ? <span className="block text-xs text-slate-600">{[who, item.date ? formatDate(item.date, locale) : ''].filter(Boolean).join(' · ')}</span> : null}
                    </span>
                    <span className={`inline-flex min-h-7 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-sm font-semibold ${pill}`}>
                      <Icon aria-hidden size={14} /> {t(oversee ? (item.state === 'done' ? 'childwork.seen' : 'childwork.unseen') : `childwork.state.${item.state}`)}
                    </span>
                  </li>
                )
              })}
            </ul>
          </li>
        ))}
      </ol>
    </div>
  )
}

const LINK = 'font-semibold text-brand-800 underline-offset-2 hover:underline'

/** Records elsewhere in the system that belong to the same child. */
export function LinkedRecords({ childCase }: { childCase: ChildCase }) {
  const { t } = useTranslation()
  const { user, cases, locale } = useStore()
  if (!user) return null
  const rescues = otherRescues(childCase, cases)
  const earlier = childCase.profile.previousChildId
  const missing = earlier && !cases.some((item) => item.id !== childCase.id && item.childId === earlier) ? earlier : ''
  const mukhia = mukhiaOf(childCase)
  return (
    <section aria-labelledby="linked" className="grid gap-3 rounded-xl border border-slate-200 bg-white p-3">
      <h2 id="linked" className="font-bold">{t('childwork.linksTitle')}</h2>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="grid content-start gap-1">
          <h3 className="text-sm font-bold text-brand-800">{t('childwork.rescues')}</h3>
          {rescues.length === 0 && !missing ? <p className="text-sm text-slate-600">{t('childwork.noRescues')}</p> : null}
          {missing ? <p className="text-sm text-slate-700">{t('childwork.notOnFile', { id: missing })}</p> : null}
          <ul className="grid gap-1.5">
            {rescues.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                {/* A record this officer may not open is named by its number only. */}
                {canViewCase(user, item) ? (
                  <>
                    <Link className={`font-mono ${LINK}`} to={`/app/cases/${item.id}`}>{item.childId}</Link>
                    <span>{formatDate(item.rescueDate, locale)} · {districtLabel(item.districtId, locale)}</span>
                    <StatusPill status={item.status} />
                  </>
                ) : (
                  <span><span className="font-mono">{item.childId}</span> · {t('childwork.otherDistrict')}</span>
                )}
              </li>
            ))}
          </ul>
        </div>
        {canOpen(user.role, 'registers') ? (
          <>
            <RegisterLinks childCase={childCase} kind="middlemen" />
            <RegisterLinks childCase={childCase} kind="ngos" />
            <div className="grid content-start gap-1">
              <h3 className="text-sm font-bold text-brand-800">{t('childwork.mukhias')}</h3>
              {mukhia ? (
                <p className="text-sm">
                  <Link className={LINK} to="/app/registers?tab=mukhias">{mukhia.name}</Link> · {mukhia.phone}
                </p>
              ) : (
                <p className="text-sm text-slate-600">{t('childwork.noMukhia')}</p>
              )}
            </div>
          </>
        ) : null}
      </div>
    </section>
  )
}

function RegisterLinks({ childCase, kind }: { childCase: ChildCase; kind: LinkKind }) {
  const { t } = useTranslation()
  const { user, locale, setLink } = useStore()
  const { busy, run } = useBusySubmit()
  const [picked, setPicked] = useState('')
  const all: Array<{ id: string; name: string; district: string }> = registers[kind]
  const linked = all.filter((item) => childCase.links.includes(item.id))
  // Those of the child's own district first.
  const free = all
    .filter((item) => !childCase.links.includes(item.id))
    .sort((a, b) => Number(b.district === childCase.districtId) - Number(a.district === childCase.districtId) || a.name.localeCompare(b.name))
  const edit = user ? canLink(user, childCase) : false
  return (
    <div className="grid content-start gap-1.5">
      <h3 className="text-sm font-bold text-brand-800">{t(`childwork.${kind}`)}</h3>
      {linked.length === 0 ? <p className="text-sm text-slate-600">{t('childwork.noLinks')}</p> : null}
      <ul className="grid gap-1">
        {linked.map((item) => (
          <li key={item.id} className="flex items-center gap-2 text-sm">
            <Link className={LINK} to={`/app/registers?tab=${kind}`}>{item.name}</Link>
            <span className="text-slate-600">{districtLabel(item.district, locale)}</span>
            {edit ? (
              <button type="button" disabled={busy} aria-label={t('childwork.unlink', { name: item.name })} title={t('childwork.unlink', { name: item.name })} className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-600 hover:bg-red-50 hover:text-red-900" onClick={() => void run(() => { setLink(childCase.id, item.id, false) })}>
                <X aria-hidden size={15} />
              </button>
            ) : null}
          </li>
        ))}
      </ul>
      {edit && free.length > 0 ? (
        <BusyForm busy={busy} className="flex gap-2">
          <SelectInput aria-label={`${t(`childwork.${kind}`)}: ${t('childwork.pick')}`} value={picked} onChange={(event) => setPicked(event.target.value)}>
            <option value="">{t('childwork.pick')}</option>
            {free.map((item) => (
              <option key={item.id} value={item.id}>{item.name} ({districtLabel(item.district, locale)})</option>
            ))}
          </SelectInput>
          <Button variant="secondary" disabled={busy || !picked} onClick={() => { void run(() => { if (setLink(childCase.id, picked, true)) setPicked('') }) }}>
            {t('childwork.link')}
          </Button>
        </BusyForm>
      ) : null}
    </div>
  )
}
