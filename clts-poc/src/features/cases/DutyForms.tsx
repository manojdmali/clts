// The forms an officer fills on a case. Each is a component of its own, so typed text survives when the case is saved elsewhere.

import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { acts, committeeLabel, districts, institutionById, institutionLabel, institutions } from '../../data/masters.ts'
import { homeAddress } from '../../lib/address.ts'
import { schemeGate } from '../../lib/eligibility.ts'
import { addDays, formatDate, hoursSince, pickText, todayISO } from '../../lib/format.ts'
import { schemeById } from '../../lib/schemes.ts'
import { COMPENSATION_SCHEME, CWC_OUTCOMES, finalOrderFor, sirProgress, type CwcOutcome } from '../../store/records.ts'
import { useStore } from '../../store/Store.tsx'
import type { ChildCase, ClosureReason, CompensationStatus, DbtStatus, LivingWith, ProsecutionStage, RecommendTo, RehabEntry, VisitKind } from '../../store/types.ts'
import { CLOSURE_REASONS, COMPENSATION_ORDER, PROSECUTION_ORDER } from '../../store/types.ts'
import { canRehab, canUpdateProsecution, lastCareNote, nextVisitOn, toAnswer } from '../../store/workflow.ts'
import { Fold, districtLabel } from '../../components/caseUi.tsx'
import { Button, DetailGrid, Field, FileField, Notice, SelectInput, TextArea, TextInput } from '../../components/ui.tsx'
import { ProductionPanel, SirPanel } from './RecordPanels.tsx'

export function VerifyForm({ childCase }: { childCase: ChildCase }) {
  const { t } = useTranslation()
  const store = useStore()
  const [returning, setReturning] = useState(false)
  const [reason, setReason] = useState('')
  const none = t('common.none')
  const facts = (
    <DetailGrid
      rows={[
        [t('case.dob'), `${formatDate(childCase.dob, store.locale)} · ${t('case.years', { age: childCase.age })}`],
        [t('case.guardian'), `${childCase.guardianName || none} (${t(`relation.${childCase.guardianRelation}`)})`],
        [t('profile.addressTitle'), homeAddress(childCase, t)],
        [t('case.phone'), childCase.guardianPhone || (childCase.profile.noPhone ? t('form.noPhone') : none)],
        [t('case.rescueDate'), formatDate(childCase.rescueDate, store.locale)],
        [t('case.place'), pickText(store.locale, childCase.rescuePlace, childCase.rescuePlaceHi)],
        [t('case.employer'), childCase.employerName || none],
        [t('case.work'), pickText(store.locale, childCase.natureOfWork, childCase.natureOfWorkHi)],
        [t('case.acts'), acts.filter((act) => childCase.acts.includes(act.id)).map((act) => pickText(store.locale, act.name, act.nameHi)).join(', ') || none],
        [t('case.fir'), childCase.firNo || none],
        [t('files.memo'), childCase.memoFileName || none],
        [t('form.referredTo'), `${committeeLabel(childCase.referral.districtId, store.locale)}${childCase.referral.date ? ` · ${formatDate(childCase.referral.date, store.locale)}` : ''}`],
      ]}
    />
  )
  if (!returning) {
    return (
      <div className="grid gap-3">
        <p className="text-sm text-slate-700">{t('case.verifyRead')}</p>
        {facts}
        <div className="flex flex-wrap gap-3">
          <Button onClick={() => store.verifyCase(childCase.id)}>{t('case.verify')}</Button>
          <Button variant="danger" onClick={() => setReturning(true)}>
            {t('case.return')}
          </Button>
        </div>
      </div>
    )
  }
  return (
    <div className="grid gap-3">
      {facts}
      <Field label={t('case.returnReason')}>
        <TextArea value={reason} onChange={(event) => setReason(event.target.value)} />
      </Field>
      <div className="flex flex-wrap gap-3">
        <Button variant="danger" disabled={!reason.trim()} onClick={() => store.returnCase(childCase.id, reason)}>
          {t('case.return')}
        </Button>
        <Button variant="secondary" onClick={() => setReturning(false)}>
          {t('common.cancel')}
        </Button>
      </div>
    </div>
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
    const living = cases.filter((row) => row.status !== 'closed' && row.cwc?.placement === 'cci' && row.cwc.institutionId === id).length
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

export function OrderForm({ childCase }: { childCase: ChildCase }) {
  const { t } = useTranslation()
  const store = useStore()
  const { locale } = store
  const navigate = useNavigate()
  const [note, setNote] = useState('')
  const [fit, setFit] = useState('')
  const [institution, setInstitution] = useState('')
  const [orderDate, setOrderDate] = useState(todayISO())
  const [outcome, setOutcome] = useState<CwcOutcome>('family')
  const [transferTo, setTransferTo] = useState('')
  const [problem, setProblem] = useState('')
  const [editing, setEditing] = useState({ production: false, sir: false })
  const producedHours = childCase.producedOn ? Math.round(hoursSince(childCase.rescueDate) - hoursSince(childCase.producedOn)) : null

  function submit() {
    // An open section holds text that this order would leave behind.
    if (editing.production || editing.sir) return setProblem('cwc.saveFirst')
    if (outcome !== 'transfer' && !childCase.producedOn) return setProblem('cwc.needProduced')
    if (!note.trim()) return setProblem('cwc.needNote')
    if (outcome === 'cci' && !institution) return setProblem('cwc.needInstitution')
    if (outcome === 'fit' && !fit.trim()) return setProblem('cwc.needFit')
    if (outcome === 'transfer' && !transferTo) return setProblem('cwc.needTransfer')
    if (!orderDate) return setProblem('cwc.needOrderDate')
    setProblem('')
    const text = note.trim()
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
  }

  return (
    <div className="grid gap-3">
      <p className="text-sm">
        {producedHours === null ? t('cwc.notProduced') : producedHours <= 24 ? t('cwc.within24') : t('cwc.late24', { hours: producedHours })}
      </p>
      <Fold title={t('step.do.production')} open={!childCase.producedOn} note={childCase.production.interimOrder ? t(`production.orders.${childCase.production.interimOrder}`) : t('common.notRecorded')}>
        <ProductionPanel childCase={childCase} onEditing={(on) => setEditing((current) => ({ ...current, production: on }))} />
      </Fold>
      <Fold title={t('cwc.sir')} note={t('sir.progress', sirProgress(childCase.sir))}>
        <SirPanel childCase={childCase} onEditing={(on) => setEditing((current) => ({ ...current, sir: on }))} />
      </Fold>
      <Field label={`${t('cwc.note')} *`}>
        <TextArea value={note} onChange={(event) => setNote(event.target.value)} />
      </Field>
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
      <Button className="justify-self-start" onClick={submit}>
        {t(outcome === 'transfer' ? 'cwc.passTransfer' : 'cwc.pass')}
      </Button>
    </div>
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
    <div className="grid gap-3">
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
        disabled={Object.keys(edits).length === 0}
        onClick={() => {
          if (saveRehab(childCase.id, mine.map((entry) => settled({ ...entry, ...edits[entry.schemeId] })))) setEdits({})
        }}
      >
        {t('converge.save')}
      </Button>
    </div>
  )
}

const CARE_FIELDS = ['education', 'health', 'counselling', 'behaviour', 'progress'] as const

export function CareForm({ childCase }: { childCase: ChildCase }) {
  const { t } = useTranslation()
  const { addCciNote, locale } = useStore()
  const last = lastCareNote(childCase)
  const blank = { education: '', health: '', counselling: '', behaviour: '', progress: '', fileName: '' }
  const [form, setForm] = useState(blank)
  return (
    <div className="grid gap-3">
      <p className="text-sm text-slate-700">{last ? t('work.lastNote', { date: formatDate(last, locale) }) : t('work.noNote')}</p>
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
        disabled={CARE_FIELDS.every((key) => !form[key].trim())}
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
          if (addCciNote(childCase.id, note)) setForm(blank)
        }}
      >
        {t('cci.add')}
      </Button>
    </div>
  )
}

const VISIT_KINDS: VisitKind[] = ['home', 'institution', 'office', 'phone']
const LIVING: LivingWith[] = ['family', 'institution', 'fit_person', 'not_found']

/** One dated visit. Earlier visits stay on the file; this form only adds the next one. */
export function FollowUpForm({ childCase }: { childCase: ChildCase }) {
  const { t } = useTranslation()
  const { locale, settings, addVisit } = useStore()
  const inCare = childCase.cwc?.placement === 'cci'
  const [date, setDate] = useState(todayISO())
  const [kind, setKind] = useState<VisitKind>(inCare ? 'institution' : 'home')
  const [livingWith, setLivingWith] = useState<LivingWith>('')
  const [note, setNote] = useState('')
  const [again, setAgain] = useState(true)
  const [nextDate, setNextDate] = useState(() => addDays(todayISO(), settings.visitDays))
  const [problem, setProblem] = useState('')
  const last = childCase.followUps[0]
  const planned = nextVisitOn(childCase)

  function changeDate(value: string) {
    setDate(value)
    // Keep the suggested next visit after this one.
    if (value && nextDate <= value) setNextDate(addDays(value, settings.visitDays))
  }

  function save() {
    // For now any date is accepted: it is not compared with today or with the committee's order.
    if (!date) return setProblem('dcpu.needDate')
    if (!livingWith) return setProblem('dcpu.needLiving')
    if (!note.trim()) return setProblem('dcpu.needNote')
    if (again && !nextDate) return setProblem('dcpu.needNext')
    setProblem('')
    const text = note.trim()
    if (addVisit(childCase.id, { date, kind, livingWith, note: text, noteHi: text, nextDate: again ? nextDate : '' })) {
      setNote('')
      setLivingWith('')
    }
  }

  return (
    <div className="grid gap-3">
      <p className="text-sm text-slate-700">
        {last ? t('dcpu.last', { date: formatDate(last.date, locale) }) : t('dcpu.none')}
        {planned ? ` ${t(planned <= todayISO() ? 'dcpu.wasDue' : 'dcpu.planned', { date: formatDate(planned, locale) })}` : ''}
      </p>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label={`${t('dcpu.date')} *`}>
          <TextInput type="date" value={date} onChange={(event) => changeDate(event.target.value)} />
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
            <TextInput type="date" value={nextDate} onChange={(event) => setNextDate(event.target.value)} />
          </Field>
        ) : null}
      </div>
      {problem ? <Notice tone="danger">{t(problem)}</Notice> : null}
      <Button className="justify-self-start" onClick={save}>
        {t('dcpu.save')}
      </Button>
    </div>
  )
}

/** The Labour Commissioner writes to one office about this child. */
export function RecommendForm({ childCase }: { childCase: ChildCase }) {
  const { t } = useTranslation()
  const { recommend } = useStore()
  const [to, setTo] = useState<RecommendTo>('dcpu')
  const [text, setText] = useState('')
  return (
    <div className="grid gap-3">
      <Field label={t('recommend.to')}>
        <SelectInput value={to} onChange={(event) => setTo(event.target.value as RecommendTo)}>
          <option value="dcpu">{t('recommend.office.dcpu')}</option>
          <option value="labour">{t('recommend.office.labour')}</option>
        </SelectInput>
      </Field>
      <Field label={`${t('recommend.text')} *`}>
        <TextArea value={text} onChange={(event) => setText(event.target.value)} />
      </Field>
      <Button className="justify-self-start" disabled={!text.trim()} onClick={() => recommend(childCase.id, to, text) && setText('')}>
        {t('recommend.send')}
      </Button>
    </div>
  )
}

/** What the officer's office did about each open recommendation. */
export function AnswerForm({ childCase }: { childCase: ChildCase }) {
  const { t } = useTranslation()
  const { user, locale, answerRecommendation } = useStore()
  const [answers, setAnswers] = useState<Record<string, string>>({})
  if (!user) return null
  return (
    <div className="grid gap-3">
      {toAnswer(user, childCase).map((item) => (
        <div key={item.id} className="grid gap-2 rounded-xl border border-slate-200 p-3">
          <p className="text-sm font-semibold text-slate-600">{t('recommend.from', { date: formatDate(item.date, locale) })}</p>
          <p className="font-semibold">{item.text}</p>
          <Field label={`${t('recommend.answer')} *`}>
            <TextArea value={answers[item.id] ?? ''} onChange={(event) => setAnswers({ ...answers, [item.id]: event.target.value })} />
          </Field>
          <Button className="justify-self-start" disabled={!answers[item.id]?.trim()} onClick={() => answerRecommendation(childCase.id, item.id, answers[item.id] ?? '')}>
            {t('recommend.sendAnswer')}
          </Button>
        </div>
      ))}
    </div>
  )
}

export function CloseForm({ childCase }: { childCase: ChildCase }) {
  const { t } = useTranslation()
  const { closeCase, locale } = useStore()
  const planned = nextVisitOn(childCase)
  const open = childCase.recommendations.some((item) => !item.answer)
  const [reason, setReason] = useState<ClosureReason>('rehab_complete')
  const [note, setNote] = useState('')
  return (
    <div className="grid gap-3">
      <p className="text-sm text-slate-700">{t('closure.help')}</p>
      {planned ? <Notice tone="warn">{t('closure.visitPlanned', { date: formatDate(planned, locale) })}</Notice> : null}
      {open ? <Notice tone="warn">{t('closure.recommendationOpen')}</Notice> : null}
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
      <Button className="justify-self-start" disabled={!note.trim()} onClick={() => closeCase(childCase.id, reason, note)}>
        {t('closure.confirm')}
      </Button>
    </div>
  )
}

export function CompensationForm({ childCase }: { childCase: ChildCase }) {
  const { t } = useTranslation()
  const { setCompensation } = useStore()
  const [status, setStatus] = useState<CompensationStatus>(childCase.compensationStatus)
  const [amount, setAmount] = useState(childCase.compensation ? String(childCase.compensation) : '')
  const [noticeNo, setNoticeNo] = useState(childCase.compensationNotice.no)
  const [noticeDate, setNoticeDate] = useState(childCase.compensationNotice.date)
  const value = Number(amount || 0)
  const due = status !== 'not_due'
  const unchanged =
    status === childCase.compensationStatus &&
    value === childCase.compensation &&
    noticeNo.trim() === childCase.compensationNotice.no &&
    noticeDate === childCase.compensationNotice.date
  return (
    <div className="grid gap-3">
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
        disabled={unchanged || (due && !value)}
        onClick={() => setCompensation(childCase.id, status, value, { no: noticeNo.trim(), date: noticeDate })}
      >
        {t('compStatus.save')}
      </Button>
    </div>
  )
}

export function LegalForm({ childCase }: { childCase: ChildCase }) {
  const { t } = useTranslation()
  const { user, locale, setProsecution, addLegalEvent, saveLaw } = useStore()
  const [law, setLaw] = useState({ sections: childCase.lawSections, other: childCase.otherLaws })
  const [stage, setStage] = useState<ProsecutionStage>(childCase.prosecutionStage)
  const blank = { title: '', detail: '', date: todayISO(), actId: childCase.acts[0] ?? 'clpra', fileName: '' }
  const [form, setForm] = useState(blank)
  if (!user) return null
  return (
    <div className="grid gap-4">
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
          <Button disabled={stage === childCase.prosecutionStage} onClick={() => setProsecution(childCase.id, stage)}>
            {t('step.saveStage')}
          </Button>
        </div>
      ) : null}
      <Fold title={t('form.sectionsTitle')} note={childCase.lawSections || t('common.notRecorded')}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t('relief.ipc')}>
            <TextInput value={law.sections} onChange={(event) => setLaw({ ...law, sections: event.target.value })} />
          </Field>
          <Field label={t('relief.otherLaws')}>
            <TextInput value={law.other} onChange={(event) => setLaw({ ...law, other: event.target.value })} />
          </Field>
        </div>
        <Button
          className="justify-self-start"
          disabled={law.sections === childCase.lawSections && law.other === childCase.otherLaws}
          onClick={() => saveLaw(childCase.id, law.sections.trim(), law.other.trim())}
        >
          {t('common.save')}
        </Button>
      </Fold>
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
          disabled={!form.title.trim()}
          onClick={() => {
            const title = form.title.trim()
            const detail = form.detail.trim()
            if (addLegalEvent(childCase.id, { ...form, title, titleHi: title, detail, detailHi: detail })) setForm(blank)
          }}
        >
          {t('legal.save')}
        </Button>
      </Fold>
    </div>
  )
}
