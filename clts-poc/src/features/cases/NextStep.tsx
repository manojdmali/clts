// "Next step": the one thing this officer does now, or who has the case. Every form on a case opens from here.

import { Link } from 'react-router-dom'
import { ArrowRight, Clock } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Fold, TransferNote } from '../../components/caseUi.tsx'
import { Button, Notice } from '../../components/ui.tsx'
import { useStore } from '../../store/Store.tsx'
import type { ChildCase } from '../../store/types.ts'
import { DEPARTMENT_OF, daysAtStep, holderOf, isLate, nextStepKey, primaryDuty, roleDuties, stepLimit, waitingOn, type DutyKind } from '../../store/workflow.ts'
import { AnswerForm, BenefitsForm, CareForm, CloseForm, CompensationForm, FollowUpForm, LegalForm, OrderForm, RecommendForm, VerifyForm } from './DutyForms.tsx'
import { ProductionPanel, ReliefPanel, SirPanel } from './RecordPanels.tsx'

function DutyForm({ kind, childCase, main = false }: { kind: DutyKind; childCase: ChildCase; main?: boolean }) {
  const { t } = useTranslation()
  const store = useStore()
  switch (kind) {
    case 'edit':
      return (
        <Link
          className={`inline-flex min-h-10 items-center gap-2 justify-self-start px-4 text-sm font-semibold ${main ? 'bg-brand-700 text-white hover:bg-brand-800' : 'border border-ink bg-white'}`}
          to={`/app/cases/${childCase.id}/edit`}
        >
          {t('case.edit')} <ArrowRight aria-hidden size={15} />
        </Link>
      )
    case 'forward':
      return (
        <Button className="justify-self-start" onClick={() => store.forwardCase(childCase.id)}>
          {t('case.forward')}
        </Button>
      )
    case 'verify':
      return <VerifyForm childCase={childCase} />
    case 'order':
      return <OrderForm childCase={childCase} />
    case 'card':
      return (
        <Button className="justify-self-start" onClick={() => store.approveCard(childCase.id)}>
          {t('cwc.approve')}
        </Button>
      )
    case 'close':
      return <CloseForm childCase={childCase} />
    case 'schemes':
      return <BenefitsForm childCase={childCase} />
    case 'compensation':
      return <CompensationForm childCase={childCase} />
    case 'care':
      return <CareForm childCase={childCase} />
    case 'followup':
      return <FollowUpForm childCase={childCase} />
    case 'recommend':
      return <RecommendForm childCase={childCase} />
    case 'answer':
      return <AnswerForm childCase={childCase} />
    case 'legal':
      return <LegalForm childCase={childCase} />
    case 'relief':
      return <ReliefPanel childCase={childCase} />
    case 'sir':
      return <SirPanel childCase={childCase} />
    case 'production':
      return <ProductionPanel childCase={childCase} />
    default:
      return null
  }
}

export function NextStep({ childCase }: { childCase: ChildCase }) {
  const { t } = useTranslation()
  const { user, locale, settings } = useStore()
  if (!user) return null
  const duties = roleDuties(user, childCase)
  const main = primaryDuty(user, childCase, duties)
  // The order form already holds the production record and the investigation report.
  const extras = duties.filter(
    (duty) => duty !== main && duty.kind !== 'wait' && duty.kind !== 'review' && !(main?.kind === 'order' && (duty.kind === 'sir' || duty.kind === 'production')),
  )
  const watches = ['dm', 'lc', 'scps', 'admin'].includes(user.role)
  const holder = holderOf(childCase)
  // The days allowed are shown to the officers whose step it is, not to one who works alongside.
  const holds = holder === user.role || (holder === 'departments' && (Boolean(DEPARTMENT_OF[user.role]) || main?.kind === 'card'))
  const days = daysAtStep(childCase)
  const limit = stepLimit(childCase, settings)
  const late = isLate(childCase, settings)
  const wait = duties.find((duty) => duty.kind === 'wait')
  const waiting = !main || main.kind === 'followup' || main.kind === 'card' ? waitingOn(childCase).filter((item) => main?.kind !== 'card' || item !== 'card') : []
  const seat = `${childCase.id}-${user.id}`
  return (
    <div className="grid gap-3">
      {childCase.status === 'ls_verified' && user.role === 'cwc' ? <TransferNote childCase={childCase} locale={locale} /> : null}
      {childCase.returnReason ? <Notice tone="warn">{t('common.returned', { reason: childCase.returnReason })}</Notice> : null}
      <section aria-labelledby="next-step" className={`grid gap-3 rounded-2xl border bg-white p-4 shadow-sm ${main ? 'border-2 border-brand-700' : 'border-slate-200'}`}>
        <div className="grid gap-1">
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-bold text-brand-800">
            {main ? t('step.yours') : holder ? t(watches ? 'step.where' : 'step.notYours') : t('status.closed')}
            {main && holds && days > 0 ? (
              <span className={`inline-flex items-center gap-1 font-semibold ${late ? 'text-red-800' : 'text-slate-600'}`}>
                <Clock aria-hidden size={14} /> {t('step.stage', { count: days })}
                {limit !== null ? ` · ${t(late ? 'step.limitPast' : 'step.limit', { count: limit })}` : ''}
              </span>
            ) : null}
          </p>
          <h2 id="next-step" className="text-lg font-bold leading-snug">
            {main ? t(main.textKey) : holder ? (days > 0 ? t('step.with', { who: t(`step.who.${holder}`), count: days }) : t('step.withToday', { who: t(`step.who.${holder}`) })) : t('next.closed')}
          </h2>
          {!main && late && limit !== null ? <p className="text-sm font-semibold text-red-800">{t('step.limitPast', { count: limit })}</p> : null}
          {!main && holder ? <p className="text-slate-700">{t(wait ? wait.textKey : nextStepKey(childCase.status))}</p> : null}
          {waiting.length > 0 ? (
            <p className="text-sm font-semibold">
              {t('step.waitingOn')} {waiting.map((item) => t(`step.wait.${item}`)).join(' · ')}
            </p>
          ) : null}
        </div>
        {main ? <DutyForm key={`${seat}-${main.kind}`} kind={main.kind} childCase={childCase} main /> : null}
      </section>
      {extras.length > 0 ? (
        <section className="grid gap-2" aria-labelledby="also">
          <h3 id="also" className="text-sm font-bold">
            {t('step.also')}
          </h3>
          {extras.map((duty) => (
            <Fold key={`${seat}-${duty.kind}`} title={t(`step.do.${duty.kind}`)} note={t(duty.textKey)}>
              <DutyForm kind={duty.kind} childCase={childCase} />
            </Fold>
          ))}
        </section>
      ) : null}
    </div>
  )
}
