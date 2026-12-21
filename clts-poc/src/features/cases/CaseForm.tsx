import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { QRCodeSVG } from 'qrcode.react'
import { acts, blocksFor, stationsFor } from '../../data/masters.ts'
import { districts } from '../../data/masters.ts'
import { agencies, castes, memoScan, religions } from '../../data/memoScan.ts'
import { ageFromDob, pickText, todayISO } from '../../lib/format.ts'
import { publicUrl } from '../../lib/publicUrl.ts'
import { useStore } from '../../store/Store.tsx'
import { canEditRegistration } from '../../store/workflow.ts'
import type { ChildCase, ChildProfile, EducationLevel, Gender, MaritalStatus, Relation, RescueAgency } from '../../store/types.ts'
import { EDUCATION_LEVELS, HOME_STATE, MARITAL_STATUSES, blankProfile } from '../../store/records.ts'
import { BrandLogo } from '../../components/Brand.tsx'
import { Button, Field, FileField, Notice, SelectInput, TextInput } from '../../components/ui.tsx'
import { PhotoCapture, shrinkImage } from '../../components/PhotoCapture.tsx'
import { Check, MapPin, Paperclip, Printer, ScanLine, UserRound, Users } from 'lucide-react'

interface FormState {
  name: string
  nameHi: string
  dob: string
  age: string
  gender: Gender
  religion: string
  caste: string
  aadhaarLast4: string
  rescueDate: string
  rescuePlace: string
  rescuePlaceHi: string
  districtId: string
  blockId: string
  stationId: string
  employerName: string
  natureOfWork: string
  natureOfWorkHi: string
  rescueAgency: RescueAgency
  guardianName: string
  guardianRelation: Relation
  guardianPhone: string
  familyIncome: string
  bankAccount: string
  ifsc: string
  firNo: string
  acts: string[]
  producedOn: string
  geoLabel: string
  geoLabelHi: string
  lat: number
  lng: number
  compensation: string
  photoFileName: string
  photoDataUrl: string
  memoFileName: string
  firFileName: string
  source: ChildCase['source']
  /** Registration details from the earlier CLTS single registration form. */
  profile: ChildProfile
}

const relations: Relation[] = ['mother', 'father', 'guardian', 'relative']

function blank(): FormState {
  return {
    name: '',
    nameHi: '',
    dob: '',
    age: '',
    gender: 'female',
    religion: 'hindu',
    caste: 'SC',
    aadhaarLast4: '',
    rescueDate: todayISO(),
    rescuePlace: '',
    rescuePlaceHi: '',
    districtId: 'gaya',
    blockId: 'gaya-sadar',
    stationId: 'ps-gaya',
    employerName: '',
    natureOfWork: '',
    natureOfWorkHi: '',
    rescueAgency: 'flying_squad',
    guardianName: '',
    guardianRelation: 'mother',
    guardianPhone: '',
    familyIncome: '',
    bankAccount: '',
    ifsc: '',
    firNo: '',
    acts: ['clpra'],
    producedOn: todayISO(),
    geoLabel: 'Sample location',
    geoLabelHi: 'नमूना स्थान',
    lat: 24.79,
    lng: 85,
    compensation: '20000',
    photoFileName: '',
    photoDataUrl: '',
    memoFileName: '',
    firFileName: '',
    source: 'manual',
    profile: blankProfile(),
  }
}

function resolvedAge(form: FormState) {
  if (form.dob) return ageFromDob(form.dob)
  const age = Number(form.age)
  return Number.isFinite(age) ? age : 0
}

export function CaseForm() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { id } = useParams()
  const { user, cases, locale, saveCase } = useStore()
  const existing = cases.find((item) => item.id === id)
  const [scanned, setScanned] = useState(existing?.source === 'memo_scan')
  const [errors, setErrors] = useState<string[]>([])
  const [form, setForm] = useState<FormState>(() => {
    if (!existing) return blank()
    return {
      name: existing.name,
      nameHi: existing.nameHi,
      dob: existing.dob,
      age: String(existing.age),
      gender: existing.gender,
      religion: existing.religion,
      caste: existing.caste,
      aadhaarLast4: existing.aadhaarLast4,
      rescueDate: existing.rescueDate,
      rescuePlace: existing.rescuePlace,
      rescuePlaceHi: existing.rescuePlaceHi,
      districtId: existing.districtId,
      blockId: existing.blockId,
      stationId: existing.stationId,
      employerName: existing.employerName,
      natureOfWork: existing.natureOfWork,
      natureOfWorkHi: existing.natureOfWorkHi,
      rescueAgency: existing.rescueAgency,
      guardianName: existing.guardianName,
      guardianRelation: existing.guardianRelation,
      guardianPhone: existing.guardianPhone,
      familyIncome: String(existing.familyIncome),
      bankAccount: existing.bankAccount,
      ifsc: existing.ifsc,
      firNo: existing.firNo,
      acts: existing.acts.length ? existing.acts : ['clpra'],
      producedOn: existing.producedOn,
      geoLabel: existing.geoLabel,
      geoLabelHi: existing.geoLabelHi,
      lat: existing.lat,
      lng: existing.lng,
      compensation: String(existing.compensation),
      photoFileName: existing.photoFileName,
      photoDataUrl: existing.photoDataUrl,
      memoFileName: existing.memoFileName,
      firFileName: existing.firFileName,
      source: existing.source,
      profile: existing.profile,
    }
  })

  const blocks = useMemo(() => blocksFor(form.districtId), [form.districtId])
  const stations = useMemo(() => stationsFor(form.districtId), [form.districtId])
  const duplicates = useMemo(() => {
    const name = form.name.trim().toLowerCase()
    if (name.length < 2 || !form.dob || !form.districtId) return []
    return cases.filter(
      (item) =>
        item.id !== existing?.id &&
        item.districtId === form.districtId &&
        item.dob === form.dob &&
        item.name.trim().toLowerCase() === name,
    )
  }, [cases, existing?.id, form.districtId, form.dob, form.name])
  // A labour enforcement officer registers children; the super administrator may also open the form to demonstrate it.
  const mayRegister = user?.role === 'leo' || (user?.role === 'admin' && !existing)
  if (!user || !mayRegister || (existing && !canEditRegistration(user, existing)) || (id && !existing)) {
    return <Notice tone="warn">{t('common.notAllowed')}</Notice>
  }

  function update(patch: Partial<FormState>) {
    setForm((current) => ({ ...current, ...patch }))
  }

  function updateProfile(patch: Partial<ChildProfile>) {
    setForm((current) => ({ ...current, profile: { ...current.profile, ...patch } }))
  }

  function validate(mode: 'draft' | 'full') {
    const next: string[] = []
    const age = resolvedAge(form)
    if (!form.name.trim()) next.push('errors.name')
    if (mode === 'draft') return next
    if (age < 1 || age > 17) next.push('errors.age')
    if (!form.rescueDate) next.push('errors.rescueDate')
    if (!form.rescuePlace.trim()) next.push('errors.rescuePlace')
    if (!form.employerName.trim()) next.push('errors.employer')
    if (!form.natureOfWork.trim()) next.push('errors.work')
    if (!form.producedOn) next.push('errors.produced')
    if (!form.guardianName.trim()) next.push('errors.guardian')
    if (form.aadhaarLast4 && !/^\d{4}$/.test(form.aadhaarLast4)) next.push('errors.aadhaar')
    if (form.guardianPhone && !/^\d{10}$/.test(form.guardianPhone)) next.push('errors.phone')
    if (form.profile.pincode && !/^\d{6}$/.test(form.profile.pincode)) next.push('errors.pincode')
    if (form.familyIncome !== '' && Number.isNaN(Number(form.familyIncome))) next.push('errors.income')
    return next
  }

  async function useSamplePhoto() {
    const response = await fetch(publicUrl('/child/child-card.jpg'))
    update({ photoFileName: 'sample-photo.jpg', photoDataUrl: await shrinkImage(await response.blob()) })
  }

  function fields() {
    return {
      ...form,
      nameHi: form.nameHi || form.name,
      rescuePlaceHi: form.rescuePlaceHi || form.rescuePlace,
      natureOfWorkHi: form.natureOfWorkHi || form.natureOfWork,
      age: resolvedAge(form),
      familyIncome: Number(form.familyIncome || 0),
      compensation: Number(form.compensation || 0),
      acts: form.acts.length ? form.acts : ['clpra'],
    }
  }

  function save(draft: boolean) {
    const nextErrors = validate(draft ? 'draft' : 'full')
    setErrors(nextErrors)
    if (nextErrors.length) return
    const saved = saveCase({ draft, fields: fields() }, existing?.id)
    if (saved) navigate(`/app/cases/${saved.id}`)
  }

  const verifyUrl = existing ? `${window.location.origin}${publicUrl(`/verify/${existing.childId}`)}` : ''
  const resolved = resolvedAge(form)
  const sectionDone = {
    child: Boolean(form.name.trim() && resolved >= 1 && resolved <= 17 && form.photoDataUrl),
    rescue: Boolean(form.rescueDate && form.rescuePlace.trim() && form.employerName.trim() && form.natureOfWork.trim() && form.producedOn),
    family: Boolean(form.guardianName.trim() && form.profile.village.trim()),
    docs: Boolean(form.memoFileName && form.firFileName),
  }
  const sections = [
    { key: 'child', id: 'sec-child', icon: UserRound, title: t('form.sectionChild'), hint: t('form.hintChild') },
    { key: 'rescue', id: 'sec-rescue', icon: MapPin, title: t('form.sectionRescue'), hint: t('form.hintRescue') },
    { key: 'family', id: 'sec-family', icon: Users, title: t('form.sectionFamily'), hint: t('form.hintFamily') },
    { key: 'docs', id: 'sec-docs', icon: Paperclip, title: t('form.sectionDocs'), hint: t('form.hintDocs') },
  ] as const
  const doneCount = Object.values(sectionDone).filter(Boolean).length
  const plain = (title: string) => title.replace(/^\s*\d+\.\s*/, '')
  const sectionHead = (index: number) => {
    const section = sections[index]
    const Icon = section.icon
    const done = sectionDone[section.key]
    return (
      <header className="flex items-start gap-3 border-b border-slate-100 px-4 py-3 sm:px-5">
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-bold ${done ? 'bg-brand-700 text-white' : 'bg-brand-50 text-brand-800'}`}>
          {done ? <Check size={17} aria-hidden /> : index + 1}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="flex items-center gap-2 text-base font-bold text-ink">
            <Icon size={16} aria-hidden className="text-slate-400" /> {plain(section.title)}
          </h2>
          <p className="text-xs text-slate-500">{section.hint}</p>
        </div>
      </header>
    )
  }
  const card = 'scroll-mt-24 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm'

  return (
    <div className="reg-sheet mx-auto grid max-w-7xl gap-4">
      <header className="flex flex-wrap items-center gap-4 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-sm sm:px-5">
        <BrandLogo className="h-10 shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-bold uppercase tracking-[.16em] text-amber-700">{t('app.gov')}</p>
          <h1 className="text-xl font-bold leading-tight text-ink">{existing ? t('form.editTitle') : t('form.title')}</h1>
          <p className="text-sm text-slate-600">{t('form.lede')}</p>
        </div>
        {existing ? (
          <div className="flex items-center gap-3 rounded-xl border border-slate-200 px-3 py-2">
            <QRCodeSVG value={verifyUrl} size={64} marginSize={0} title={existing.childId} />
            <div>
              <p className="text-[11px] font-semibold uppercase text-slate-500">{t('card.idLabel')}</p>
              <p className="font-mono text-sm font-bold">{existing.childId}</p>
            </div>
          </div>
        ) : null}
        <Button
          variant="secondary"
          className="no-print rounded-lg"
          onClick={() => {
            setScanned(true)
            update({
              ...memoScan,
              age: String(memoScan.age),
              familyIncome: String(memoScan.familyIncome),
              compensation: String(memoScan.compensation),
            })
          }}
        >
          <ScanLine size={16} aria-hidden /> {t('form.scan')}
        </Button>
      </header>

      <div className="grid items-start gap-4 xl:grid-cols-[14rem_minmax(0,1fr)]">
        <nav aria-label={t('form.progress')} className="no-print hidden rounded-2xl border border-slate-200/80 bg-white p-3 shadow-sm xl:sticky xl:top-20 xl:block">
          <p className="px-1 text-[11px] font-bold uppercase tracking-wide text-slate-500">{t('form.progress')}</p>
          <div className="mx-1 mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${(doneCount / sections.length) * 100}%` }} />
          </div>
          <p className="mt-1 px-1 text-xs text-slate-500">{t('form.doneOf', { done: doneCount, total: sections.length })}</p>
          <ol className="mt-3 grid gap-1">
            {sections.map((section, index) => (
              <li key={section.key}>
                <a href={`#${section.id}`} className="flex items-center gap-2 rounded-lg px-2 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
                  <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${sectionDone[section.key] ? 'bg-brand-700 text-white' : 'bg-slate-100 text-slate-600'}`}>
                    {sectionDone[section.key] ? <Check size={13} aria-hidden /> : index + 1}
                  </span>
                  <span className="truncate">{plain(section.title)}</span>
                </a>
              </li>
            ))}
          </ol>
          <p className="mt-3 border-t border-slate-100 px-1 pt-2 text-[11px] leading-snug text-slate-500">{t('form.requiredNote')}</p>
        </nav>

        <div className="grid gap-4">
          {scanned ? <Notice tone="ok">{t('form.scanHelp')}</Notice> : null}
          {errors.length > 0 ? (
            <Notice tone="danger">
              {t('common.required')} {errors.map((key) => t(key)).join(' ')}
            </Notice>
          ) : null}

          <section id="sec-child" className={card}>
            {sectionHead(0)}
            <div className="grid items-start gap-5 p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_14rem]">
              <div className="grid gap-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label={`${t('case.name')} *`}>
                    <TextInput value={form.name} onChange={(event) => update({ name: event.target.value })} />
                  </Field>
                  <Field label={t('form.nameHi')}>
                    <TextInput value={form.nameHi} onChange={(event) => update({ nameHi: event.target.value })} />
                  </Field>
                </div>
                {duplicates.length > 0 ? <Notice tone="warn">{t('form.duplicate', { id: duplicates[0]?.childId ?? '' })}</Notice> : null}
                <div className="grid gap-4 sm:grid-cols-3">
                  <Field label={t('profile.dobAvailable')}>
                    <SelectInput
                      value={form.profile.dobAvailable ? 'yes' : 'no'}
                      onChange={(event) => {
                        const available = event.target.value === 'yes'
                        updateProfile({ dobAvailable: available })
                        if (!available) update({ dob: '' })
                      }}
                    >
                      <option value="yes">{t('common.yes')}</option>
                      <option value="no">{t('common.no')}</option>
                    </SelectInput>
                  </Field>
                  {form.profile.dobAvailable ? (
                    <Field label={t('case.dob')}>
                      <TextInput type="date" value={form.dob} onChange={(event) => update({ dob: event.target.value })} />
                    </Field>
                  ) : null}
                  <Field label={`${form.profile.dobAvailable ? t('case.age') : t('profile.ageAssessed')} *`}>
                    <TextInput inputMode="numeric" value={form.age} onChange={(event) => update({ age: event.target.value })} />
                  </Field>
                </div>
                <div className="grid gap-4 sm:grid-cols-3">
                  <Field label={t('case.gender')}>
                    <SelectInput value={form.gender} onChange={(event) => update({ gender: event.target.value as Gender })}>
                      {(['female', 'male', 'other'] as Gender[]).map((item) => (
                        <option key={item} value={item}>
                          {t(`gender.${item}`)}
                        </option>
                      ))}
                    </SelectInput>
                  </Field>
                  <Field label={t('case.religion')}>
                    <SelectInput value={form.religion} onChange={(event) => update({ religion: event.target.value })}>
                      {religions.map((item) => (
                        <option key={item} value={item}>
                          {t(`religion.${item}`)}
                        </option>
                      ))}
                    </SelectInput>
                  </Field>
                  <Field label={t('case.caste')}>
                    <SelectInput value={form.caste} onChange={(event) => update({ caste: event.target.value })}>
                      {castes.map((item) => (
                        <option key={item} value={item}>
                          {t(`caste.${item}`)}
                        </option>
                      ))}
                    </SelectInput>
                  </Field>
                </div>
                <div className="grid gap-4 sm:grid-cols-3">
                  <Field label={t('profile.casteName')}>
                    <TextInput value={form.profile.casteName} onChange={(event) => updateProfile({ casteName: event.target.value })} />
                  </Field>
                  <Field label={t('profile.education')}>
                    <SelectInput value={form.profile.education} onChange={(event) => updateProfile({ education: event.target.value as EducationLevel })}>
                      {EDUCATION_LEVELS.map((item) => (
                        <option key={item} value={item}>
                          {t(`education.${item}`)}
                        </option>
                      ))}
                    </SelectInput>
                  </Field>
                  <Field label={t('profile.marital')}>
                    <SelectInput value={form.profile.maritalStatus} onChange={(event) => updateProfile({ maritalStatus: event.target.value as MaritalStatus })}>
                      {MARITAL_STATUSES.map((item) => (
                        <option key={item} value={item}>
                          {t(`marital.${item}`)}
                        </option>
                      ))}
                    </SelectInput>
                  </Field>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label={t('profile.father')}>
                    <TextInput value={form.profile.fatherName} onChange={(event) => updateProfile({ fatherName: event.target.value })} />
                  </Field>
                  <Field label={t('profile.mother')}>
                    <TextInput value={form.profile.motherName} onChange={(event) => updateProfile({ motherName: event.target.value })} />
                  </Field>
                </div>
              </div>
              <PhotoCapture
                dataUrl={form.photoDataUrl}
                fileName={form.photoFileName}
                childName={form.name}
                onChange={({ dataUrl, fileName }) => update({ photoDataUrl: dataUrl, photoFileName: fileName })}
                onSample={() => void useSamplePhoto()}
              />
            </div>
          </section>

          <section id="sec-rescue" className={card}>
            {sectionHead(1)}
            <div className="grid gap-4 p-4 sm:p-5">
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label={`${t('case.rescueDate')} *`}>
                  <TextInput type="date" value={form.rescueDate} onChange={(event) => update({ rescueDate: event.target.value })} />
                </Field>
                <Field label={t('profile.rescueTime')}>
                  <TextInput type="time" value={form.profile.rescueTime} onChange={(event) => updateProfile({ rescueTime: event.target.value })} />
                </Field>
                <Field label={`${t('case.produced')} *`}>
                  <TextInput type="date" value={form.producedOn} onChange={(event) => update({ producedOn: event.target.value })} />
                </Field>
              </div>
              <p className="-mt-2 text-xs text-slate-500">{t('case.afterHelp')}</p>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={`${t('case.place')} *`}>
                  <TextInput value={form.rescuePlace} onChange={(event) => update({ rescuePlace: event.target.value })} />
                </Field>
                <Field label={t('form.placeHi')}>
                  <TextInput value={form.rescuePlaceHi} onChange={(event) => update({ rescuePlaceHi: event.target.value })} />
                </Field>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label={t('case.district')}>
                  <SelectInput
                    value={form.districtId}
                    onChange={(event) => {
                      const districtId = event.target.value
                      update({ districtId, blockId: blocksFor(districtId)[0]?.id ?? '', stationId: stationsFor(districtId)[0]?.id ?? '' })
                    }}
                  >
                    {districts.map((item) => (
                      <option key={item.id} value={item.id}>
                        {pickText(locale, item.name, item.nameHi)}
                      </option>
                    ))}
                  </SelectInput>
                </Field>
                <Field label={t('case.block')}>
                  <SelectInput value={form.blockId} onChange={(event) => update({ blockId: event.target.value })}>
                    {blocks.map((item) => (
                      <option key={item.id} value={item.id}>
                        {pickText(locale, item.name, item.nameHi)}
                      </option>
                    ))}
                  </SelectInput>
                </Field>
                <Field label={t('case.station')}>
                  <SelectInput value={form.stationId} onChange={(event) => update({ stationId: event.target.value })}>
                    {stations.map((item) => (
                      <option key={item.id} value={item.id}>
                        {pickText(locale, item.name, item.nameHi)}
                      </option>
                    ))}
                  </SelectInput>
                </Field>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={`${t('case.employer')} *`}>
                  <TextInput value={form.employerName} onChange={(event) => update({ employerName: event.target.value })} />
                </Field>
                <Field label={t('case.agency')}>
                  <SelectInput value={form.rescueAgency} onChange={(event) => update({ rescueAgency: event.target.value as RescueAgency })}>
                    {agencies.map((item) => (
                      <option key={item} value={item}>
                        {t(`agency.${item}`)}
                      </option>
                    ))}
                  </SelectInput>
                </Field>
                <Field label={`${t('case.work')} *`}>
                  <TextInput value={form.natureOfWork} onChange={(event) => update({ natureOfWork: event.target.value })} />
                </Field>
                <Field label={t('form.workHi')}>
                  <TextInput value={form.natureOfWorkHi} onChange={(event) => update({ natureOfWorkHi: event.target.value })} />
                </Field>
              </div>
              <fieldset className="grid gap-2">
                <legend className="mb-1 text-xs font-semibold tracking-wide text-slate-700">{t('case.acts')}</legend>
                <div className="grid gap-2 md:grid-cols-2">
                  {acts.map((act) => {
                    const on = form.acts.includes(act.id)
                    return (
                      <label key={act.id} className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 text-sm ${on ? 'border-brand-600 bg-brand-50/60 font-semibold' : 'border-slate-200 hover:bg-slate-50'}`}>
                        <input
                          type="checkbox"
                          className="h-4 w-4 accent-[var(--color-brand-700)]"
                          checked={on}
                          onChange={(event) => update({ acts: event.target.checked ? [...form.acts, act.id] : form.acts.filter((item) => item !== act.id) })}
                        />
                        {pickText(locale, act.name, act.nameHi)}
                      </label>
                    )
                  })}
                </div>
              </fieldset>
              <div className="grid items-end gap-4 sm:grid-cols-2">
                <Field label={t('case.fir')}>
                  <TextInput value={form.firNo} onChange={(event) => update({ firNo: event.target.value })} />
                </Field>
                <p className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2.5 text-xs text-slate-600">
                  <MapPin size={14} aria-hidden className="shrink-0 text-brand-700" />
                  {t('case.geo')}: {form.lat.toFixed(3)}, {form.lng.toFixed(3)}. {t('form.geoHelp')}
                </p>
              </div>
            </div>
          </section>

          <section id="sec-family" className={card}>
            {sectionHead(2)}
            <div className="grid gap-4 p-4 sm:p-5">
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label={`${t('case.guardian')} *`}>
                  <TextInput value={form.guardianName} onChange={(event) => update({ guardianName: event.target.value })} />
                </Field>
                <Field label={t('case.relation')}>
                  <SelectInput value={form.guardianRelation} onChange={(event) => update({ guardianRelation: event.target.value as Relation })}>
                    {relations.map((item) => (
                      <option key={item} value={item}>
                        {t(`relation.${item}`)}
                      </option>
                    ))}
                  </SelectInput>
                </Field>
                <Field label={t('case.phone')}>
                  <TextInput inputMode="numeric" value={form.guardianPhone} onChange={(event) => update({ guardianPhone: event.target.value })} />
                </Field>
              </div>
              <fieldset className="grid gap-4 rounded-xl border border-slate-200 p-4">
                <legend className="px-1 text-xs font-bold uppercase tracking-wide text-slate-600">{t('profile.addressTitle')}</legend>
                <div className="grid gap-4 sm:grid-cols-3">
                  <Field label={t('profile.village')}>
                    <TextInput value={form.profile.village} onChange={(event) => updateProfile({ village: event.target.value })} />
                  </Field>
                  <Field label={t('profile.panchayat')}>
                    <TextInput value={form.profile.panchayat} onChange={(event) => updateProfile({ panchayat: event.target.value })} />
                  </Field>
                  <Field label={t('profile.pincode')}>
                    <TextInput inputMode="numeric" maxLength={6} value={form.profile.pincode} onChange={(event) => updateProfile({ pincode: event.target.value.replace(/\D/g, '') })} />
                  </Field>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label={t('profile.homeDistrict')}>
                    <TextInput value={form.profile.homeDistrict} onChange={(event) => updateProfile({ homeDistrict: event.target.value })} />
                  </Field>
                  <Field label={t('profile.homeState')} hint={t('profile.homeStateHint')}>
                    <TextInput value={form.profile.homeState} placeholder={HOME_STATE} onChange={(event) => updateProfile({ homeState: event.target.value })} />
                  </Field>
                </div>
              </fieldset>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Field label={t('case.income')}>
                  <TextInput inputMode="numeric" value={form.familyIncome} onChange={(event) => update({ familyIncome: event.target.value })} />
                </Field>
                <Field label={t('case.aadhaar')} hint={t('form.aadhaarOptional')}>
                  <TextInput inputMode="numeric" maxLength={4} value={form.aadhaarLast4} onChange={(event) => update({ aadhaarLast4: event.target.value })} />
                </Field>
                <Field label={t('case.bank')}>
                  <TextInput value={form.bankAccount} onChange={(event) => update({ bankAccount: event.target.value })} />
                </Field>
                <Field label={t('case.ifsc')}>
                  <TextInput value={form.ifsc} onChange={(event) => update({ ifsc: event.target.value })} />
                </Field>
              </div>
            </div>
          </section>

          <section id="sec-docs" className={card}>
            {sectionHead(3)}
            <div className="grid gap-4 p-4 sm:grid-cols-2 sm:p-5">
              <FileField label={t('files.memo')} hint={t('files.hint')} action={t('files.choose')} value={form.memoFileName} onPick={(fileName) => update({ memoFileName: fileName })} />
              <FileField label={t('files.fir')} hint={t('files.hint')} action={t('files.choose')} value={form.firFileName} onPick={(fileName) => update({ firFileName: fileName })} />
            </div>
          </section>

          <div className="no-print sticky bottom-0 z-10 -mx-1 flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white/95 px-4 py-3 shadow-lg backdrop-blur">
            <p className="mr-auto text-xs text-slate-500">{t('form.doneOf', { done: doneCount, total: sections.length })}</p>
            <Button variant="secondary" className="rounded-lg" onClick={() => window.print()}>
              <Printer size={16} aria-hidden /> {t('form.print')}
            </Button>
            {!existing || existing.status === 'draft' ? (
              <Button variant="secondary" className="rounded-lg" onClick={() => save(true)}>
                {t('form.saveDraft')}
              </Button>
            ) : null}
            <Button className="rounded-lg" onClick={() => save(false)}>
              {existing && existing.status !== 'draft' ? t('common.save') : t('form.register')}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
