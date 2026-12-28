// The strip at the top of a child's page: everyone who has a job on this child today, and which one is yours.

import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { canOpen } from '../../app/access.ts'
import { roleLook } from '../../components/roleLook.ts'
import { DEMO_MODE, stayOnPage } from '../../lib/demo.ts'
import { pickText } from '../../lib/format.ts'
import { useStore } from '../../store/Store.tsx'
import { STEP_OF_DUTY, stepNumber, turnsNow, type Turn } from '../../store/turns.ts'
import type { ChildCase } from '../../store/types.ts'

export function DueText({ left }: { left: number | null }) {
  const { t } = useTranslation()
  if (left === null) return null
  const text = left < 0 ? t('sla.lateBy', { count: -left }) : left === 0 ? t('sla.dueToday') : t('sla.daysLeft', { count: left })
  return <span className={`whitespace-nowrap text-sm font-bold ${left < 0 ? 'text-red-800' : left <= 3 ? 'text-amber-900' : 'text-slate-700'}`}>{text}</span>
}

export function WorkingNow({ childCase }: { childCase: ChildCase }) {
  const { t } = useTranslation()
  const { user, users, locale, settings, loginAs } = useStore()
  if (!user) return null
  const own = (turn: Turn) => turn.role === user.role && (turn.officers.length === 0 || turn.officers.some((item) => item.id === user.id))
  const order = (turn: Turn) => (own(turn) ? 0 : stepNumber(STEP_OF_DUTY[turn.kind] ?? 'longterm'))
  const turns = turnsNow(childCase, users, settings).sort((a, b) => order(a) - order(b))
  if (turns.length === 0) return null
  return (
    <section aria-labelledby="working-now" className="grid gap-2">
      <h2 id="working-now" className="text-sm font-bold">{t('turn.title', { count: turns.length })}</h2>
      <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        {turns.map((turn) => {
          const mine = own(turn)
          const step = STEP_OF_DUTY[turn.kind]
          const officer = turn.officers[0]
          return (
            <li key={turn.role} data-turn={turn.role} data-kind={turn.kind} className={`grid content-start gap-0.5 rounded-lg border border-l-4 px-3 py-2 ${roleLook(turn.role).edge} ${mine ? 'border-y-brand-700 border-r-brand-700 bg-brand-50' : 'border-y-slate-200 border-r-slate-200 bg-white'}`}>
              <span className="flex flex-wrap items-baseline justify-between gap-x-2">
                <span className="text-sm font-bold">{step ? `${stepNumber(step)}. ` : ''}{t(`step.do.${turn.kind}`)}</span>
                <DueText left={turn.left} />
              </span>
              <span className="text-sm text-slate-700">{t(`roles.${turn.role}`)}</span>
              <span className="flex flex-wrap items-center justify-between gap-x-2 text-sm">
                {officer ? (
                  <span className="font-semibold">{turn.officers.map((item) => pickText(locale, item.name, item.nameHi)).join(', ')}</span>
                ) : (
                  <span className="flex flex-wrap gap-x-2 font-semibold text-amber-900">
                    {t('sla.noOfficer')}
                    {canOpen(user.role, 'users') ? <Link to="/app/users" className="text-brand-800 underline underline-offset-2">{t('officers.addOfficer')}</Link> : null}
                  </span>
                )}
                {mine ? (
                  <span className="rounded bg-brand-700 px-1.5 py-0.5 text-xs font-bold text-white">{t('childwork.you')}</span>
                ) : DEMO_MODE && officer ? (
                  <button
                    type="button"
                    className="inline-flex min-h-8 cursor-pointer items-center gap-1 font-semibold text-brand-800 underline-offset-2 hover:underline"
                    aria-label={t('turn.openAs', { name: pickText(locale, officer.name, officer.nameHi) })}
                    onClick={() => {
                      stayOnPage(`/app/cases/${childCase.id}`)
                      loginAs(officer.id)
                    }}
                  >
                    {t('turn.switch')} <ArrowRight aria-hidden size={14} />
                  </button>
                ) : null}
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
