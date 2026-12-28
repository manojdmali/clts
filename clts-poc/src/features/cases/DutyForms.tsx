// The forms an officer fills on a case. Each is a component of its own, so typed text survives when the case is saved elsewhere.

import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { COMMON_OTHER, COMMON_PENAL } from '../../data/lawSections.ts'
import { SectionsInput } from '../../components/SectionsInput.tsx'
import { acts, districts, institutionById, institutionLabel, institutions, placeName } from '../../data/masters.ts'
import { homeAddress } from '../../lib/address.ts'
import { schemeGate } from '../../lib/eligibility.ts'
import { laterDateProblem } from '../../lib/dates.ts'
import { daysBetween, formatDate, hoursSince, pickText, todayISO } from '../../lib/format.ts'
import { findEarlier } from '../../lib/repeat.ts'
import { schemeById } from '../../lib/schemes.ts'
import { COMPENSATION_SCHEME, CWC_OUTCOMES, finalOrderFor, sirFiled, sirProgress, type CwcOutcome } from '../../store/records.ts'
import { useStore } from '../../store/Store.tsx'
import type { Attendance, ChildCase, ClosureReason, CompensationStatus, DbtStatus, FailureCause, LivingWith, ProductionOrder, ProsecutionStage, RecommendTo, RehabEntry, Schooling, VisitKind } from '../../store/types.ts'
import { CLOSURE_REASONS, COMPENSATION_ORDER, PROSECUTION_ORDER } from '../../store/types.ts'
import { CLOSE_FOLLOW_UP_MONTHS, canRehab, canUpdateProsecution, committeeDates, droppedOut, isReRescue, lastCareNote, livesIn, nextVisitOn, registrationReady, toAnswer, visitAfter } from '../../store/workflow.ts'
import { Fold, agencyNames, districtLabel } from '../../components/caseUi.tsx'
import { Button, DetailGrid, Field, FileField, Notice, SelectInput, TextArea, TextInput } from '../../components/ui.tsx'
import { BusyForm, useBusySubmit } from '../../components/BusyForm.tsx'
import { ChangeList } from './Added.tsx'
import { ProductionPanel, SirPanel, medicalText } from './RecordPanels.tsx'

/** The committee is the verifier: the child is before it, the facts are checked, and the child has a place to stay tonight. */
export function VerifyForm({ childCase }: { childCase: ChildCase }) {
  const { t } = useTranslation()
  const store = useStore()
  const { locale, notify } = store
  const { busy, run } = useBusySubmit()
  const [producedOn, setProducedOn] = useState(childCase.producedOn || todayISO())
  const [draft, setDraft] = useState<ProductionOrder>({ ...childCase.production, producedBy: childCase.production.producedBy || 'leo' })
  const [problem, setProblem] = useState('')
  const none = t('common.none')
  const set = (patch: Partial<ProductionOrder>) => {
    setDraft((current) => ({ ...current, ...patch }))
    setProblem('')
  }
  const earlier = childCase.profile.previousChildId ? [] : findEarlier(childCase, store.cases)
  const stop = (key: string) => {
    setProblem(key)
    notify(key, 'danger')
  }

  function verify() {
    if (!producedOn) return stop('cwc.needProduced')
    const dateProblem = laterDateProblem(producedOn, childCase.rescueDate, 'produced')
    if (dateProblem) return stop(dateProblem)
    if (!draft.interimOrder) return stop('cwc.needInterim')
    if (draft.interimOrder === 'cci_interim' && !draft.institutionId) return stop('cwc.needInstitution')
    setProblem('')
    void run(() => {
      store.verifyCase(childCase.id, producedOn, { ...draft, remarks: draft.remarks.trim(), institutionId: draft.interimOrder === 'cci_interim' ? draft.institutionId : '' })
    })
  }

  return (
    <BusyForm busy={busy} className="grid gap-3">
      <p className="text-sm text-slate-700">{t('case.verifyRead')}</p>
      <Link className="justify-self-start text-sm font-semibold text-brand-800 underline-offset-2 hover:underline" to={`/app/cases/${childCase.id}/edit`}>
        {t('case.cwcCorrect')}
      </Link>
      {isReRescue(childCase) ? <Notice tone="warn">{t('verifyStep.reRescue')}</Notice> : null}
      {earlier.length > 0 ? <Notice tone="warn">{t('verifyStep.maybe', { id: earlier[0].childId })}</Notice> : null}
      {!registrationReady(childCase) ? <Notice tone="warn">{t('verifyStep.incomplete')}</Notice> : null}
      <DetailGrid
        rows={[
          [childCase.dob ? t('case.dob') : t('profile.ageAssessed'), [childCase.dob ? formatDate(childCase.dob, locale) : '', t('case.years', { age: childCase.age })].filter(Boolean).join(' · ')],
          [t('case.religion'), t(`religion.${childCase.religion}`)],
          [t('case.guardian'), `${childCase.guardianName || none} (${t(`relation.${childCase.guardianRelation}`)})`],
          [t('profile.addressTitle'), childCase.profile.village ? homeAddress(childCase, t) : none],
          [t('case.phone'), childCase.guardianPhone || (childCase.profile.noPhone ? t('form.noPhone') : none)],
          [t('case.rescueDate'), formatDate(childCase.rescueDate, locale)],
          [t('case.place'), pickText(locale, childCase.rescuePlace, childCase.rescuePlaceHi)],
          [t('case.employer'), childCase.employerName || none],
          [t('case.work'), pickText(locale, childCase.natureOfWork, childCase.natureOfWorkHi)],
          [t('case.acts'), acts.filter((act) => childCase.acts.includes(act.id)).map((act) => pickText(locale, act.name, act.nameHi)).join(', ') || none],
          [t('case.fir'), childCase.firNo || none],
          [t('case.agency'), agencyNames(childCase.rescueAgencies, t)],
          [t('profile.medical'), medicalText(childCase, locale) || none],
          ...(childCase.memoFileName ? [[t('files.memo'), childCase.memoFileName] as [string, string]] : []),
          [t('form.remark'), childCase.profile.legalRemark || none],
        ]}
      />
      <ChangeList childCase={childCase} sections={['registration', 'fir']} quiet />
      <fieldset className="grid gap-3 rounded-xl border border-slate-200 p-3 sm:grid-cols-2">
        <legend className="px-1 text-sm font-bold">{t('verifyStep.title')}</legend>
        <Field label={`${t('case.produced')} *`} hint={t('case.afterHelp')}>
          <TextInput type="date" value={producedOn} onChange={(event) => setProducedOn(event.target.value)} />
        </Field>
        <Field label={t('production.producedBy')}>
          <SelectInput value={draft.producedBy} onChange={(event) => set({ producedBy: event.target.value as ProductionOrder['producedBy'] })}>
            {(['leo', 'police', 'ngo', 'childline', 'other'] as const).map((item) => (
              <option key={item} value={item}>{t(`production.by.${item}`)}</option>
            ))}
          </SelectInput>
        </Field>
        <Field label={`${t('verifyStep.interim')} *`} hint={t('verifyStep.interimHint')}>
          <SelectInput value={draft.interimOrder} onChange={(event) => set({ interimOrder: event.target.value as ProductionOrder['interimOrder'] })}>
            <option value="">{t('common.select')}</option>
            {(['cci_interim', 'restored_interim', 'fit_facility', 'medical', 'other'] as const).map((item) => (
              <option key={item} value={item}>{t(`production.orders.${item}`)}</option>
            ))}
          </SelectInput>
        </Field>
        {draft.interimOrder === 'cci_interim' ? (
          <Field label={`${t('cwc.institution')} *`} hint={t('cwc.institutionHint')}>
            <InstitutionSelect districtId={childCase.districtId} value={draft.institutionId} onChange={(institutionId) => set({ institutionId })} />
          </Field>
        ) : null}
        <FileField label={t('production.orderFile')} hint={t('files.hint')} action={t('files.choose')} value={draft.orderFileName} onPick={(orderFileName) => set({ orderFileName })} />
        <div className="sm:col-span-2">
          <Field label={t('production.remarks')} hint={t('production.remarksHint')}>
            <TextArea rows={2} maxLength={1000} value={draft.remarks} onChange={(event) => set({ remarks: event.target.value })} />
          </Field>
        </div>
      </fieldset>
      <p className="text-sm text-slate-700">{t('verifyStep.sirNote', { days: store.settings.stepDays.cwc })}</p>
      {problem ? <Notice tone="danger">{t(problem)}</Notice> : null}
      <Button className="justify-self-start" disabled={busy} onClick={verify}>{t('verifyStep.confirm')}</Button>
      <ReturnForm childCase={childCase} />
    </BusyForm>
  )
}

/** Sends a provisional record back to the labour officer. The reason is kept on the case. */
function ReturnForm({ childCase }: { childCase: ChildCase }) {
  const { t } = useTranslation()
  const { returnCase, notify } = useStore()
  const { busy, run } = useBusySubmit()
  const [reason, setReason] = useState('')
  const [problem, setProblem] = useState('')
  return (
    <BusyForm busy={busy} className="grid gap-3 rounded-xl border border-slate-200 p-3">
      <Field label={t('verifyStep.returnReason')} hint={t('verifyStep.returnHint')}>
        <TextArea rows={2} maxLength={500} value={reason} onChange={(event) => { setReason(event.target.value); setProblem('') }} />
      </Field>
      {problem ? <Notice tone="danger">{t(problem)}</Notice> : null}
      <Button
        variant="secondary"
        className="justify-self-start"
        disabled={busy}
        onClick={() => {
          if (!reason.trim()) {
            setProblem('verifyStep.needReturn')
            notify('verifyStep.needReturn', 'danger')
            return
          }
          void run(() => {
            returnCase(childCase.id, reason)
          })
        }}
      >
        {t('verifyStep.sendBack')}
      </Button>
    </BusyForm>
  )
}

/** Institutions of the child's district first, then the rest, each with the places in use. */
export function InstitutionSelect({ districtId, value, onChange, className }: { districtId: string; value: string; onChange: (id: string) => void; className?: string }) {
  const { t } = useTranslation()
  const { cases, locale } = useStore()
  const option = (id: string, own: boolean) => {
    const item = institutionById(id)
    if (!item) return null
    const name = institutionLabel(id, locale)
    const place = districtLabel(item.districtId, locale)
    const living = cases.filter((row) => row.status !== 'closed' && livesIn(row) === id).length
    return (
      <option key={id} value={id}>
        {name}
        {own || name.includes(place) ? '' : ` · ${place}`} ({t('institution.places', { used: living, total: item.capacity })})
      </option>
    )
  }
  const own = institutions.filter((item) => item.districtId === districtId)
  const others = institutions.filter((item) => item.districtId !== districtId)
  return (
    <SelectInput className={className} value={value} onChange={(event) => onChange(event.target.value)}>
      <option value="">{t('common.select')}</option>
      <optgroup label={t('institution.here', { district: districtLabel(districtId, locale) })}>{own.map((item) => option(item.id, true))}</optgroup>
      <optgroup label={t('institution.elsewhere')}>{others.map((item) => option(item.id, false))}</optgroup>
    </SelectInput>
  )
}

/** The two limits the law sets from the first production: the investigation report and the final order. */
function CommitteeLimits({ childCase }: { childCase: ChildCase }) {
  const { t } = useTranslation()
  const { locale, settings } = useStore()
  const dates = committeeDates(childCase, settings)
  if (!dates) return <p className="text-sm text-slate-700">{t('cwc.limitsLater', { days: settings.stepDays.cwc, months: settings.orderMonths })}</p>
  const today = todayISO()
  const rows = [
    { key: 'sir', dueOn: dates.report, allowed: t('ov.days', { count: settings.stepDays.cwc }), done: sirFiled(childCase.sir) },
    { key: 'order', dueOn: dates.order, allowed: t('ov.months', { count: settings.orderMonths }), done: false },
  ]
  return (
    <dl className="grid gap-2 text-sm sm:grid-cols-2">
      {rows.map(({ key, dueOn, allowed, done }) => {
        const left = daysBetween(today, dueOn)
        return (
          <div key={key} className={`rounded-lg border px-3 py-2 ${done ? 'border-brand-100 bg-brand-50' : left < 0 ? 'border-red-200 bg-red-50' : 'border-slate-200'}`}>
            <dt className="font-bold">{t(`sla.clock.${key}`)}</dt>
            <dd>{t('cwc.dueBy', { date: formatDate(dueOn, locale), allowed })}</dd>
            <dd className={`font-semibold ${done ? 'text-brand-800' : left < 0 ? 'text-red-800' : 'text-slate-700'}`}>
              {done ? t('cwc.sirFiled') : left < 0 ? t('sla.lateBy', { count: -left }) : left === 0 ? t('sla.dueToday') : t('sla.daysLeft', { count: left })}
            </dd>
          </div>
        )
      })}
    </dl>
  )
}

export function OrderForm({ childCase }: { childCase: ChildCase }) {
  const { t } = useTranslation()
  const store = useStore()
  const { locale, notify } = store
  const { busy, run } = useBusySubmit()
  const navigate = useNavigate()
  const [note, setNote] = useState('')
  const [fit, setFit] = useState('')
  const [institution, setInstitution] = useState(livesIn(childCase))
  const [orderDate, setOrderDate] = useState(todayISO())
  const filed = sirFiled(childCase.sir)
  // Until the report is filed the committee can only pass the case to another one.
  const [outcome, setOutcome] = useState<CwcOutcome>(!filed ? 'transfer' : livesIn(childCase) ? 'cci' : 'family')
  const [transferTo, setTransferTo] = useState('')
  const [problem, setProblem] = useState('')
  const [editing, setEditing] = useState(false)
  const producedHours = childCase.producedOn ? Math.round(hoursSince(childCase.rescueDate) - hoursSince(childCase.producedOn)) : null

  const stop = (key: string) => {
    setProblem(key)
    notify(key, 'danger')
  }

  function submit() {
    // An open section holds text that this order would leave behind.
    if (editing) return stop('cwc.saveFirst')
    if (outcome !== 'transfer' && !childCase.producedOn) return stop('cwc.needProduced')
    if (outcome !== 'transfer' && !filed) return stop('cwc.needSir')
    if (!note.trim()) return stop('cwc.needNote')
    if (outcome === 'cci' && !institution) return stop('cwc.needInstitution')
    if (outcome === 'fit' && !fit.trim()) return stop('cwc.needFit')
    if (outcome === 'transfer' && !transferTo) return stop('cwc.needTransfer')
    if (!orderDate) return stop('cwc.needOrderDate')
    const dateProblem = laterDateProblem(orderDate, childCase.producedOn || childCase.rescueDate, 'order')
    if (dateProblem) return stop(dateProblem)
    setProblem('')
    const text = note.trim()
    void run(() => {
      if (outcome === 'transfer') {
        // The case leaves this district, so this officer can no longer open it.
        if (store.transferCase(childCase.id, { toDistrictId: transferTo, date: orderDate, note: text, noteHi: text })) navigate('/app/cases')
        return
      }
      store.passCwcOrder(childCase.id, {
        inquiryNote: text,
        inquiryNoteHi: text,
        placement: CWC_OUTCOMES[outcome].placement,
        fitPersonName: outcome === 'fit' ? fit.trim() : '',
        ...(outcome === 'cci' ? { institutionId: institution } : {}),
        orderDate,
        finalOrderType: finalOrderFor(CWC_OUTCOMES[outcome].placement),
      })
    })
  }

  return (
    <BusyForm busy={busy} className="grid gap-3">
      {filed ? (
        <>
          <p className="text-sm">
            {producedHours === null ? t('cwc.notProduced') : producedHours <= 24 ? t('cwc.within24') : t('cwc.late24', { hours: producedHours })}
          </p>
          <CommitteeLimits childCase={childCase} />
          <Fold title={t('step.do.production')} open={!childCase.producedOn} note={childCase.production.interimOrder ? t(`production.orders.${childCase.production.interimOrder}`) : t('common.notRecorded')}>
            <ProductionPanel childCase={childCase} onEditing={setEditing} />
          </Fold>
          <Fold title={t('cwc.sir')} open note={t('sir.progress', sirProgress(childCase.sir))}>
            <SirPanel childCase={childCase} readOnly />
          </Fold>
        </>
      ) : null}
      <Field label={`${t('cwc.note')} *`}>
        <TextArea value={note} onChange={(event) => setNote(event.target.value)} />
      </Field>
      {filed ? (
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">{t('cwc.four')}</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {(Object.keys(CWC_OUTCOMES) as CwcOutcome[]).map((key) => (
              <label key={key} className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-3 text-sm font-semibold ${outcome === key ? 'border-brand-700 bg-brand-50' : 'border-slate-300'}`}>
                <input type="radio" name="cwc-outcome" checked={outcome === key} onChange={() => setOutcome(key)} />
                {t(CWC_OUTCOMES[key].label)}
              </label>
            ))}
          </div>
        </fieldset>
      ) : null}
      {outcome === 'cci' ? (
        <Field label={`${t('cwc.institution')} *`} hint={t('cwc.institutionHint')}>
          <InstitutionSelect districtId={childCase.districtId} value={institution} onChange={setInstitution} />
        </Field>
      ) : null}
      {outcome === 'fit' ? (
        <Field label={`${t('cwc.fit')} *`}>
          <TextInput value={fit} onChange={(event) => setFit(event.target.value)} />
        </Field>
      ) : null}
      {outcome === 'transfer' ? (
        <Field label={`${t('cwc.transferTo')} *`} hint={t('cwc.transferHelp')}>
          <SelectInput value={transferTo} onChange={(event) => setTransferTo(event.target.value)}>
            <option value="">{t('common.select')}</option>
            {districts.filter((item) => item.id !== childCase.districtId).map((item) => (
              <option key={item.id} value={item.id}>
                {pickText(locale, item.name, item.nameHi)}
              </option>
            ))}
          </SelectInput>
        </Field>
      ) : null}
      <Field label={t('cwc.orderDate')}>
        <TextInput type="date" value={orderDate} onChange={(event) => setOrderDate(event.target.value)} />
      </Field>
      {problem ? <Notice tone="danger">{t(problem)}</Notice> : null}
      {outcome === 'transfer' ? null : <p className="text-sm text-slate-700">{t('cwc.cardNote')}</p>}
      <Button className="justify-self-start" disabled={busy} onClick={submit}>
        {t(outcome === 'transfer' ? 'cwc.passTransfer' : 'cwc.pass')}
      </Button>
    </BusyForm>
  )
}

/** The money has arrived, or none was due. */
function delivered(entry: RehabEntry) {
  return entry.dbtStatus === 'credited' || entry.dbtStatus === 'not_due'
}

/** Benefits of the officer's own department. Compensation is not one of them: it has its own form. */
export function BenefitsForm({ childCase }: { childCase: ChildCase }) {
  const { t } = useTranslation()
  const { user, locale, saveRehab } = useStore()
  const { busy, run } = useBusySubmit()
  const [edits, setEdits] = useState<Record<string, Partial<RehabEntry>>>({})
  if (!user) return null
  const mine = childCase.rehab.filter((entry) => {
    const scheme = schemeById(entry.schemeId)
    return Boolean(scheme && scheme.id !== COMPENSATION_SCHEME && schemeGate(scheme, childCase).open && canRehab(user, childCase, scheme.department))
  })
  const set = (id: string, patch: Partial<RehabEntry>) => setEdits((current) => ({ ...current, [id]: { ...current[id], ...patch } }))
  /** A benefit is complete only while the child is enrolled and no money is still on its way. */
  const settled = (entry: RehabEntry): RehabEntry => {
    const completed = entry.enrolled && delivered(entry) && entry.completed
    return { ...entry, dbtStatus: entry.enrolled ? entry.dbtStatus : 'pending', completed, completedOn: completed ? entry.completedOn || todayISO() : '' }
  }
  return (
    <BusyForm busy={busy} className="grid gap-3">
      {mine.map((saved) => {
        const scheme = schemeById(saved.schemeId)
        if (!scheme) return null
        const entry = settled({ ...saved, ...edits[saved.schemeId] })
        return (
          <fieldset key={saved.schemeId} className="grid gap-3 rounded-xl border border-slate-200 p-3">
            <legend className="px-1 font-semibold">{pickText(locale, scheme.name, scheme.nameHi)}</legend>
            <p className="text-sm text-slate-600">{pickText(locale, scheme.reason, scheme.reasonHi)}</p>
            <label className="flex min-h-10 items-center gap-3 font-semibold">
              <input type="checkbox" className="h-5 w-5" checked={entry.enrolled} onChange={(event) => set(saved.schemeId, { enrolled: event.target.checked })} />
              {t('rehab.enrolled')}
            </label>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label={t('converge.orderNo')}>
                <TextInput
                  value={pickText(locale, entry.sanctionNote, entry.sanctionNoteHi)}
                  onChange={(event) => set(saved.schemeId, { sanctionNote: event.target.value, sanctionNoteHi: event.target.value })}
                />
              </Field>
              <Field label={t('rehab.dbt')}>
                <SelectInput value={entry.dbtStatus} disabled={!entry.enrolled} onChange={(event) => set(saved.schemeId, { dbtStatus: event.target.value as DbtStatus })}>
                  {(['pending', 'processing', 'credited', 'not_due'] as DbtStatus[]).map((item) => (
                    <option key={item} value={item}>
                      {t(`dbt.${item}`)}
                    </option>
                  ))}
                </SelectInput>
              </Field>
              <FileField label={t('rehab.file')} hint={t('files.hint')} action={t('files.choose')} value={entry.sanctionFile ?? ''} onPick={(sanctionFile) => set(saved.schemeId, { sanctionFile })} />
            </div>
            <label className={`flex min-h-10 items-center gap-3 font-semibold ${entry.enrolled && delivered(entry) ? '' : 'text-slate-500'}`}>
              <input
                type="checkbox"
                className="h-5 w-5 shrink-0"
                checked={entry.completed}
                disabled={!entry.enrolled || !delivered(entry)}
                onChange={(event) => set(saved.schemeId, { completed: event.target.checked, completedOn: event.target.checked ? todayISO() : '' })}
              />
              <span>
                {t('rehab.completed')}
                <span className="block text-sm font-normal text-slate-600">
                  {entry.completed && entry.completedOn ? t('rehab.completedOn', { date: formatDate(entry.completedOn, locale) }) : t('rehab.completedHint')}
                </span>
              </span>
            </label>
          </fieldset>
        )
      })}
      <Button
        className="justify-self-start"
        disabled={busy || Object.keys(edits).length === 0}
        onClick={() => {
          void run(() => {
            if (saveRehab(childCase.id, mine.map((entry) => settled({ ...entry, ...edits[entry.schemeId] })))) setEdits({})
          })
        }}
      >
        {t('converge.save')}
      </Button>
    </BusyForm>
  )
}

/** The institution takes the child in: admission, first health check and the individual care plan. */
export function AdmissionForm({ childCase }: { childCase: ChildCase }) {
  const { t } = useTranslation()
  const { admitChild, notify } = useStore()
  const { busy, run } = useBusySubmit()
  const [form, setForm] = useState({ date: todayISO(), health: '', nutrition: '', plan: '' })
  const [problem, setProblem] = useState('')
  return (
    <BusyForm busy={busy} className="grid gap-3">
      <div className="grid gap-3 lg:grid-cols-2">
        <Field label={`${t('admission.date')} *`}>
          <TextInput type="date" value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} />
        </Field>
        <Field label={t('admission.nutrition')}>
          <TextInput value={form.nutrition} onChange={(event) => setForm({ ...form, nutrition: event.target.value })} />
        </Field>
        <Field label={`${t('admission.health')} *`} hint={t('admission.healthHint')}>
          <TextArea value={form.health} onChange={(event) => setForm({ ...form, health: event.target.value })} />
        </Field>
        <Field label={`${t('admission.plan')} *`} hint={t('admission.planHint')}>
          <TextArea value={form.plan} onChange={(event) => setForm({ ...form, plan: event.target.value })} />
        </Field>
      </div>
      {problem ? <Notice tone="danger">{t(typeof problem === 'string' ? problem : 'admission.need')}</Notice> : null}
      <Button className="justify-self-start" disabled={busy} onClick={() => {
        const dateProblem = laterDateProblem(form.date, childCase.producedOn || childCase.rescueDate, 'admission')
        if (dateProblem) {
          setProblem(dateProblem)
          notify(dateProblem, 'danger')
          return
        }
        void run(() => {
          const failed = !admitChild(childCase.id, form)
          setProblem(failed ? 'admission.need' : '')
          if (failed) notify('admission.need', 'danger')
        })
      }}>
        {t('admission.save')}
      </Button>
    </BusyForm>
  )
}

const CAUSES: FailureCause[] = ['poverty', 'debt', 'dropout', 'no_benefits', 'trafficked', 'family', 'other']

/** Why a child who was rehabilitated had to be rescued again. */
export function FailureForm({ childCase }: { childCase: ChildCase }) {
  const { t } = useTranslation()
  const { reviewFailure } = useStore()
  const { busy, run } = useBusySubmit()
  const [cause, setCause] = useState<FailureCause | ''>('')
  const [note, setNote] = useState('')
  return (
    <BusyForm busy={busy} className="grid gap-3">
      <Field label={`${t('failure.cause')} *`}>
        <SelectInput value={cause} onChange={(event) => setCause(event.target.value as FailureCause)}>
          <option value="">{t('common.select')}</option>
          {CAUSES.map((item) => (
            <option key={item} value={item}>{t(`failure.causes.${item}`)}</option>
          ))}
        </SelectInput>
      </Field>
      <Field label={`${t('failure.note')} *`} hint={t('failure.noteHint')}>
        <TextArea value={note} onChange={(event) => setNote(event.target.value)} />
      </Field>
      <Button className="justify-self-start" disabled={busy || !cause || !note.trim()} onClick={() => cause && void run(() => { reviewFailure(childCase.id, cause, note) })}>
        {t('failure.save')}
      </Button>
    </BusyForm>
  )
}

const ATTENDANCE: Attendance[] = ['present', 'leave', 'absent']
const CARE_FIELDS = ['education', 'health', 'counselling', 'behaviour', 'progress'] as const

export function CareForm({ childCase }: { childCase: ChildCase }) {
  const { t } = useTranslation()
  const { addCciNote, locale } = useStore()
  const { busy, run } = useBusySubmit()
  const last = lastCareNote(childCase)
  const blank = { education: '', health: '', counselling: '', behaviour: '', progress: '', fileName: '', attendance: 'present' as Attendance }
  const [form, setForm] = useState(blank)
  return (
    <BusyForm busy={busy} className="grid gap-3">
      <p className="text-sm text-slate-700">{last ? t('work.lastNote', { date: formatDate(last, locale) }) : t('work.noNote')}</p>
      {childCase.admission ? <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm"><b>{t('admission.plan')}:</b> {childCase.admission.plan}</p> : null}
      <Field label={t('admission.attendance')}>
        <SelectInput className="sm:max-w-xs" value={form.attendance} onChange={(event) => setForm({ ...form, attendance: event.target.value as Attendance })}>
          {ATTENDANCE.map((item) => (
            <option key={item} value={item}>{t(`admission.attend.${item}`)}</option>
          ))}
        </SelectInput>
      </Field>
      <div className="grid gap-3 lg:grid-cols-2">
        {CARE_FIELDS.map((key) => (
          <Field key={key} label={t(`cci.${key}`)} hint={key === 'behaviour' || key === 'progress' ? t(`cci.${key}Hint`) : undefined}>
            <TextArea value={form[key]} onChange={(event) => setForm({ ...form, [key]: event.target.value })} />
          </Field>
        ))}
      </div>
      <FileField label={t('cci.file')} hint={t('files.hint')} action={t('files.choose')} value={form.fileName} onPick={(fileName) => setForm({ ...form, fileName })} />
      <Button
        className="justify-self-start"
        disabled={busy}
        onClick={() => {
          const note = {
            ...form,
            date: todayISO(),
            educationHi: form.education,
            healthHi: form.health,
            counsellingHi: form.counselling,
            behaviourHi: form.behaviour,
            progressHi: form.progress,
          }
          void run(() => {
            if (addCciNote(childCase.id, note)) setForm(blank)
          })
        }}
      >
        {t('cci.add')}
      </Button>
    </BusyForm>
  )
}

const VISIT_KINDS: VisitKind[] = ['home', 'institution', 'office', 'phone']
const SCHOOLING: Schooling[] = ['attending', 'training', 'completed', 'dropped_out']
const LIVING: LivingWith[] = ['family', 'institution', 'fit_person', 'not_found']

/** One dated visit. Earlier visits stay on the file; this form only adds the next one. */
export function FollowUpForm({ childCase }: { childCase: ChildCase }) {
  const { t } = useTranslation()
  const { locale, settings, addVisit, notify } = useStore()
  const { busy, run } = useBusySubmit()
  const inCare = Boolean(livesIn(childCase))
  const [date, setDate] = useState(todayISO())
  const [kind, setKind] = useState<VisitKind>(inCare ? 'institution' : 'home')
  const [livingWith, setLivingWith] = useState<LivingWith>('')
  const [schooling, setSchooling] = useState<Schooling | ''>('')
  const [health, setHealth] = useState('')
  const [note, setNote] = useState('')
  const [again, setAgain] = useState(true)
  const [chosen, setChosen] = useState<string | null>(null)
  const [problem, setProblem] = useState('')
  const last = childCase.followUps[0]
  const planned = nextVisitOn(childCase, settings)
  // The schedule suggests the next visit until the officer picks a later date.
  const nextDate = chosen === null || (chosen && chosen <= date) ? visitAfter(childCase, date || todayISO(), settings) : chosen

  const stop = (key: string) => {
    setProblem(key)
    notify(key, 'danger')
  }

  function save() {
    if (!date) return stop('dcpu.needDate')
    const dateProblem = laterDateProblem(date, childCase.cwc?.orderDate || childCase.producedOn || childCase.rescueDate, 'visit')
    if (dateProblem) return stop(dateProblem)
    if (again && nextDate && nextDate <= date) return stop('errors.visitBefore')
    if (!livingWith) return stop('dcpu.needLiving')
    if (livingWith !== 'not_found' && !schooling) return stop('dcpu.needSchooling')
    if (!note.trim()) return stop('dcpu.needNote')
    if (again && !nextDate) return stop('dcpu.needNext')
    setProblem('')
    const text = note.trim()
    void run(() => {
      if (addVisit(childCase.id, { date, kind, livingWith, ...(schooling ? { schooling } : {}), health: health.trim(), note: text, noteHi: text, nextDate: again ? nextDate : '' })) {
        setNote('')
        setLivingWith('')
        setSchooling('')
        setHealth('')
        setChosen(null)
      }
    })
  }

  return (
    <BusyForm busy={busy} className="grid gap-3">
      <p className="text-sm text-slate-700">
        {last ? t('dcpu.last', { date: formatDate(last.date, locale) }) : t('dcpu.none')}
        {planned ? ` ${t(planned <= todayISO() ? 'dcpu.wasDue' : 'dcpu.planned', { date: formatDate(planned, locale) })}` : ''}
      </p>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label={`${t('dcpu.date')} *`}>
          <TextInput type="date" value={date} onChange={(event) => setDate(event.target.value)} />
        </Field>
        <Field label={t('dcpu.kind')}>
          <SelectInput value={kind} onChange={(event) => setKind(event.target.value as VisitKind)}>
            {VISIT_KINDS.map((item) => (
              <option key={item} value={item}>
                {t(`visitKind.${item}`)}
              </option>
            ))}
          </SelectInput>
        </Field>
        <Field label={`${t('dcpu.living')} *`}>
          <SelectInput value={livingWith} onChange={(event) => setLivingWith(event.target.value as LivingWith)}>
            <option value="">{t('common.select')}</option>
            {LIVING.map((item) => (
              <option key={item} value={item}>
                {t(`livingWith.${item}`)}
              </option>
            ))}
          </SelectInput>
        </Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={`${t('dcpu.schooling')} *`} hint={t('dcpu.schoolingHint')}>
          <SelectInput value={schooling} onChange={(event) => setSchooling(event.target.value as Schooling)}>
            <option value="">{t('common.select')}</option>
            {SCHOOLING.map((item) => (
              <option key={item} value={item}>{t(`dcpu.school.${item}`)}</option>
            ))}
          </SelectInput>
        </Field>
        <Field label={t('dcpu.health')}>
          <TextInput value={health} onChange={(event) => setHealth(event.target.value)} />
        </Field>
      </div>
      <Field label={`${t('dcpu.note')} *`}>
        <TextArea value={note} onChange={(event) => setNote(event.target.value)} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,14rem)] sm:items-end">
        <label className="flex min-h-10 items-center gap-3 font-semibold">
          <input type="checkbox" className="h-5 w-5" checked={again} onChange={(event) => setAgain(event.target.checked)} />
          {t('dcpu.again')}
        </label>
        {again ? (
          <Field label={`${t('dcpu.next')} *`}>
            <TextInput type="date" value={nextDate} onChange={(event) => setChosen(event.target.value)} />
          </Field>
        ) : null}
      </div>
      {again ? <p className="text-sm text-slate-600">{t('dcpu.schedule', { first: settings.visitDays, months: CLOSE_FOLLOW_UP_MONTHS, later: settings.visitDaysLater })}</p> : null}
      {problem ? <Notice tone="danger">{t(problem)}</Notice> : null}
      <Button className="justify-self-start" disabled={busy} onClick={save}>
        {t('dcpu.save')}
      </Button>
    </BusyForm>
  )
}

/** The Labour Commissioner writes to one office about this child. */
export function RecommendForm({ childCase }: { childCase: ChildCase }) {
  const { t } = useTranslation()
  const { recommend } = useStore()
  const { busy, run } = useBusySubmit()
  const [to, setTo] = useState<RecommendTo>('dcpu')
  const [text, setText] = useState('')
  return (
    <BusyForm busy={busy} className="grid gap-3">
      <Field label={t('recommend.to')}>
        <SelectInput value={to} onChange={(event) => setTo(event.target.value as RecommendTo)}>
          <option value="dcpu">{t('recommend.office.dcpu')}</option>
          <option value="labour">{t('recommend.office.labour')}</option>
        </SelectInput>
      </Field>
      <Field label={`${t('recommend.text')} *`}>
        <TextArea value={text} onChange={(event) => setText(event.target.value)} />
      </Field>
      <Button className="justify-self-start" disabled={busy || !text.trim()} onClick={() => void run(() => { if (recommend(childCase.id, to, text)) setText('') })}>
        {t('recommend.send')}
      </Button>
    </BusyForm>
  )
}

/** What the officer's office did about each open recommendation. */
export function AnswerForm({ childCase }: { childCase: ChildCase }) {
  const { t } = useTranslation()
  const { user, locale, answerRecommendation } = useStore()
  const { busy, run } = useBusySubmit()
  const [answers, setAnswers] = useState<Record<string, string>>({})
  if (!user) return null
  return (
    <BusyForm busy={busy} className="grid gap-3">
      {toAnswer(user, childCase).map((item) => (
        <div key={item.id} className="grid gap-2 rounded-xl border border-slate-200 p-3">
          <p className="text-sm font-semibold text-slate-600">{t('recommend.from', { date: formatDate(item.date, locale) })}</p>
          <p className="font-semibold">{item.text}</p>
          <Field label={`${t('recommend.answer')} *`}>
            <TextArea value={answers[item.id] ?? ''} onChange={(event) => setAnswers({ ...answers, [item.id]: event.target.value })} />
          </Field>
          <Button className="justify-self-start" disabled={busy || !answers[item.id]?.trim()} onClick={() => void run(() => { answerRecommendation(childCase.id, item.id, answers[item.id] ?? '') })}>
            {t('recommend.sendAnswer')}
          </Button>
        </div>
      ))}
    </BusyForm>
  )
}

export function CloseForm({ childCase }: { childCase: ChildCase }) {
  const { t } = useTranslation()
  const { closeCase, locale, settings } = useStore()
  const { busy, run } = useBusySubmit()
  const planned = nextVisitOn(childCase, settings)
  const open = childCase.recommendations.some((item) => !item.answer)
  const [reason, setReason] = useState<ClosureReason>('rehab_complete')
  const [note, setNote] = useState('')
  return (
    <BusyForm busy={busy} className="grid gap-3">
      <p className="text-sm text-slate-700">{t('closure.help')}</p>
      {planned ? <Notice tone="warn">{t('closure.visitPlanned', { date: formatDate(planned, locale) })}</Notice> : null}
      {open ? <Notice tone="warn">{t('closure.recommendationOpen')}</Notice> : null}
      {droppedOut(childCase) ? <Notice tone="warn">{t('closure.dropout')}</Notice> : null}
      <Field label={t('closure.reasonLabel')}>
        <SelectInput value={reason} onChange={(event) => setReason(event.target.value as ClosureReason)}>
          {CLOSURE_REASONS.map((item) => (
            <option key={item} value={item}>
              {t(`closure.reason.${item}`)}
            </option>
          ))}
        </SelectInput>
      </Field>
      <Field label={t('closure.note')}>
        <TextArea value={note} onChange={(event) => setNote(event.target.value)} />
      </Field>
      <Button className="justify-self-start" disabled={busy || !note.trim()} onClick={() => void run(() => { closeCase(childCase.id, reason, note) })}>
        {t('closure.confirm')}
      </Button>
    </BusyForm>
  )
}

export function CompensationForm({ childCase }: { childCase: ChildCase }) {
  const { t } = useTranslation()
  const { setCompensation } = useStore()
  const { busy, run } = useBusySubmit()
  const [status, setStatus] = useState<CompensationStatus>(childCase.compensationStatus)
  const [amount, setAmount] = useState(childCase.compensation ? String(childCase.compensation) : '')
  const [noticeNo, setNoticeNo] = useState(childCase.compensationNotice.no)
  const [noticeDate, setNoticeDate] = useState(childCase.compensationNotice.date || todayISO())
  const value = Number(amount || 0)
  const due = status !== 'not_due'
  // Today is only a suggestion: without a notice, no notice date is saved.
  const noticeOn = noticeNo.trim() || childCase.compensationNotice.date ? noticeDate : ''
  const unchanged =
    status === childCase.compensationStatus &&
    value === childCase.compensation &&
    noticeNo.trim() === childCase.compensationNotice.no &&
    noticeOn === childCase.compensationNotice.date
  return (
    <BusyForm busy={busy} className="grid gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t('compStatus.update')}>
          <SelectInput value={status} onChange={(event) => setStatus(event.target.value as CompensationStatus)}>
            {COMPENSATION_ORDER.map((item) => (
              <option key={item} value={item}>
                {t(`compStatus.${item}`)}
              </option>
            ))}
          </SelectInput>
        </Field>
        <Field label={`${t('compStatus.amount')}${due ? ' *' : ''}`}>
          <TextInput inputMode="numeric" value={amount} onChange={(event) => setAmount(event.target.value.replace(/\D/g, ''))} />
        </Field>
        {due ? (
          <>
            <Field label={t('compStatus.noticeNo')}>
              <TextInput value={noticeNo} onChange={(event) => setNoticeNo(event.target.value)} />
            </Field>
            <Field label={t('compStatus.noticeDate')}>
              <TextInput type="date" value={noticeDate} onChange={(event) => setNoticeDate(event.target.value)} />
            </Field>
          </>
        ) : null}
      </div>
      <Button
        className="justify-self-start"
        disabled={busy || unchanged || (due && !value)}
        onClick={() => void run(() => { setCompensation(childCase.id, status, value, { no: noticeNo.trim(), date: noticeOn }) })}
      >
        {t('compStatus.save')}
      </Button>
    </BusyForm>
  )
}

/** The FIR and the court case. The portal shows each as a form of its own; the phone shows both together. */
export function LegalForm({ childCase, part }: { childCase: ChildCase; part?: 'fir' | 'court' }) {
  const { t } = useTranslation()
  const { user, locale, setProsecution, addLegalEvent, saveLaw, saveFir, notify } = useStore()
  const { busy, run } = useBusySubmit()
  const [fir, setFir] = useState({ no: childCase.firNo, file: childCase.firFileName })
  const [law, setLaw] = useState({ sections: childCase.lawSections, other: childCase.otherLaws })
  const [stage, setStage] = useState<ProsecutionStage>(childCase.prosecutionStage)
  const blank = { title: '', detail: '', date: todayISO(), actId: childCase.acts[0] ?? 'clpra', fileName: '' }
  const [form, setForm] = useState(blank)
  useEffect(() => {
    setStage(childCase.prosecutionStage)
  }, [childCase.prosecutionStage])
  if (!user) return null
  return (
    <BusyForm busy={busy} className="grid gap-4">
      {part === 'fir' ? (
        <Fold title={t('legal.intake')} note={[childCase.employerName, pickText(locale, childCase.natureOfWork, childCase.natureOfWorkHi)].filter(Boolean).join(' · ')}>
          <DetailGrid
            rows={[
              [t('case.rescueDate'), [formatDate(childCase.rescueDate, locale), childCase.profile.rescueTime].filter(Boolean).join(' · ')],
              [t('case.place'), pickText(locale, childCase.rescuePlace, childCase.rescuePlaceHi)],
              [t('case.block'), placeName('block', childCase.blockId, locale) || t('common.none')],
              [t('case.station'), placeName('station', childCase.stationId, locale) || t('common.none')],
              [t('case.employer'), childCase.employerName || t('common.none')],
              [t('case.work'), pickText(locale, childCase.natureOfWork, childCase.natureOfWorkHi)],
              [t('case.agency'), agencyNames(childCase.rescueAgencies, t)],
              [t('case.acts'), acts.filter((act) => childCase.acts.includes(act.id)).map((act) => pickText(locale, act.name, act.nameHi)).join(', ') || t('common.none')],
              [t('form.remark'), childCase.profile.legalRemark || t('common.none')],
            ]}
          />
        </Fold>
      ) : null}
      {part !== 'court' ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={`${t('case.fir')} *`}>
              <TextInput value={fir.no} onChange={(event) => setFir({ ...fir, no: event.target.value })} />
            </Field>
            <FileField label={t('files.fir')} hint={t('files.hint')} action={t('files.choose')} value={fir.file} onPick={(file) => setFir({ ...fir, file })} />
            <Button
              className="justify-self-start"
              disabled={busy || !fir.no.trim() || (fir.no.trim() === childCase.firNo && fir.file === childCase.firFileName)}
              onClick={() => {
                void run(() => {
                  if (saveFir(childCase.id, fir.no, fir.file) && stage === 'not_started') setStage('fir')
                })
              }}
            >
              {t('legal.saveFir')}
            </Button>
          </div>
          <Fold title={t('form.sectionsTitle')} note={childCase.lawSections || t('common.notRecorded')}>
            <div className="grid gap-3 sm:grid-cols-2">
              <SectionsInput label={t('relief.ipc')} placeholder={t('form.ipcExample')} common={COMMON_PENAL} value={law.sections} onChange={(sections) => setLaw((now) => ({ ...now, sections }))} />
              <SectionsInput label={t('relief.otherLaws')} placeholder={t('form.otherExample')} common={COMMON_OTHER} value={law.other} onChange={(other) => setLaw((now) => ({ ...now, other }))} />
            </div>
            <Button
              className="justify-self-start"
              disabled={busy || (law.sections === childCase.lawSections && law.other === childCase.otherLaws)}
              onClick={() => void run(() => { saveLaw(childCase.id, law.sections.trim(), law.other.trim()) })}
            >
              {t('common.save')}
            </Button>
          </Fold>
        </>
      ) : null}
      {part !== 'fir' ? (
        <>
          {canUpdateProsecution(user, childCase) ? (
            <div className="flex flex-wrap items-end gap-3">
              <div className="min-w-56 flex-1">
                <Field label={t('prosecution.update')}>
                  <SelectInput value={stage} onChange={(event) => setStage(event.target.value as ProsecutionStage)}>
                    {PROSECUTION_ORDER.map((item) => (
                      <option key={item} value={item}>
                        {t(`prosecution.${item}`)}
                      </option>
                    ))}
                  </SelectInput>
                </Field>
              </div>
              <Button disabled={busy || stage === childCase.prosecutionStage} onClick={() => void run(() => { setProsecution(childCase.id, stage) })}>
                {t('step.saveStage')}
              </Button>
            </div>
          ) : null}
          <Fold title={t('legal.add')} open={!canUpdateProsecution(user, childCase)}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={`${t('legal.eventTitle')} *`}>
                <TextInput value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} />
              </Field>
              <Field label={t('legal.date')}>
                <TextInput type="date" value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} />
              </Field>
              <Field label={t('legal.act')}>
                <SelectInput value={form.actId} onChange={(event) => setForm({ ...form, actId: event.target.value })}>
                  {acts.map((act) => (
                    <option key={act.id} value={act.id}>
                      {pickText(locale, act.name, act.nameHi)}
                    </option>
                  ))}
                </SelectInput>
              </Field>
              <FileField label={t('legal.file')} hint={t('files.hint')} action={t('files.choose')} value={form.fileName} onPick={(fileName) => setForm({ ...form, fileName })} />
            </div>
            <Field label={t('legal.detail')}>
              <TextArea value={form.detail} onChange={(event) => setForm({ ...form, detail: event.target.value })} />
            </Field>
            <Button
              className="justify-self-start"
              disabled={busy || !form.title.trim()}
              onClick={() => {
                const title = form.title.trim()
                const detail = form.detail.trim()
                const dateProblem = form.date ? laterDateProblem(form.date, childCase.rescueDate, 'event') : null
                if (dateProblem) {
                  notify(dateProblem, 'danger')
                  return
                }
                void run(() => {
                  if (addLegalEvent(childCase.id, { ...form, title, titleHi: title, detail, detailHi: detail })) setForm(blank)
                })
              }}
            >
              {t('legal.save')}
            </Button>
          </Fold>
        </>
      ) : null}
    </BusyForm>
  )
}
