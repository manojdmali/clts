// "Who does what": the nine steps of one child, split into the child's care and the legal work, which run side by side.

import { Check, Circle, CircleDot, Minus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { roleLook } from '../../components/roleLook.ts'
import { formatDate, todayISO } from '../../lib/format.ts'
import { PHASE_ROLES, casePhases, type CasePhase, type PhaseKey, type PhaseState } from '../../store/phases.ts'
import { useStore } from '../../store/Store.tsx'
import { stepNumber } from '../../store/turns.ts'
import type { ChildCase } from '../../store/types.ts'
import { AddedList, addedItems } from './Added.tsx'
import { ENFORCEMENT, caseView } from '../../store/workflow.ts'

const LOOK: Record<PhaseState, { icon: typeof Check; pill: string; dot: string }> = {
  done: { icon: Check, pill: 'text-brand-800', dot: 'bg-brand-700 text-white' },
  now: { icon: CircleDot, pill: 'text-amber-900', dot: 'bg-amber-400 text-ink' },
  later: { icon: Circle, pill: 'text-slate-600', dot: 'bg-slate-200 text-ink' },
  none: { icon: Minus, pill: 'text-slate-600', dot: 'border border-dashed border-slate-500 bg-white text-slate-600' },
}

const START: PhaseKey[] = ['capture', 'routing']
const CARE: PhaseKey[] = ['verify', 'shelter', 'sir', 'order', 'departments', 'longterm']

export function StepsBoard({ childCase }: { childCase: ChildCase }) {
  const { t } = useTranslation()
  const { user, locale, settings } = useStore()
  if (!user) return null
  const phases = casePhases(childCase, settings)
  const pick = (keys: PhaseKey[]) => phases.filter((phase) => keys.includes(phase.key))
  return (
    <div className="grid gap-3">
      <p className="text-sm text-slate-700">{t('steps.lede')}</p>
      <ol className="grid gap-2 lg:grid-cols-2">
        {pick(START).map((phase) => <Step key={phase.key} phase={phase} />)}
      </ol>
      <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section aria-labelledby="track-a" className="grid gap-2 rounded-2xl border border-brand-100 bg-brand-50 p-3">
          <h2 id="track-a" className="font-bold text-brand-800">{t('steps.care')}</h2>
          <ol className="grid gap-2">
            {pick(CARE).map((phase) => <Step key={phase.key} phase={phase} />)}
          </ol>
        </section>
        <section aria-labelledby="track-b" className="grid gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-3">
          <h2 id="track-b" className="font-bold text-rose-950">{t('steps.legal')}</h2>
          <ol className="grid gap-2">
            {pick(['legal']).map((phase) => <Step key={phase.key} phase={phase} />)}
          </ol>
          {caseView(user).legal ? (
            <ul className="grid gap-1 rounded-xl border border-slate-200 bg-white p-3 text-sm">
              {ENFORCEMENT.filter((kind) => kind !== 'relief' || caseView(user).sensitive || user.role === 'lc').map((kind) => {
                return (
                  <li key={kind} className="border-b border-slate-100 pb-1.5 last:border-0 last:pb-0">
                    <span className="font-bold">{t(`step.do.${kind}`)}</span>
                    <AddedList items={addedItems(childCase, kind, t, locale) ?? []} />
                  </li>
                )
              })}
            </ul>
          ) : null}
          <p className="text-sm text-rose-950">{t('steps.apart')}</p>
        </section>
      </div>
      <p className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold">{t('steps.same', { id: childCase.childId })}</p>
    </div>
  )
}

function Step({ phase: { key, state, dueOn } }: { phase: CasePhase }) {
  const { t } = useTranslation()
  const { user, locale, settings } = useStore()
  const { icon: Icon, pill, dot } = LOOK[state]
  const late = state === 'now' && Boolean(dueOn) && dueOn < todayISO()
  // The system sends the record; the officers it goes to act in the steps after it.
  const roles = key === 'routing' ? [] : PHASE_ROLES[key]
  const mine = Boolean(user && roles.includes(user.role))
  return (
    <li data-phase={key} data-state={state} className={`flex gap-3 rounded-xl border bg-white p-3 ${mine ? 'border-2 border-brand-700' : 'border-slate-200'}`}>
      <span aria-hidden className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-bold ${dot}`}>{stepNumber(key)}</span>
      <div className="grid min-w-0 flex-1 gap-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <h3 className="font-bold">{t(`phases.name.${key}`)}</h3>
          <span className={`inline-flex items-center gap-1 text-sm font-semibold ${pill}`}><Icon aria-hidden size={14} /> {t(`phases.state.${state}`)}</span>
        </div>
        <p className="flex flex-wrap items-center gap-1.5">
          {roles.length === 0 ? <span className="rounded bg-slate-200 px-1.5 py-0.5 text-xs font-bold">{t('steps.system')}</span> : null}
          {roles.map((role) => (
            <span key={role} className={`rounded px-1.5 py-0.5 text-xs font-bold ${roleLook(role).chip}`}>{t(`roles.${role}`)}</span>
          ))}
          {mine ? <span className="rounded bg-brand-700 px-1.5 py-0.5 text-xs font-bold text-white">{t('childwork.you')}</span> : null}
        </p>
        <p className="text-sm text-slate-700">{t(`phases.what.${key}`)}</p>
        <p className="text-sm text-slate-600">{t(`phases.tab.${key}`)}</p>
        <p className="text-sm">
          <b>{t(`phases.time.${key}`, { days: settings.stepDays.cwc, months: settings.orderMonths })}</b>
          {dueOn ? <span className={`font-semibold ${late ? 'text-red-800' : 'text-slate-600'}`}> · {t(late ? 'phases.wasDue' : 'phases.due', { date: formatDate(dueOn, locale) })}</span> : null}
        </p>
      </div>
    </li>
  )
}
