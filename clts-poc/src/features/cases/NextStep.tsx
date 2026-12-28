// "Next step": the one thing this officer does now, or who has the case. Every form on a case opens from here.

import { Link } from 'react-router-dom'
import { ArrowRight, Check, Hourglass } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Fold, TransferNote } from '../../components/caseUi.tsx'
import { Button, Notice } from '../../components/ui.tsx'
import { BusyForm, useBusySubmit } from '../../components/BusyForm.tsx'
import { useStore } from '../../store/Store.tsx'
import type { ChildCase, User } from '../../store/types.ts'
import { todayISO, daysBetween } from '../../lib/format.ts'
import { sirFiled } from '../../store/records.ts'
import { STEP_OF_DUTY, jobDueOn, nextOwnStep, stepNumber } from '../../store/turns.ts'
import { isProvisional, primaryDuty, roleDuties, type DutyKind } from '../../store/workflow.ts'
import { AdmissionForm, AnswerForm, BenefitsForm, CareForm, CloseForm, CompensationForm, FailureForm, FollowUpForm, LegalForm, OrderForm, RecommendForm, VerifyForm } from './DutyForms.tsx'
import { AddedList, ChangeList, addedItems } from './Added.tsx'
import { ProductionPanel, ReliefPanel, SirPanel } from './RecordPanels.tsx'
import { DueText } from './WorkingNow.tsx'

function BusyAction({ label, onClick }: { label: string; onClick: () => void }) {
  const { busy, run } = useBusySubmit()
  return (
    <BusyForm busy={busy} className="justify-self-start">
      <Button disabled={busy} onClick={() => void run(onClick)}>
        {label}
      </Button>
    </BusyForm>
  )
}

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
      return <BusyAction label={t('case.forward')} onClick={() => store.forwardCase(childCase.id)} />
    case 'verify':
      return <VerifyForm childCase={childCase} />
    case 'order':
    case 'transfer':
      return <OrderForm childCase={childCase} />
    case 'card':
      return <BusyAction label={t('cwc.approve')} onClick={() => store.approveCard(childCase.id)} />
    case 'close':
      return <CloseForm childCase={childCase} />
    case 'schemes':
      return <BenefitsForm childCase={childCase} />
    case 'compensation':
      return <CompensationForm childCase={childCase} />
    case 'admission':
      return <AdmissionForm childCase={childCase} />
    case 'failure':
      return <FailureForm childCase={childCase} />
    case 'care':
      return <CareForm childCase={childCase} />
    case 'followup':
      return <FollowUpForm childCase={childCase} />
    case 'recommend':
      return <RecommendForm childCase={childCase} />
    case 'answer':
      return <AnswerForm childCase={childCase} />
    case 'fir':
      return <LegalForm childCase={childCase} part="fir" />
    case 'legal':
      return <LegalForm childCase={childCase} part="court" />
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

/** The earlier values of what this job records. */
function JobChanges({ kind, childCase }: { kind: DutyKind; childCase: ChildCase }) {
  const section = (['fir', 'legal', 'compensation', 'relief', 'production', 'sir'] as const).find((item) => item === kind)
  return section ? <ChangeList childCase={childCase} sections={[section]} quiet /> : null
}

/** Why an officer who still has forms on this child has nothing to do at the moment. */
function idleKey({ role }: User, childCase: ChildCase) {
  switch (role) {
    case 'leo':
      return isProvisional(childCase) ? 'duty.leoSent' : 'duty.leoLater'
    case 'cwc':
      return childCase.status === 'ls_verified' && !sirFiled(childCase.sir) ? 'duty.cwcAwaitSir' : 'duty.cwcLater'
    case 'ls':
    case 'cid':
      return 'duty.legalDone'
    case 'dcpu':
      return childCase.cwc?.cardApproved ? 'duty.dcpuFollowLater' : 'duty.dcpuLater'
    case 'dm':
      return 'duty.review'
    case 'lc':
      return 'duty.lcIdle'
    default:
      return 'duty.nodalDone'
  }
}

export function NextStep({ childCase }: { childCase: ChildCase }) {
  const { t } = useTranslation()
  const { user, locale, settings } = useStore()
  if (!user) return null
  const duties = roleDuties(user, childCase)
  const main = primaryDuty(user, childCase, duties, settings)
  // The order form already holds the production record and the investigation report.
  const extras = duties.filter(
    (duty) => duty !== main && duty.kind !== 'wait' && duty.kind !== 'review' && duty.kind !== 'return' && !(main?.kind === 'order' && (duty.kind === 'sir' || duty.kind === 'production')),
  )
  const closed = childCase.status === 'closed'
  const waitKey = main ? '' : (duties.find((duty) => duty.kind === 'wait')?.textKey ?? idleKey(user, childCase))
  const coming = main || closed ? null : nextOwnStep(childCase, user.role, settings)
  const step = main ? STEP_OF_DUTY[main.kind] : undefined
  const dueOn = main ? jobDueOn(childCase, user.role, main.kind, settings) : ''
  const seat = `${childCase.id}-${user.id}`
  const mainItems = main ? addedItems(childCase, main.kind, t, locale) : null
  return (
    <div className="grid gap-3">
      {childCase.status === 'ls_verified' && user.role === 'cwc' ? <TransferNote childCase={childCase} locale={locale} /> : null}
      {childCase.returnReason ? <Notice tone="warn">{t('common.returned', { reason: childCase.returnReason })}</Notice> : null}
      <section aria-labelledby="next-step" data-main={main?.kind ?? ''} className={`grid gap-3 rounded-2xl border bg-white shadow-sm ${main ? 'overflow-hidden border-2 border-brand-700' : 'border-slate-200 p-4'}`}>
        {main ? (
          <>
            <div className="grid gap-0.5 bg-brand-700 px-4 py-3 text-white">
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-semibold">
                {t('step.yours')}
                {step ? <span>{t('turn.stepOf', { step: stepNumber(step) })}</span> : null}
                {dueOn ? <span className="rounded bg-white px-2 py-0.5"><DueText left={daysBetween(todayISO(), dueOn)} /></span> : null}
              </p>
              <h2 id="next-step" className="text-xl font-bold leading-snug">{t(`step.do.${main.kind}`)}</h2>
              <p>{t(main.textKey)}</p>
              {step ? <p className="text-sm">{t(`phases.tab.${step}`)}</p> : null}
            </div>
            <div className="grid gap-3 px-4 pb-4">
              {mainItems ? <div className="rounded-xl border border-slate-200 px-3 py-2"><AddedList items={mainItems} /></div> : null}
              <DutyForm key={`${seat}-${main.kind}`} kind={main.kind} childCase={childCase} main />
              <JobChanges kind={main.kind} childCase={childCase} />
            </div>
          </>
        ) : (
          <div className="flex items-start gap-3">
            {closed || !coming ? <Check aria-hidden size={22} className="mt-0.5 shrink-0 text-brand-700" /> : <Hourglass aria-hidden size={22} className="mt-0.5 shrink-0 text-slate-500" />}
            <div className="grid gap-1">
              <h2 id="next-step" className="text-lg font-bold leading-snug">{t(closed ? 'status.closed' : 'turn.nothing')}</h2>
              {waitKey ? <p className="text-slate-700">{t(waitKey)}</p> : null}
              {coming ? <p>{t('turn.coming')} <b>{stepNumber(coming)}. {t(`phases.name.${coming}`)}</b></p> : null}
            </div>
          </div>
        )}
      </section>
      {extras.length > 0 ? (
        <section className="grid gap-2" aria-labelledby="also">
          <h3 id="also" className="text-sm font-bold">
            {t(main ? 'turn.otherForms' : 'step.also')}
          </h3>
          {extras.map((duty) => {
            const items = addedItems(childCase, duty.kind, t, locale)
            return (
              <Fold
                key={`${seat}-${duty.kind}`}
                title={t(`step.do.${duty.kind}`)}
                note={t(duty.textKey)}
                added={items ? <AddedList items={items} /> : undefined}
              >
                <DutyForm kind={duty.kind} childCase={childCase} />
                <JobChanges kind={duty.kind} childCase={childCase} />
              </Fold>
            )
          })}
        </section>
      ) : null}
    </div>
  )
}
