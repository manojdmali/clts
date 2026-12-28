// Registration in four steps and a last check. Every step is saved as a draft, and errors show beside the field.

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { QRCodeSVG } from 'qrcode.react'
import { ArrowLeft, ArrowRight, Check, Link2, Printer, ScanLine, Search } from 'lucide-react'
import { acts, committeeLabel, districts, placeId, placeName } from '../../data/masters.ts'
import { BANK_ACCOUNT, RESCUE_MEMO, agencies, castes, memoScan, religions } from '../../data/memoScan.ts'
import { COMMON_OTHER, COMMON_PENAL } from '../../data/lawSections.ts'
import { BirthDateInput } from '../../components/BirthDateInput.tsx'
import { MultiPills, Pills } from '../../components/Pills.tsx'
import { COMMON_WORK } from '../../data/commonWork.ts'
import { SectionsInput } from '../../components/SectionsInput.tsx'
import { registrationDateProblem } from '../../lib/dates.ts'
import { ageFromDob, formatDate, formatMoney, pickText, timeNow, todayISO } from '../../lib/format.ts'
import { publicUrl } from '../../lib/publicUrl.ts'
import { autoEarlier, findEarlier } from '../../lib/repeat.ts'
import { useStore } from '../../store/Store.tsx'
import { canEditRegistration, canViewCase, isProvisional } from '../../store/workflow.ts'
import type { ChildCase, ChildProfile, EducationLevel, Gender, Relation, RescueAgency } from '../../store/types.ts'
import { EDUCATION_LEVELS, PHOTO_REASONS, blankProfile } from '../../store/records.ts'
import { Fold, districtLabel } from '../../components/caseUi.tsx'
import { Button, Field, FileField, Notice, SelectInput, TextArea, TextInput } from '../../components/ui.tsx'
import { BusyForm, useBusySubmit } from '../../components/BusyForm.tsx'
import { PhotoCapture, shrinkImage } from '../../components/PhotoCapture.tsx'

interface FormState {
  name: string
  dob: string
  age: string
  /** '' = not answered yet. */
  gender: Gender | ''
  religion: string
  caste: string
  aadhaarLast4: string
  rescueDate: string
  rescuePlace: string
  districtId: string
  /** The names as typed. The id is looked up when the form is saved. */
  block: string
  station: string
  employerName: string
  natureOfWork: string
  rescueAgencies: RescueAgency[]
  guardianName: string
  guardianRelation: Relation | ''
  guardianPhone: string
  familyIncome: string
  bankAccount: string
  ifsc: string
  firNo: string
  acts: string[]
  lawSections: string
  otherLaws: string
  referredOn: string
  photoFileName: string
  photoDataUrl: string
  memoFileName: string
  firFileName: string
  source: ChildCase['source']
  profile: ChildProfile
}

const STEPS = ['child', 'family', 'rescue', 'legal', 'check'] as const
type Step = (typeof STEPS)[number]
type Errors = Partial<Record<string, string>>

const relations: Relation[] = ['mother', 'father', 'guardian', 'relative']

/** An empty form. Only the officer's own district is filled in; nothing about the child is assumed. */
function blank(districtId: string): FormState {
  return {
    name: '',
    dob: '',
    age: '',
    gender: '',
    religion: '',
    caste: '',
    aadhaarLast4: '',
    // Most rescues are entered the same day, so today and the time now are filled in; the officer can change them.
    rescueDate: todayISO(),
    rescuePlace: '',
    districtId,
    block: '',
    station: '',
    employerName: '',
    natureOfWork: '',
    rescueAgencies: [],
    guardianName: '',
    guardianRelation: '',
    guardianPhone: '',
    familyIncome: '',
    bankAccount: '',
    ifsc: '',
    firNo: '',
    acts: ['clpra'],
    lawSections: '',
    otherLaws: '',
    referredOn: todayISO(),
    photoFileName: '',
    photoDataUrl: '',
    memoFileName: '',
    firFileName: '',
    source: 'manual',
    profile: { ...blankProfile(), rescueTime: timeNow() },
  }
}

function fromCase(existing: ChildCase, locale: 'en' | 'hi'): FormState {
  // In a draft, "unknown" means the question is still open, unless the officer chose Unknown.
  const answered = <V extends string>(value: V): V | '' => (existing.status === 'draft' && value === 'unknown' ? '' : value)
  return {
    name: pickText(locale, existing.name, existing.nameHi),
    dob: existing.dob,
    age: existing.age ? String(existing.age) : '',
    gender: answered(existing.gender),
    religion: existing.profile.saidUnknown.includes('religion') ? existing.religion : answered(existing.religion),
    caste: existing.profile.saidUnknown.includes('caste') ? existing.caste : answered(existing.caste),
    aadhaarLast4: existing.aadhaarLast4,
    // A draft with no date yet gets today; a sent record shows only what was recorded.
    rescueDate: existing.rescueDate || (existing.status === 'draft' ? todayISO() : ''),
    rescuePlace: pickText(locale, existing.rescuePlace, existing.rescuePlaceHi),
    districtId: existing.districtId,
    block: placeName('block', existing.blockId, locale),
    station: placeName('station', existing.stationId, locale),
    employerName: existing.employerName,
    natureOfWork: pickText(locale, existing.natureOfWork, existing.natureOfWorkHi),
    rescueAgencies: existing.rescueAgencies,
    guardianName: existing.guardianName,
    guardianRelation: answered(existing.guardianRelation),
    guardianPhone: existing.guardianPhone,
    familyIncome: existing.familyIncome == null ? '' : String(existing.familyIncome),
    bankAccount: existing.bankAccount,
    ifsc: existing.ifsc,
    firNo: existing.firNo,
    acts: existing.acts.length ? existing.acts : ['clpra'],
    lawSections: existing.lawSections,
    otherLaws: existing.otherLaws,
    referredOn: existing.referral.date || (existing.status === 'draft' ? todayISO() : ''),
    photoFileName: existing.photoFileName,
    photoDataUrl: existing.photoDataUrl,
    memoFileName: existing.memoFileName,
    firFileName: existing.firFileName,
    source: existing.source,
    profile: { ...existing.profile, dobAvailable: Boolean(existing.dob) || (existing.profile.dobAvailable && !existing.age) },
  }
}

function resolvedAge(form: FormState) {
  if (form.profile.dobAvailable) return form.dob ? Math.max(0, ageFromDob(form.dob)) : 0
  const age = Number(form.age)
  return Number.isFinite(age) ? age : 0
}

/** What is still wrong in one step: field name → message key. Dates are checked against each other and against today. */
function stepErrors(step: Step, form: FormState, cases: ChildCase[]): Errors {
  const errors: Errors = {}
  if (step === 'child') {
    const age = resolvedAge(form)
    if (!form.name.trim()) errors.name = 'errors.name'
    if (form.profile.dobAvailable) {
      if (!form.dob) errors.age = 'errors.dob'
      else {
        const problem = registrationDateProblem({ dob: form.dob, rescueDate: form.rescueDate })
        if (problem === 'errors.dobAfterRescue' || problem === 'errors.futureDate') errors.age = problem
      }
    } else if (age < 1 || age > 17) errors.age = 'errors.age'
    if (!form.gender) errors.gender = 'errors.gender'
    if (!form.religion) errors.religion = 'errors.religion'
    if (!form.caste) errors.caste = 'errors.caste'
    if (form.aadhaarLast4 && !/^\d{4}$/.test(form.aadhaarLast4)) errors.aadhaar = 'errors.aadhaar'
    if (!form.photoDataUrl && !form.photoFileName && !form.profile.photoReason) errors.photo = 'errors.photo'
    const earlier = form.profile.previousChildId.trim()
    if (earlier && !cases.some((item) => item.childId === earlier || item.profile.legacyId === earlier)) errors.previous = 'errors.previous'
  }
  if (step === 'rescue') {
    if (!form.rescueDate) errors.rescueDate = 'errors.rescueDate'
    else {
      const problem = registrationDateProblem({ dob: form.profile.dobAvailable ? form.dob : '', rescueDate: form.rescueDate, medicalOn: form.profile.medicalOn })
      if (problem === 'errors.futureDate' || problem === 'errors.dobAfterRescue') errors.rescueDate = problem
      if (problem === 'errors.medicalBeforeRescue') errors.medicalOn = problem
    }
    if (!form.districtId) errors.district = 'errors.district'
    if (!form.block.trim()) errors.block = 'errors.block'
    if (!form.rescuePlace.trim()) errors.place = 'errors.rescuePlace'
    if (!form.employerName.trim()) errors.employer = 'errors.employer'
    if (!form.natureOfWork.trim()) errors.work = 'errors.work'
    if (form.rescueAgencies.length === 0) errors.agency = 'errors.agency'
  }
  if (step === 'family') {
    if (!form.guardianName.trim()) errors.guardian = 'errors.guardian'
    if (!form.guardianRelation) errors.relation = 'errors.relation'
    if (!form.profile.noPhone && !/^\d{10}$/.test(form.guardianPhone)) errors.phone = 'errors.phone'
    if (!form.profile.village.trim()) errors.village = 'errors.village'
    if (!form.profile.homeDistrict.trim()) errors.homeDistrict = 'errors.homeDistrict'
    if (form.profile.pincode && !/^\d{6}$/.test(form.profile.pincode)) errors.pincode = 'errors.pincode'
    if (form.familyIncome && !/^\d+$/.test(form.familyIncome)) errors.income = 'errors.income'
  }
  if (step === 'legal') {
    if (form.acts.length === 0) errors.acts = 'errors.acts'
    if (!form.referredOn) errors.referredOn = 'errors.referredOn'
    else {
      const problem = registrationDateProblem({ rescueDate: form.rescueDate, referredOn: form.referredOn })
      if (problem) errors.referredOn = problem
    }
  }
  return errors
}

export function CaseForm() {
  const { t } = useTranslation()
  const { id } = useParams()
  const { user, cases } = useStore()
  const existing = cases.find((item) => item.id === id)
  // A labour enforcement officer registers children; the administrator may also open the form to demonstrate it.
  const allowed = user && (existing ? canEditRegistration(user, existing) || (user.role === 'admin' && existing.createdBy === user.id && !existing.locked) : !id && ['leo', 'admin'].includes(user.role))
  if (!allowed) return <Notice tone="warn">{t('common.notAllowed')}</Notice>
  return <Registration key={existing?.id ?? 'new'} existing={existing} />
}

function Registration({ existing }: { existing?: ChildCase }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { user, cases, locale, saveCase, notify } = useStore()
  const { busy, run } = useBusySubmit()
  const [params, setParams] = useSearchParams()
  const [form, setForm] = useState<FormState>(() => (existing ? fromCase(existing, locale) : blank(user?.districtId ?? '')))
  const [saved, setSaved] = useState(() => JSON.stringify(form))
  // The first save gives the form its own address: what was already checked comes along.
  const carried = useLocation().state as { attempted?: Step[]; notSame?: string[] } | null
  const [attempted, setAttempted] = useState<Step[]>(carried?.attempted ?? [])
  const [notSame, setNotSame] = useState<string[]>(carried?.notSame ?? [])
  const top = useRef<HTMLHeadingElement>(null)
  // Sent, and with the committee: details are completed or corrected without sending again.
  const provisional = Boolean(existing && isProvisional(existing))
  const correcting = existing?.status === 'registered' || provisional

  const problems = Object.fromEntries(STEPS.map((item) => [item, stepErrors(item, form, cases.filter((other) => other.id !== existing?.id))])) as Record<Step, Errors>
  const complete = (item: Step) => Object.keys(problems[item]).length === 0
  const [firstStep] = useState<Step>(() => (!existing ? 'child' : correcting && !provisional ? 'check' : (STEPS.find((item) => !complete(item)) ?? 'check')))
  const asked = params.get('step') as Step | null
  const step: Step = asked && STEPS.includes(asked) ? asked : firstStep
  const index = STEPS.indexOf(step)
  const errors = attempted.includes(step) ? problems[step] : {}
  const age = resolvedAge(form)

  // A new step starts at its heading, for the eye and for a screen reader.
  useEffect(() => {
    if (!asked) return
    top.current?.focus({ preventScroll: true })
    window.scrollTo({ top: 0 })
    // Back on a step with a missing answer: go straight to it.
    if (attempted.includes(step)) focusError()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asked])

  const matches = useMemo(
    () => findEarlier({ ...form, id: existing?.id, age: resolvedAge(form) }, cases).filter((item) => !notSame.includes(item.id)),
    [cases, existing?.id, form, notSame],
  )
  const linked = form.profile.previousChildId.trim()
  const [searched, setSearched] = useState(false)

  // The system flags a re-rescue and keeps the first Child ID. The officer does not have to decide the match.
  useEffect(() => {
    if (linked || existing?.locked || form.profile.repeatCleared) return
    if (existing && !['draft', 'registered'].includes(existing.status) && !provisional) return
    const earlier = autoEarlier({ ...form, id: existing?.id, age: resolvedAge(form) }, cases.filter((item) => !notSame.includes(item.id)))
    if (earlier) updateProfile({ previousChildId: earlier.childId })
    // The match follows the typed clues; linking writes the first Child ID onto the form.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cases, existing?.id, existing?.locked, existing?.status, form.aadhaarLast4, form.age, form.dob, form.guardianName, form.guardianPhone, form.name, form.profile.repeatCleared, form.rescueDate, linked, notSame, provisional])

  /** Looks again through every record, including those the officer had set aside. */
  function findRecord() {
    setNotSame([])
    updateProfile({ repeatCleared: false })
    setSearched(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const update = (patch: Partial<FormState>) => setForm((current) => ({ ...current, ...patch }))
  const updateProfile = (patch: Partial<ChildProfile>) => setForm((current) => ({ ...current, profile: { ...current.profile, ...patch } }))
  const show = (key: string) => (errors[key] ? t(errors[key]) : undefined)

  function fields() {
    // Text typed once serves both languages. An untouched record keeps the Hindi it already has.
    const both = (typed: string, en = '', hi = ''): [string, string] => (typed === pickText(locale, en, hi) && en ? [en, hi] : [typed.trim(), typed.trim()])
    const [name, nameHi] = both(form.name, existing?.name, existing?.nameHi)
    const [rescuePlace, rescuePlaceHi] = both(form.rescuePlace, existing?.rescuePlace, existing?.rescuePlaceHi)
    const [natureOfWork, natureOfWorkHi] = both(form.natureOfWork, existing?.natureOfWork, existing?.natureOfWorkHi)
    const { referredOn, block, station, ...rest } = form
    const earlier = cases.find((item) => linked && (item.childId === linked || item.profile.legacyId === linked))
    return {
      ...rest,
      name,
      nameHi,
      rescuePlace,
      rescuePlaceHi,
      natureOfWork,
      natureOfWorkHi,
      dob: form.profile.dobAvailable ? form.dob : '',
      age,
      gender: form.gender || ('unknown' as const),
      religion: form.religion || 'unknown',
      caste: form.caste || 'unknown',
      blockId: placeId('block', form.districtId, block),
      stationId: placeId('station', form.districtId, station),
      guardianRelation: form.guardianRelation || ('unknown' as const),
      guardianPhone: form.profile.noPhone ? '' : form.guardianPhone,
      familyIncome: form.familyIncome.trim() ? Number(form.familyIncome) : null,
      profile: {
        ...form.profile,
        previousChildId: form.profile.repeatCleared ? '' : (earlier?.childId ?? linked),
        saidUnknown: (['religion', 'caste'] as const).filter((key) => form[key] === 'unknown'),
        photoReason: form.photoDataUrl || form.photoFileName ? ('' as const) : form.profile.photoReason,
      },
      referral: { districtId: form.districtId, date: referredOn },
      // Recorded later: the location by the field app, production by the committee, the amount by the labour superintendent.
      geoLabel: existing?.geoLabel ?? '',
      geoLabelHi: existing?.geoLabelHi ?? '',
      lat: existing?.lat ?? 0,
      lng: existing?.lng ?? 0,
      producedOn: existing?.producedOn ?? '',
      compensation: existing?.compensation ?? 0,
    }
  }

  /** Saves what is typed. A registered record stays registered; anything else is a draft. */
  function keep() {
    const now = JSON.stringify(form)
    if (now === saved && existing) return existing.id
    const result = saveCase({ draft: !correcting, fields: fields() }, existing?.id)
    if (result) setSaved(now)
    return result?.id
  }

  function focusError() {
    setTimeout(() => document.querySelector<HTMLElement>('[data-invalid] :is(input:not([type=file]), select, button)')?.focus(), 50)
  }

  function go(next: Step, check: boolean) {
    if (check) setAttempted((current) => [...new Set([...current, step])])
    const blocked = check && !complete(step)
    // A record that is already registered is only saved when the step is right.
    if (!form.name.trim() || (correcting && !provisional && !complete(step))) {
      setAttempted((current) => [...new Set([...current, form.name.trim() ? step : ('child' as const)])])
      if (step !== 'child' && !form.name.trim()) setParams({ step: 'child' })
      notify('common.required', 'danger')
      return focusError()
    }
    void run(() => {
      const savedId = keep()
      if (!savedId) return
      const target = blocked ? step : next
      if (!existing) navigate(`/app/cases/${savedId}/edit?step=${target}`, { replace: true, state: { attempted: blocked ? [step] : [], notSame } })
      else setParams({ step: target })
      if (blocked) {
        notify('common.required', 'danger')
        focusError()
      }
    })
  }

  function finish(mode: 'draft' | 'register' | 'send') {
    if (mode === 'draft') {
      if (!form.name.trim()) {
        setAttempted(['child'])
        setParams({ step: 'child' })
        notify('common.required', 'danger')
        return focusError()
      }
      void run(() => {
        const savedId = keep()
        if (savedId) navigate(`/app/cases/${savedId}`)
      })
      return
    }
    // What is known so far is saved: the 24 hours do not wait for a missing detail.
    if (provisional) {
      if (!form.name.trim()) {
        notify('common.required', 'danger')
        return
      }
      void run(() => {
        if (keep()) navigate(`/app/cases/${existing!.id}`)
      })
      return
    }
    const wrong = STEPS.find((item) => !complete(item))
    if (wrong) {
      setAttempted([...STEPS])
      setParams({ step: wrong })
      notify('common.required', 'danger')
      return focusError()
    }
    void run(() => {
      const result = saveCase({ draft: false, send: mode === 'send', fields: fields() }, existing?.id)
      if (result) navigate(`/app/cases/${result.id}`)
    })
  }

  async function loadSamplePhoto() {
    const response = await fetch(publicUrl(form.gender === 'male' ? '/demo-child-male.jpg' : '/demo-child-female.jpg'))
    update({ photoFileName: 'sample-photo.jpg', photoDataUrl: await shrinkImage(await response.blob()) })
  }

  function scanMemo() {
    const { referredOn, village, homeDistrict, blockId, stationId, ...memo } = memoScan
    update({
      ...memo,
      block: placeName('block', blockId, locale),
      station: placeName('station', stationId, locale),
      name: pickText(locale, memo.name, memo.nameHi),
      rescuePlace: pickText(locale, memo.rescuePlace, memo.rescuePlaceHi),
      natureOfWork: pickText(locale, memo.natureOfWork, memo.natureOfWorkHi),
      age: String(memo.age),
      familyIncome: String(memo.familyIncome),
      referredOn,
      profile: { ...form.profile, dobAvailable: true, village, homeDistrict },
      // The memo never moves a case out of the officer's own district.
      ...(user?.districtId && user.districtId !== memo.districtId ? { districtId: user.districtId, block: '', station: '' } : {}),
    })
  }

  if (!user) return null
  const committee = form.districtId ? committeeLabel(form.districtId, locale) : t('form.committeeLater')
  const maySend = user.role === 'leo' && !provisional

  return (
    <BusyForm busy={busy} className="compact-form mx-auto grid w-full max-w-6xl gap-2.5">
      <header className="grid items-center gap-x-5 gap-y-2 xl:grid-cols-[13rem_minmax(0,1fr)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-xl leading-tight font-bold">{correcting ? t('form.editTitle') : t('form.title')}</h1>
            {existing ? <p className="font-mono text-xs text-slate-600">{existing.childId}</p> : <p className="text-xs text-slate-600">{t('form.lede')}</p>}
          </div>
          {RESCUE_MEMO && step === 'child' && !correcting ? (
            <Button variant="secondary" className="rounded-lg" onClick={scanMemo}>
              <ScanLine size={16} aria-hidden /> {t('form.scan')}
            </Button>
          ) : null}
        </div>
        <ol className="no-print grid grid-cols-2 gap-1.5 sm:grid-cols-5 xl:grid-cols-[1fr_1fr_1fr_1.4fr_1.1fr]" aria-label={t('form.progress')}>
          {STEPS.map((item, position) => {
            // Ticked in order: a later step filled in by default is not done before the officer gets there.
            const done = item !== 'check' && STEPS.slice(0, position + 1).every(complete)
            const wrong = attempted.includes(item) && !complete(item)
            return (
              <li key={item}>
                <button
                  type="button"
                  aria-current={item === step ? 'step' : undefined}
                  onClick={() => item !== step && go(item, false)}
                  className={`grid w-full cursor-pointer gap-1 rounded-lg p-1.5 text-left text-xs leading-tight sm:text-[13px] ${item === step ? 'bg-white font-bold shadow-sm' : 'font-semibold text-slate-700 hover:bg-white'}`}
                >
                  <span aria-hidden className={`h-1.5 rounded-full ${item === step ? 'bg-amber-400' : wrong ? 'bg-red-600' : done ? 'bg-brand-700' : 'bg-slate-300'}`} />
                  <span className="flex items-start gap-1">
                    {done ? <Check size={14} aria-hidden className="mt-0.5 hidden shrink-0 text-brand-700 sm:block" /> : null}
                    <span>
                      {item === 'check' ? '' : `${position + 1}. `}
                      {t(`form.steps.${item}`)}
                      {done ? <span className="sr-only"> ({t('step.phaseDone')})</span> : null}
                    </span>
                  </span>
                </button>
              </li>
            )
          })}
        </ol>
      </header>

      {existing?.returnReason ? <Notice tone="warn">{t('common.returned', { reason: existing.returnReason })}</Notice> : null}

      <section className="grid gap-3.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm" aria-labelledby="step-title">
        <div className="flex flex-wrap items-baseline gap-x-3">
          <h2 id="step-title" ref={top} tabIndex={-1} className="text-lg font-bold outline-none">
            {t(`form.steps.${step}`)}
          </h2>
          <p className="text-sm text-slate-600">{t(`form.hints.${step}`)}</p>
        </div>

        {RESCUE_MEMO && form.source === 'memo_scan' && (step === 'child' || step === 'check') ? <Notice tone="ok">{t('form.scanHelp')}</Notice> : null}

        {step === 'child' || step === 'family' || step === 'check' ? (
          <RepeatRescue
            matches={matches}
            linked={linked}
            rescueDate={form.rescueDate}
            onLink={(childId) => updateProfile({ previousChildId: childId, repeatCleared: !childId })}
          />
        ) : null}

        {step === 'child' ? (
          <>
            <div className="grid items-start gap-5 md:grid-cols-[minmax(0,1fr)_11rem]">
              <div className="grid gap-x-4 gap-y-3.5 grid-cols-2 xl:grid-cols-12">
                <div className="col-span-2 xl:col-span-5">
                  <Field label={`${t('case.name')} *`} error={show('name')} hint={t('form.oneLanguage')}>
                    <TextInput autoComplete="off" value={form.name} onChange={(event) => update({ name: event.target.value })} />
                  </Field>
                </div>
                <div className="grid content-start gap-0.5 col-span-2 xl:col-span-7">
                  {form.profile.dobAvailable ? (
                    <div className="grid items-end gap-2 sm:grid-cols-[minmax(0,1fr)_5.5rem]">
                      <BirthDateInput label={`${t('case.dob')} *`} error={show('age')} value={form.dob} onChange={(dob) => update({ dob })} />
                      <Field label={t('case.age')}>
                        <TextInput readOnly tabIndex={-1} value={form.dob ? t('case.years', { age }) : ''} placeholder={t('form.ageAuto')} />
                      </Field>
                    </div>
                  ) : (
                    <Field label={`${t('profile.ageAssessed')} *`} error={show('age')}>
                      <TextInput inputMode="numeric" maxLength={2} value={form.age} onChange={(event) => update({ age: event.target.value.replace(/\D/g, '') })} />
                    </Field>
                  )}
                  <button
                    type="button"
                    className="min-h-7 cursor-pointer justify-self-start text-sm font-semibold text-brand-800 underline underline-offset-2"
                    onClick={() => updateProfile({ dobAvailable: !form.profile.dobAvailable })}
                  >
                    {form.profile.dobAvailable ? t('form.dobUnknown') : t('form.dobKnown')}
                  </button>
                </div>
                <div className="col-span-2 xl:col-span-5">
                  <Pills label={`${t('case.gender')} *`} error={show('gender')} value={form.gender} options={['female', 'male', 'other']} text={(item) => t(`gender.${item}`)} onChange={(value) => update({ gender: value as Gender })} />
                </div>
                <div className="col-span-2 xl:col-span-7">
                  <Pills label={`${t('case.religion')} *`} error={show('religion')} value={form.religion} options={[...religions, 'unknown']} text={(item) => t(`religion.${item}`)} onChange={(religion) => update({ religion })} />
                </div>
                <div className="col-span-2 xl:col-span-12">
                  <Pills label={`${t('case.caste')} *`} error={show('caste')} value={form.caste} options={[...castes, 'unknown']} text={(item) => t(`caste.${item}`)} onChange={(caste) => update({ caste })} />
                </div>
                <div className="xl:col-span-4">
                  <Field label={t('profile.casteName')}>
                    <TextInput value={form.profile.casteName} onChange={(event) => updateProfile({ casteName: event.target.value })} />
                  </Field>
                </div>
                <div className="xl:col-span-4">
                  <Field label={t('profile.education')}>
                    <SelectInput value={form.profile.education} onChange={(event) => updateProfile({ education: event.target.value as EducationLevel })}>
                      {EDUCATION_LEVELS.map((item) => (
                        <option key={item} value={item}>
                          {t(`education.${item}`)}
                        </option>
                      ))}
                    </SelectInput>
                  </Field>
                </div>
                <div className="col-span-2 xl:col-span-4">
                  <Field label={t('case.aadhaar')} hint={t('form.aadhaarOptional')} error={show('aadhaar')}>
                    <TextInput inputMode="numeric" maxLength={4} value={form.aadhaarLast4} onChange={(event) => update({ aadhaarLast4: event.target.value.replace(/\D/g, '') })} />
                  </Field>
                </div>
              </div>
              <div className="grid gap-2">
                <PhotoCapture
                  dataUrl={form.photoDataUrl}
                  fileName={form.photoFileName}
                  childName={form.name}
                  onChange={({ dataUrl, fileName }) => update({ photoDataUrl: dataUrl, photoFileName: fileName })}
                  onSample={() => void loadSamplePhoto()}
                />
                {!form.photoDataUrl && !form.photoFileName ? (
                  <Field label={t('form.noPhoto')} error={show('photo')}>
                    <Choice value={form.profile.photoReason} options={form.profile.photoReason === 'older' ? [...PHOTO_REASONS, 'older'] : PHOTO_REASONS} text={(item) => t(`form.photoReason.${item}`)} onChange={(value) => updateProfile({ photoReason: value as ChildProfile['photoReason'] })} />
                  </Field>
                ) : null}
              </div>
            </div>
            <Fold title={t('form.more')} note={t('form.moreChild')} open={Boolean(show('previous'))} oneLine>
              <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
                <div className="grid content-start gap-1">
                  <Field label={t('profile.previous')} hint={t('form.previousHint')} error={show('previous')}>
                    <TextInput readOnly className="font-mono" value={linked} />
                  </Field>
                  <Button variant="secondary" className="justify-self-start rounded-lg" disabled={!form.name.trim() || Boolean(linked)} onClick={findRecord}>
                    <Search size={16} aria-hidden /> {t('form.findEarlier')}
                  </Button>
                  {searched && !linked && matches.length === 0 ? (
                    <p role="status" className="text-sm font-semibold">
                      {t('form.noEarlier')}
                    </p>
                  ) : null}
                </div>
              </div>
            </Fold>
          </>
        ) : null}

        {step === 'family' ? (
          <>
            <div className="grid gap-x-4 gap-y-3.5 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
              <Field label={`${t('case.guardian')} *`} error={show('guardian')}>
                <TextInput value={form.guardianName} onChange={(event) => update({ guardianName: event.target.value })} />
              </Field>
              <Pills label={`${t('case.relation')} *`} error={show('relation')} value={form.guardianRelation} options={relations} text={(item) => t(`relation.${item}`)} onChange={(value) => update({ guardianRelation: value as Relation })} />
              <div className="grid content-start gap-1">
                <Field label={form.profile.noPhone ? t('case.phone') : `${t('case.phone')} *`} error={show('phone')}>
                  <TextInput
                    inputMode="numeric"
                    maxLength={10}
                    disabled={form.profile.noPhone}
                    placeholder={form.profile.noPhone ? t('form.noPhoneShort') : undefined}
                    value={form.profile.noPhone ? '' : form.guardianPhone}
                    onChange={(event) => update({ guardianPhone: event.target.value.replace(/\D/g, '') })}
                  />
                </Field>
                <label className="flex min-h-8 cursor-pointer items-center gap-2 text-sm font-semibold">
                  <input type="checkbox" className="h-4 w-4" checked={form.profile.noPhone} onChange={(event) => updateProfile({ noPhone: event.target.checked })} />
                  {t('form.noPhone')}
                </label>
              </div>
            </div>
            <fieldset className="grid gap-x-4 gap-y-3 rounded-xl border border-slate-200 p-3 pt-1.5 sm:grid-cols-2 xl:grid-cols-[3fr_2fr_2fr_1.5fr_1.2fr]">
              <legend className="px-1 text-sm font-bold">{t('profile.addressTitle')}</legend>
              <Field label={`${t('profile.village')} *`} error={show('village')}>
                <TextInput value={form.profile.village} onChange={(event) => updateProfile({ village: event.target.value })} />
              </Field>
              <Field label={t('profile.panchayat')}>
                <TextInput value={form.profile.panchayat} onChange={(event) => updateProfile({ panchayat: event.target.value })} />
              </Field>
              <Field label={`${t('profile.homeDistrict')} *`} error={show('homeDistrict')}>
                <TextInput list="home-districts" value={form.profile.homeDistrict} onChange={(event) => updateProfile({ homeDistrict: event.target.value })} />
              </Field>
              <datalist id="home-districts">
                {districts.map((item) => <option key={item.id} value={pickText(locale, item.name, item.nameHi)} />)}
              </datalist>
              <div className="grid grid-cols-2 gap-x-4 xl:contents">
                <Field label={t('profile.homeState')}>
                  <TextInput value={form.profile.homeState} onChange={(event) => updateProfile({ homeState: event.target.value })} />
                </Field>
                <Field label={t('profile.pincode')} error={show('pincode')}>
                  <TextInput inputMode="numeric" maxLength={6} value={form.profile.pincode} onChange={(event) => updateProfile({ pincode: event.target.value.replace(/\D/g, '') })} />
                </Field>
              </div>
            </fieldset>
            <Fold title={t('form.more')} note={t('form.moreFamily')} open={Boolean(show('income'))} oneLine>
              <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2 xl:grid-cols-5">
                <Field label={t('profile.father')}>
                  <TextInput value={form.profile.fatherName} onChange={(event) => updateProfile({ fatherName: event.target.value })} />
                </Field>
                <Field label={t('profile.mother')}>
                  <TextInput value={form.profile.motherName} onChange={(event) => updateProfile({ motherName: event.target.value })} />
                </Field>
                <Field label={t('case.income')} hint={t('form.incomeHint')} error={show('income')}>
                  <TextInput inputMode="numeric" value={form.familyIncome} onChange={(event) => update({ familyIncome: event.target.value.trim() })} />
                </Field>
                {BANK_ACCOUNT ? (
                  <>
                    <Field label={t('case.bank')}>
                      <TextInput value={form.bankAccount} onChange={(event) => update({ bankAccount: event.target.value })} />
                    </Field>
                    <Field label={t('case.ifsc')}>
                      <TextInput value={form.ifsc} onChange={(event) => update({ ifsc: event.target.value.toUpperCase() })} />
                    </Field>
                  </>
                ) : null}
              </div>
            </Fold>
          </>
        ) : null}

        {step === 'rescue' ? (
          <>
            <div className="grid gap-x-4 gap-y-3.5 sm:grid-cols-2 xl:grid-cols-3">
              <div className="grid grid-cols-2 items-start gap-2">
                <Field label={`${t('case.rescueDate')} *`} error={show('rescueDate')}>
                  <TextInput type="date" value={form.rescueDate} onChange={(event) => update({ rescueDate: event.target.value })} />
                </Field>
                <Field label={t('profile.rescueTime')}>
                  <TextInput type="time" value={form.profile.rescueTime} onChange={(event) => updateProfile({ rescueTime: event.target.value })} />
                </Field>
              </div>
              <div className="xl:col-span-2">
                <MultiPills label={`${t('case.agency')} *`} hint={t('form.chooseAll')} error={show('agency')} value={form.rescueAgencies} options={agencies} text={(item) => t(`agency.${item}`)} onChange={(rescueAgencies) => update({ rescueAgencies })} />
              </div>
              <Field label={`${t('case.place')} *`} error={show('place')}>
                <TextInput value={form.rescuePlace} onChange={(event) => update({ rescuePlace: event.target.value })} />
              </Field>
              {user.districtId ? null : (
                <Field label={`${t('case.district')} *`} error={show('district')}>
                  <SelectInput value={form.districtId} onChange={(event) => update({ districtId: event.target.value, block: '', station: '' })}>
                    <option value="">{t('common.select')}</option>
                    {districts.map((item) => (
                      <option key={item.id} value={item.id}>
                        {pickText(locale, item.name, item.nameHi)}
                      </option>
                    ))}
                  </SelectInput>
                </Field>
              )}
              <Field label={`${t('case.block')} *`} hint={correcting ? undefined : t('form.blockHint')} error={show('block')}>
                <TextInput value={form.block} onChange={(event) => update({ block: event.target.value })} />
              </Field>
              <Field label={t('case.station')}>
                <TextInput value={form.station} onChange={(event) => update({ station: event.target.value })} />
              </Field>
              <Field label={`${t('case.employer')} *`} error={show('employer')}>
                <TextInput value={form.employerName} onChange={(event) => update({ employerName: event.target.value })} />
              </Field>
              <Field label={`${t('case.work')} *`} error={show('work')}>
                <TextInput list="common-work" value={form.natureOfWork} onChange={(event) => update({ natureOfWork: event.target.value })} />
              </Field>
              <datalist id="common-work">
                {COMMON_WORK.map((item) => <option key={item.en} value={pickText(locale, item.en, item.hi)} />)}
              </datalist>
              <Field label={t('profile.medicalOn')} error={show('medicalOn')}>
                <TextInput type="date" value={form.profile.medicalOn} onChange={(event) => updateProfile({ medicalOn: event.target.value })} />
              </Field>
              <Field label={t('profile.medicalNote')}>
                <TextInput value={form.profile.medicalNote} onChange={(event) => updateProfile({ medicalNote: event.target.value })} />
              </Field>
              {RESCUE_MEMO ? <FileField label={t('files.memo')} hint={t('files.hint')} action={t('files.choose')} value={form.memoFileName} onPick={(memoFileName) => update({ memoFileName })} /> : null}
            </div>
            {existing?.lat ? (
              <p className="text-sm text-slate-600">
                {t('case.geo')}: {existing.lat.toFixed(3)}, {existing.lng.toFixed(3)}
              </p>
            ) : null}
          </>
        ) : null}

        {step === 'legal' ? (
          <>
            <fieldset data-invalid={errors.acts ? '' : undefined}>
              <legend className="mb-1 text-xs font-semibold tracking-wide text-slate-700">{t('case.acts')} *</legend>
              <div className="grid gap-1.5 sm:grid-cols-2 xl:grid-cols-4">
                {acts.map((act) => {
                  const on = form.acts.includes(act.id)
                  return (
                    <label key={act.id} className={`flex min-h-10 cursor-pointer items-center gap-2.5 rounded-xl border px-2.5 py-1 text-[13px] leading-tight ${on ? 'border-brand-600 bg-brand-50 font-semibold' : 'border-slate-300'}`}>
                      <input type="checkbox" className="h-4 w-4 shrink-0" checked={on} onChange={(event) => update({ acts: event.target.checked ? [...form.acts, act.id] : form.acts.filter((item) => item !== act.id) })} />
                      {pickText(locale, act.name, act.nameHi)}
                    </label>
                  )
                })}
              </div>
              {errors.acts ? <p className="mt-1 text-sm font-semibold text-red-800">{t(errors.acts)}</p> : null}
            </fieldset>
            <div className="grid gap-x-4 gap-y-3.5 md:grid-cols-2 xl:grid-cols-[1fr_1.03fr]">
              <SectionsInput label={t('relief.ipc')} placeholder={t('form.ipcExample')} common={COMMON_PENAL} value={form.lawSections} onChange={(lawSections) => update({ lawSections })} />
              <SectionsInput label={t('relief.otherLaws')} placeholder={t('form.otherExample')} common={COMMON_OTHER} value={form.otherLaws} onChange={(otherLaws) => update({ otherLaws })} />
            </div>
            <div className="grid gap-x-4 gap-y-3.5 sm:grid-cols-2 xl:grid-cols-[2fr_3fr_2fr_2fr]">
              <Field label={t('case.fir')} hint={t('form.firHint')}>
                <TextInput value={form.firNo} onChange={(event) => update({ firNo: event.target.value })} />
              </Field>
              <FileField label={t('files.fir')} hint={t('files.hint')} action={t('files.choose')} value={form.firFileName} onPick={(firFileName) => update({ firFileName })} />
              <div>
                <p className="mb-1 text-xs font-semibold tracking-wide text-slate-700">{t('form.referredTo')}</p>
                <p className="flex min-h-9 items-center text-sm font-semibold">{committee}</p>
              </div>
              <Field label={`${t('form.referredOn')} *`} hint={t('form.referredHint')} error={show('referredOn')}>
                <TextInput type="date" value={form.referredOn} onChange={(event) => update({ referredOn: event.target.value })} />
              </Field>
            </div>
            <Field label={t('form.remark')}>
              <TextArea rows={2} className="min-h-14!" maxLength={1000} placeholder={t('form.remarkHint')} value={form.profile.legalRemark} onChange={(event) => updateProfile({ legalRemark: event.target.value })} />
            </Field>
          </>
        ) : null}

        {step === 'check' ? (
          <Review
            form={form}
            childId={existing?.childId ?? ''}
            age={age}
            committee={committee}
            problems={problems}
            onChange={(target) => setParams({ step: target })}
            qr={existing ? `${window.location.origin}${publicUrl(`/verify/${existing.childId}`)}` : ''}
          />
        ) : null}
      </section>

      <div className="no-print sticky bottom-0 z-10 flex items-center sm:flex-wrap justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-3 py-2 shadow-lg">
        <div className="flex items-center gap-2 sm:flex-wrap">
          {index > 0 ? (
            <Button variant="secondary" className="rounded-lg" disabled={busy} onClick={() => go(STEPS[index - 1], false)}>
              <ArrowLeft size={16} aria-hidden /> <span className="max-sm:sr-only">{t('form.back')}</span>
            </Button>
          ) : null}
          {step === 'check' ? (
            <Button variant="secondary" className="rounded-lg" disabled={busy} onClick={() => window.print()}>
              <Printer size={16} aria-hidden /> <span className="max-sm:sr-only">{t('form.print')}</span>
            </Button>
          ) : null}
          {!correcting && step !== 'check' ? (
            <Button variant="ghost" className="rounded-lg max-sm:px-1 max-sm:text-[13px] max-sm:leading-tight" disabled={busy} onClick={() => finish('draft')}>
              {t('form.saveDraft')}
            </Button>
          ) : null}
        </div>
        {step === 'check' ? (
          <div className="flex flex-wrap gap-2">
            {maySend ? (
              <Button className="rounded-lg" disabled={busy} onClick={() => finish('send')}>
                {t(correcting ? 'form.saveSend' : 'form.registerSend')} <ArrowRight size={16} aria-hidden />
              </Button>
            ) : (
              <Button className="rounded-lg" disabled={busy} onClick={() => finish('register')}>
                {t(correcting ? 'common.save' : 'form.register')}
              </Button>
            )}
          </div>
        ) : (
          <Button className="rounded-lg" disabled={busy} onClick={() => go(STEPS[index + 1], true)}>
            {t('form.next')} <ArrowRight size={16} aria-hidden />
          </Button>
        )}
      </div>
    </BusyForm>
  )
}

function Choice({ value, options, text, onChange }: { value: string; options: readonly string[]; text: (item: string) => string; onChange: (value: string) => void }) {
  const { t } = useTranslation()
  return (
    <SelectInput value={value} onChange={(event) => onChange(event.target.value)}>
      <option value="">{t('common.select')}</option>
      {options.map((item) => (
        <option key={item} value={item}>
          {text(item)}
        </option>
      ))}
    </SelectInput>
  )
}

/** Earlier records that may be this child. A child of another district is shown by ID, district and year only. */
function RepeatRescue({
  matches,
  linked,
  rescueDate,
  onLink,
}: {
  matches: ChildCase[]
  linked: string
  rescueDate: string
  onLink: (childId: string) => void
}) {
  const { t } = useTranslation()
  const { user, locale } = useStore()
  if (!user) return null
  if (linked) {
    return (
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-brand-700 bg-brand-50 px-3 py-2 text-sm font-semibold">
        <Link2 size={16} aria-hidden /> {t('form.repeat.linked', { id: linked })}
        <button type="button" className="ml-auto min-h-8 cursor-pointer font-semibold text-brand-800 underline underline-offset-2" onClick={() => onLink('')}>
          {t('form.repeat.unlink')}
        </button>
      </div>
    )
  }
  if (matches.length === 0) return null
  return (
    <div className="grid gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3" role="status">
      <p className="font-bold">{t('form.repeat.title')}</p>
      {matches.slice(0, 3).map((item) => (
        <div key={item.id} className="flex flex-wrap items-center gap-2 border-t border-amber-200 pt-2 text-sm">
          <p className="min-w-0 flex-1 basis-60">
            {canViewCase(user, item) ? (
              <>
                <span className="font-semibold">{pickText(locale, item.name, item.nameHi)}</span> · {t('case.years', { age: item.age })} · {t('step.rescuedOn', { date: formatDate(item.rescueDate, locale) })} ·{' '}
              </>
            ) : (
              <>{t('form.repeat.elsewhere', { district: districtLabel(item.districtId, locale), year: item.rescueDate.slice(0, 4) })} · </>
            )}
            <span className="font-mono">{item.childId}</span>
            {rescueDate && item.rescueDate === rescueDate ? <span className="block font-semibold text-red-800">{t('form.repeat.sameDay')}</span> : null}
          </p>
        </div>
      ))}
    </div>
  )
}

/** Everything typed, on one page, with a way back to each step. This is also what prints. */
function Review({
  form,
  childId,
  age,
  committee,
  problems,
  onChange,
  qr,
}: {
  form: FormState
  childId: string
  age: number
  committee: string
  problems: Record<Step, Errors>
  onChange: (step: Step) => void
  qr: string
}) {
  const { t } = useTranslation()
  const { locale } = useStore()
  const none = t('common.none')
  const p = form.profile
  const pick = (rows: Array<{ id: string; name: string; nameHi: string }>, id: string) => {
    const row = rows.find((item) => item.id === id)
    return row ? pickText(locale, row.name, row.nameHi) : none
  }
  const date = (value: string) => (value ? formatDate(value, locale) : none)
  const blocks: Array<{ step: Step; rows: [string, string][] }> = [
    {
      step: 'child',
      rows: [
        [t('case.id'), childId || none],
        [t('case.name'), form.name || none],
        [p.dobAvailable ? t('case.dob') : t('profile.ageAssessed'), [p.dobAvailable && form.dob ? date(form.dob) : '', age ? t('case.years', { age }) : ''].filter(Boolean).join(' · ') || none],
        [t('case.gender'), form.gender ? t(`gender.${form.gender}`) : none],
        [t('case.religion'), form.religion ? t(`religion.${form.religion}`) : none],
        [t('case.caste'), [form.caste ? t(`caste.${form.caste}`) : '', p.casteName].filter(Boolean).join(' · ') || none],
        [t('case.aadhaar'), form.aadhaarLast4 || none],
        [t('files.photo'), form.photoDataUrl || form.photoFileName ? t('files.attached') : p.photoReason ? t(`form.photoReason.${p.photoReason}`) : none],
        [t('profile.education'), t(`education.${p.education}`)],
        ...(p.previousChildId ? ([[t('profile.previous'), p.previousChildId]] as [string, string][]) : []),
      ],
    },
    {
      step: 'family',
      rows: [
        [t('case.guardian'), `${form.guardianName || none}${form.guardianRelation ? ` (${t(`relation.${form.guardianRelation}`)})` : ''}`],
        [t('case.phone'), p.noPhone ? t('form.noPhone') : form.guardianPhone || none],
        [t('profile.addressTitle'), [p.village, p.panchayat, p.homeDistrict, p.homeState, p.pincode].filter(Boolean).join(', ') || none],
        [t('case.income'), form.familyIncome ? formatMoney(Number(form.familyIncome), locale) : none],
        ...(BANK_ACCOUNT ? ([[t('case.bank'), [form.bankAccount, form.ifsc].filter(Boolean).join(' · ') || none]] as [string, string][]) : []),
      ],
    },
    {
      step: 'rescue',
      rows: [
        [t('case.rescueDate'), `${date(form.rescueDate)}${p.rescueTime ? ` · ${p.rescueTime}` : ''}`],
        [t('case.agency'), form.rescueAgencies.map((item) => t(`agency.${item}`)).join(', ') || none],
        [t('case.place'), form.rescuePlace || none],
        [t('case.district'), form.districtId ? districtLabel(form.districtId, locale) : none],
        [t('case.block'), form.block.trim() || none],
        [t('case.station'), form.station.trim() || none],
        [t('case.employer'), form.employerName || none],
        [t('case.work'), form.natureOfWork || none],
        [t('profile.medical'), [p.medicalOn ? date(p.medicalOn) : '', p.medicalNote.trim()].filter(Boolean).join(' · ') || none],
        ...(RESCUE_MEMO ? [[t('files.memo'), form.memoFileName || none] as [string, string]] : []),
      ],
    },
    {
      step: 'legal',
      rows: [
        [t('case.acts'), form.acts.map((id) => pick(acts, id)).join(' · ') || none],
        [t('case.fir'), form.firNo || none],
        [t('files.fir'), form.firFileName || none],
        [t('relief.ipc'), [form.lawSections, form.otherLaws].filter(Boolean).join(' · ') || none],
        [t('form.referredTo'), committee],
        [t('form.referredOn'), date(form.referredOn)],
        [t('form.remark'), p.legalRemark.trim() || none],
      ],
    },
  ]
  return (
    <div className="gap-x-8 lg:columns-2 print:columns-2">
      {blocks.map((block): ReactNode => {
        const missing = Object.values(problems[block.step]).filter((key): key is string => Boolean(key))
        return (
          <div key={block.step} className="mb-3 grid break-inside-avoid gap-1.5">
            <div className="flex items-center justify-between gap-2 border-b-2 border-brand-700">
              <h3 className="font-bold">{t(`form.steps.${block.step}`)}</h3>
              <button type="button" className="no-print min-h-8 cursor-pointer text-sm font-semibold text-brand-800 underline underline-offset-2" aria-label={`${t('form.change')}: ${t(`form.steps.${block.step}`)}`} onClick={() => onChange(block.step)}>
                {t('form.change')}
              </button>
            </div>
            {missing.length > 0 ? <Notice tone="danger">{missing.map((key) => t(key)).join(' ')}</Notice> : null}
            <dl className="text-sm">
              {block.rows.map(([label, value]) => (
                <div key={label} className="grid grid-cols-[8.5rem_minmax(0,1fr)] gap-3 border-b border-slate-100 py-1 leading-snug">
                  <dt className="text-slate-600">{label}</dt>
                  <dd className="min-w-0 break-words font-semibold">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        )
      })}
      {qr ? <QRCodeSVG value={qr} size={72} marginSize={0} className="hidden print:block" /> : null}
    </div>
  )
}
