import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { FileText, IdCard } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { actById, blockById, stationById, userById } from '../../data/masters.ts'
import { acts } from '../../data/masters.ts'
import { formatDate, formatDateTime, formatMoney, hoursSince, pickText, todayISO } from '../../lib/format.ts'
import { schemeGate } from '../../lib/eligibility.ts'
import { schemeById, schemes } from '../../lib/schemes.ts'
import { useStore } from '../../store/Store.tsx'
import {
  canAddCciNote,
  canAddLegal,
  canEditRegistration,
  canRehab,
  canReintegration,
  canUpdateCompensation,
  canUpdateProsecution,
  canViewCase,
  caseView,
  roleDuties,
} from '../../store/workflow.ts'
import type { ChildCase, ClosureReason, CompensationStatus, DbtStatus, FinalOrderType, Placement, ProsecutionStage, RehabEntry } from '../../store/types.ts'
import { SIR_PARTS, finalOrderFor } from '../../store/records.ts'
import { ProductionPanel, ReliefPanel, SirPanel, profileRows } from './RecordPanels.tsx'
import { CLOSURE_REASONS, COMPENSATION_ORDER, PROSECUTION_ORDER } from '../../store/types.ts'
import { ChildPortrait, Lifecycle, ProsecutionSteps, StatusPill, childLabel, districtLabel } from '../../components/caseUi.tsx'
import { CaseJourney, type CaseTab } from './CaseJourney.tsx'
import { Button, DetailGrid, Field, FileField, Notice, Section, SelectInput, TextArea, TextInput } from '../../components/ui.tsx'

export function CaseDetail() {
  const { id = '' } = useParams()
  const { t } = useTranslation()
  const store = useStore()
  const { user, locale, logView } = store
  const childCase = store.cases.find((item) => item.id === id)
  const [tab, setTab] = useState<CaseTab>('journey')
  const [schemeFocus, setSchemeFocus] = useState('')
  const [reliefPart, setReliefPart] = useState<'package' | 'funds' | 'cmrf'>('package')

  useEffect(() => {
    if (childCase && user && canViewCase(user, childCase)) logView(childCase.id)
  }, [childCase, user, logView])

  useEffect(() => {
    if (!user || !childCase) return
    const kinds = roleDuties(user, childCase).map((duty) => duty.kind)
    if (user.role === 'cwc' && kinds.includes('order')) setTab('action')
    if (user.role.startsWith('nodal_') && kinds.includes('schemes')) setTab('schemes')
  }, [childCase?.id, user?.id])

  if (!user || !childCase || !canViewCase(user, childCase)) {
    return <Notice tone="warn">{t('case.notFound')}</Notice>
  }

  const view = caseView(user)
  const name = childLabel(childCase, locale)
  const closedBy = childCase.closure?.byUserId ? userById(childCase.closure.byUserId) : undefined
  const closedByName = closedBy ? pickText(locale, closedBy.name, closedBy.nameHi) : ''
  const duties = roleDuties(user, childCase)
  const dutyHas = (kind: (typeof duties)[number]['kind']) => duties.some((duty) => duty.kind === kind)

  const memoEvent = childCase.legalEvents.find((event) => /memo|ज्ञापन/i.test(`${event.title} ${event.titleHi}`))
  const documents = [
    { key: 'photo', label: t('files.photo'), name: childCase.photoFileName || (childCase.photoDataUrl ? t('files.attached') : '') },
    { key: 'memo', label: t('files.memo'), name: childCase.memoFileName || (memoEvent ? pickText(locale, memoEvent.title, memoEvent.titleHi) : '') },
    { key: 'fir', label: t('files.fir'), name: childCase.firFileName || childCase.firNo },
    ...(childCase.cwc?.sirFileName ? [{ key: 'sir', label: t('cwc.sir'), name: childCase.cwc.sirFileName }] : []),
    ...childCase.legalEvents
      .filter((event) => event.fileName)
      .map((event) => ({ key: event.id, label: pickText(locale, event.title, event.titleHi), name: event.fileName ?? '' })),
  ]
  const cardReady = Boolean(childCase.cwc?.cardApproved)
  const showSir = ['cwc', 'dcpu', 'ls', 'admin'].includes(user.role) && !['draft', 'registered', 'forwarded_locked'].includes(childCase.status)
  const tabIds: CaseTab[] = [
    'journey',
    'record',
    'action',
    ...((view.sensitive || user.role === 'lc') && childCase.status !== 'draft' ? (['relief'] as const) : []),
    ...(view.schemes !== 'hidden' ? (['schemes'] as const) : []),
    ...(view.legal ? (['legal'] as const) : []),
    ...(view.order ? (['production', 'order'] as const) : []),
    ...(showSir ? (['sir'] as const) : []),
    ...(view.care ? (['care'] as const) : []),
    ...(view.reintegration ? (['monitor'] as const) : []),
  ]
  const active: CaseTab = tabIds.includes(tab) ? tab : tabIds[0] ?? 'journey'

  return (
    <div className="grid gap-3">
      <section className="flex flex-col gap-4 border border-ink bg-white p-4 sm:flex-row sm:items-start">
        <ChildPortrait childCase={childCase} locale={locale} />
        <div className="grid min-w-0 flex-1 content-start gap-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold leading-tight">{name}</h1>
              <p className="font-mono text-sm text-slate-600">{childCase.childId}</p>
              <p className="mt-1 text-sm font-semibold text-slate-600">{districtLabel(childCase.districtId, locale)}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <StatusPill status={childCase.status} />
              {view.card ? (
                <Link
                  className="inline-flex min-h-10 items-center gap-2 bg-brand-700 px-4 text-sm font-semibold text-white"
                  to={`/app/cases/${childCase.id}/card`}
                >
                  <IdCard aria-hidden size={16} />
                  {cardReady ? t('card.open') : t('card.draft')}
                </Link>
              ) : null}
            </div>
          </div>
          {childCase.demoLead && childCase.status === 'registered' ? (
            <p className="text-sm font-semibold text-brand-800">{t('common.startHere')}</p>
          ) : null}
          <div>
            <h2 className="mb-2 text-sm font-bold">{t('case.lifecycle')}</h2>
            <Lifecycle status={childCase.status} />
          </div>
        </div>
      </section>
      <div className="flex gap-1 overflow-x-auto border border-ink bg-white p-1" role="tablist">
        {tabIds.map((id) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={active === id}
            className={`min-h-9 shrink-0 cursor-pointer px-3 text-sm font-semibold ${active === id ? 'bg-ink text-white' : 'text-ink'}`}
            onClick={() => setTab(id)}
          >
            {t(`track.tabs.${id}`)}
          </button>
        ))}
      </div>
      {active === 'journey' ? (
        <CaseJourney
          childCase={childCase}
          onOpen={(next, schemeId) => {
            setTab(next)
            if (schemeId) setSchemeFocus(schemeId)
          }}
        />
      ) : null}
      {active === 'record' && view.documents ? <section className="border border-ink bg-white p-4">
        <h2 className="text-sm font-bold">{t('files.documents')}</h2>
        <ul className="mt-2 flex gap-2 overflow-x-auto pb-1">
          {documents.map((item) => {
            const onFile = Boolean(item.name)
            return (
              <li
                key={item.key}
                className={`flex min-w-44 shrink-0 items-start gap-2 rounded-2xl border px-3 py-2 ${onFile ? 'border-brand-700 bg-brand-50' : 'border-dashed border-slate-300 bg-slate-50'}`}
              >
                <FileText aria-hidden size={16} className={onFile ? 'mt-0.5 text-brand-800' : 'mt-0.5 text-slate-400'} />
                <span>
                  <span className="block text-sm font-semibold">{item.label}</span>
                  <span className={`block text-xs ${onFile ? 'text-brand-800' : 'text-slate-500'}`}>{onFile ? item.name : t('files.none')}</span>
                </span>
              </li>
            )
          })}
        </ul>
      </section> : null}
      {childCase.closure ? (
        <Notice tone="ok">
          {t('closure.notice', {
            date: formatDate(childCase.closure.date, locale),
            reason: t(`closure.reason.${childCase.closure.reason}`),
          })}
          {closedByName ? ` ${t('closure.by', { name: closedByName })}` : ''}
          {childCase.closure.note ? ` ${childCase.closure.note}` : ''}
        </Notice>
      ) : null}
      {childCase.locked && childCase.status !== 'closed' ? <Notice tone="warn">{t('common.locked')}</Notice> : null}
      {childCase.returnReason ? <Notice tone="warn">{t('common.returned', { reason: childCase.returnReason })}</Notice> : null}
      {childCase.source === 'memo_scan' ? <Notice tone="ok">{t('case.sourceScan')}</Notice> : null}
      {childCase.source === 'legacy' ? <Notice tone="info">{t('profile.migrated', { id: childCase.profile.legacyId })}</Notice> : null}
      {childCase.source === 'field_app' ? (
        <Notice tone="info">
          {t('field.sourceNotice', { when: childCase.capturedAt ? formatDateTime(childCase.capturedAt, locale) : '—' })}
        </Notice>
      ) : null}
      {active === 'action' ? <Section title={t('case.yourAction')}>
        <div className="grid gap-2">
          {duties.map((duty) => (
            <p key={duty.kind}>{t(duty.textKey)}</p>
          ))}
        </div>
        <div className="mt-4 grid gap-4">
          {dutyHas('edit') && canEditRegistration(user, childCase) ? (
            <Link className="inline-flex min-h-10 items-center font-semibold text-brand-800" to={`/app/cases/${childCase.id}/edit`}>
              {t('case.edit')}
            </Link>
          ) : null}
          {dutyHas('forward') ? <Button onClick={() => store.forwardCase(childCase.id)}>{t('case.forward')}</Button> : null}
          {dutyHas('verify') ? <VerifyBox caseId={childCase.id} /> : null}
          {dutyHas('order') ? <CwcBox /> : null}
          {dutyHas('card') ? <Button onClick={() => store.approveCard(childCase.id)}>{t('cwc.approve')}</Button> : null}
          {dutyHas('close') ? <CloseBox caseId={childCase.id} /> : null}
          {dutyHas('schemes') ? <RehabPanel /> : null}
          {dutyHas('care') ? <CciPanel /> : null}
          {dutyHas('followup') ? <DcpuPanel /> : null}
          {dutyHas('legal') ? (
            <Button variant="secondary" onClick={() => setTab('legal')}>
              {t('duty.openLegal')}
            </Button>
          ) : null}
          {dutyHas('relief') ? (
            <Button variant="secondary" onClick={() => setTab('relief')}>
              {t('duty.openRelief')}
            </Button>
          ) : null}
          {dutyHas('sir') ? (
            <Button variant="secondary" onClick={() => setTab('sir')}>
              {t('duty.openSir')}
            </Button>
          ) : null}
          {dutyHas('production') ? (
            <Button variant="secondary" onClick={() => setTab('production')}>
              {t('duty.openProduction')}
            </Button>
          ) : null}
          {dutyHas('review') ? (
            <div className="flex flex-wrap gap-2">
              {tabIds
                .filter((id) => id !== 'journey' && id !== 'action')
                .map((id) => (
                  <Button key={id} variant="secondary" onClick={() => setTab(id)}>
                    {t(`track.tabs.${id}`)}
                  </Button>
                ))}
            </div>
          ) : null}
        </div>
      </Section> : null}
      {active === 'record' ? <div className="grid gap-4 lg:grid-cols-2">
        <Section title={t('case.child')}>
          <DetailGrid
            rows={[
              [t('case.age'), t('case.years', { age: childCase.age })],
              [t('case.gender'), t(`gender.${childCase.gender}`)],
              ...(view.rescue === 'full'
                ? ([
                    [t('case.dob'), formatDate(childCase.dob, locale)],
                    [t('case.religion'), t(`religion.${childCase.religion}`)],
                    [t('case.caste'), t(`caste.${childCase.caste}`)],
                  ] as [string, string][])
                : []),
              ...(view.sensitive
                ? ([
                    [t('case.aadhaar'), childCase.aadhaarLast4 || t('common.none')],
                    [t('case.income'), formatMoney(childCase.familyIncome, locale)],
                    [t('case.bank'), childCase.bankAccount || t('common.none')],
                    [t('case.ifsc'), childCase.ifsc || t('common.none')],
                  ] as [string, string][])
                : []),
              ...(view.family
                ? ([
                    [t('case.guardian'), `${childCase.guardianName} (${t(`relation.${childCase.guardianRelation}`)})`],
                    [t('case.phone'), childCase.guardianPhone || t('common.none')],
                    ...profileRows(childCase, t),
                  ] as [string, string][])
                : []),
            ]}
          />
        </Section>
        <Section title={t('case.rescue')}>
          <DetailGrid
            rows={
              view.rescue === 'brief'
                ? [
                    [t('case.rescueDate'), formatDate(childCase.rescueDate, locale)],
                    [t('case.place'), pickText(locale, childCase.rescuePlace, childCase.rescuePlaceHi)],
                  ]
                : [
                    [t('case.rescueDate'), formatDate(childCase.rescueDate, locale)],
                    [t('profile.rescueTime'), childCase.profile.rescueTime || t('common.none')],
                    [t('case.place'), pickText(locale, childCase.rescuePlace, childCase.rescuePlaceHi)],
                    [t('case.block'), blockName(childCase.blockId, locale)],
                    [t('case.station'), stationName(childCase.stationId, locale)],
                    [t('case.employer'), childCase.employerName],
                    [t('case.work'), pickText(locale, childCase.natureOfWork, childCase.natureOfWorkHi)],
                    [t('case.agency'), t(`agency.${childCase.rescueAgency}`)],
                    [t('case.geo'), `${pickText(locale, childCase.geoLabel, childCase.geoLabelHi)} (${childCase.lat.toFixed(3)}, ${childCase.lng.toFixed(3)})`],
                    ...(view.sensitive ? ([[t('case.compensation'), formatMoney(childCase.compensation, locale)]] as [string, string][]) : []),
                    [t('files.photo'), childCase.photoFileName || t('files.none')],
                    [t('files.memo'), childCase.memoFileName || t('files.none')],
                    [t('files.fir'), childCase.firFileName || t('files.none')],
                  ]
            }
          />
        </Section>
      </div> : null}
      {active === 'production' && view.order ? <ProductionPanel key={`production-${childCase.id}`} childCase={childCase} /> : null}
      {active === 'legal' ? <LegalPanel /> : null}
      {active === 'relief' && (view.sensitive || user.role === 'lc') && childCase.status !== 'draft' ? (
        <div className="grid gap-3">
          <div className="flex flex-wrap gap-1">
            {(['package', 'funds', 'cmrf'] as const).map((part) => (
              <button
                key={part}
                type="button"
                className={`min-h-9 cursor-pointer border px-3 text-sm font-semibold ${reliefPart === part ? 'border-ink bg-ink text-white' : 'border-ink/30 bg-white'}`}
                onClick={() => setReliefPart(part)}
              >
                {t(`track.reliefParts.${part}`)}
              </button>
            ))}
          </div>
          <ReliefPanel key={`relief-${childCase.id}-${reliefPart}`} childCase={childCase} part={reliefPart} />
        </div>
      ) : null}
      {active === 'schemes' ? <RehabPanel /> : null}
      {active === 'order' && view.order && !childCase.cwc ? <Notice>{t('common.none')}</Notice> : null}
      {active === 'order' && view.order && childCase.cwc ? (
        <Section title={t('cwc.title')}>
          <p className="rounded-2xl bg-slate-50 px-4 py-3">{pickText(locale, childCase.cwc.inquiryNote, childCase.cwc.inquiryNoteHi)}</p>
          <DetailGrid
            rows={[
              [t('cwc.placement'), `${t(`placement.${childCase.cwc.placement}`)}${childCase.cwc.fitPersonName ? ` — ${childCase.cwc.fitPersonName}` : ''}`],
              [t('finalOrder.title'), t(`finalOrder.${childCase.cwc.finalOrderType ?? finalOrderFor(childCase.cwc.placement)}`)],
              [t('cwc.orderOn'), formatDate(childCase.cwc.orderDate, locale)],
              [t('cwc.sir'), childCase.cwc.sirFileName || t('common.none')],
              [t('card.title'), childCase.cwc.cardApproved ? t('cwc.approved') : t('card.noStamp')],
            ]}
          />
        </Section>
      ) : null}
      {active === 'sir' && showSir ? <SirPanel key={`sir-${childCase.id}`} childCase={childCase} /> : null}
      {active === 'care' ? <CciPanel /> : null}
      {active === 'monitor' ? <DcpuPanel /> : null}
    </div>
  )

  function CwcBox() {
    const [note, setNote] = useState('')
    const [noteHi, setNoteHi] = useState('')
    const [fit, setFit] = useState('')
    const [orderDate, setOrderDate] = useState(todayISO())
    const [sir, setSir] = useState('')
    const [outcome, setOutcome] = useState<'family' | 'cci' | 'fit' | 'transfer'>('family')
    const outcomes = {
      family: { placement: 'parent' as Placement, order: 'restored_family' as FinalOrderType },
      cci: { placement: 'cci' as Placement, order: 'institutional' as FinalOrderType },
      fit: { placement: 'fit_person' as Placement, order: 'kinship' as FinalOrderType },
      transfer: { placement: 'parent' as Placement, order: 'transferred' as FinalOrderType },
    }
    const producedHours = childCase?.producedOn ? Math.round(hoursSince(childCase.rescueDate) - hoursSince(childCase.producedOn)) : null
    const sirDone = SIR_PARTS.filter((key) => (key === 'education' ? Boolean(childCase?.sir.schoolStatus) : Boolean(childCase?.sir[key]))).length
    return (
      <div className="grid gap-3">
        <section className="border border-ink bg-white">
          <h3 className="border-b border-ink bg-[#f4f6f8] px-3 py-2 text-sm font-bold uppercase">{t('cwc.summary')}</h3>
          <DetailGrid
            rows={[
              [t('case.id'), childCase?.childId ?? ''],
              [t('case.name'), name],
              [t('case.age'), t('case.years', { age: childCase?.age ?? 0 })],
              [t('case.district'), districtLabel(childCase?.districtId ?? '', locale)],
              [t('case.rescueDate'), formatDate(childCase?.rescueDate ?? '', locale)],
              [t('case.place'), pickText(locale, childCase?.rescuePlace ?? '', childCase?.rescuePlaceHi ?? '')],
              [t('case.employer'), childCase?.employerName || t('common.none')],
            ]}
          />
        </section>
        <section className="border border-ink bg-white px-3 py-2">
          <h3 className="text-sm font-bold uppercase">{t('cwc.timelines')}</h3>
          <p className="text-sm">
            {producedHours === null
              ? t('cwc.notProduced')
              : producedHours <= 24
                ? t('cwc.within24')
                : t('cwc.late24', { hours: producedHours })}
          </p>
        </section>
        <section className="border border-ink bg-white px-3 py-2">
          <h3 className="text-sm font-bold uppercase">{t('cwc.sir')}</h3>
          <p className="text-sm">{t('sir.progress', { done: sirDone, total: SIR_PARTS.length })}</p>
          <Button variant="secondary" className="mt-2" onClick={() => setTab('sir')}>
            {t('cwc.sir')}
          </Button>
        </section>
        <Field label={t('cwc.note')}>
          <TextArea value={note} onChange={(event) => setNote(event.target.value)} />
        </Field>
        <Field label={t('cwc.noteHi')}>
          <TextArea value={noteHi} onChange={(event) => setNoteHi(event.target.value)} />
        </Field>
        <FileField
          label={t('cwc.sir')}
          hint={t('files.none')}
          action={t('files.choose')}
          value={sir}
          onPick={setSir}
        />
        <p>{t('cwc.sirHelp')}</p>
        <fieldset>
          <legend className="mb-2 font-semibold">{t('cwc.four')}</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {(
              [
                ['family', 'cwc.outFamily'],
                ['cci', 'cwc.outCci'],
                ['fit', 'cwc.outFit'],
                ['transfer', 'cwc.outTransfer'],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className={`flex min-h-11 cursor-pointer items-center gap-2 border px-3 text-sm font-semibold ${outcome === key ? 'border-ink bg-brand-50' : 'border-ink/30'}`}>
                <input type="radio" name="cwc-outcome" checked={outcome === key} onChange={() => setOutcome(key)} />
                {t(label)}
              </label>
            ))}
          </div>
        </fieldset>
        {outcome === 'fit' ? (
          <Field label={t('cwc.fit')}>
            <TextInput value={fit} onChange={(event) => setFit(event.target.value)} />
          </Field>
        ) : null}
        <Field label={t('cwc.orderDate')}>
          <TextInput type="date" value={orderDate} onChange={(event) => setOrderDate(event.target.value)} />
        </Field>
        <Button
          onClick={() =>
            store.passCwcOrder(childCase!.id, {
              inquiryNote: note,
              inquiryNoteHi: noteHi || note,
              sirFileName: sir,
              placement: outcomes[outcome].placement,
              fitPersonName: outcome === 'fit' ? fit : '',
              orderDate,
              finalOrderType: outcomes[outcome].order,
            })
          }
        >
          {t('cwc.pass')}
        </Button>
      </div>
    )
  }

  function LegalPanel() {
    const [open, setOpen] = useState(false)
    const [title, setTitle] = useState('')
    const [titleHi, setTitleHi] = useState('')
    const [detail, setDetail] = useState('')
    const [detailHi, setDetailHi] = useState('')
    const [date, setDate] = useState(todayISO())
    const [actId, setActId] = useState(childCase?.acts[0] ?? 'clpra')
    const [fileName, setFileName] = useState('')
    if (!childCase || !user || !caseView(user).legal) return null
    return (
      <Section title={t('legal.title')}>
        <DetailGrid
          rows={[
            [t('case.fir'), childCase.firNo || t('common.none')],
            [t('case.acts'), childCase.acts.map((item) => pickText(locale, actById(item)?.name ?? item, actById(item)?.nameHi ?? '')).join(' · ')],
            [t('case.compensation'), formatMoney(childCase.compensation, locale)],
            [t('compStatus.title'), t(`compStatus.${childCase.compensationStatus}`)],
          ]}
        />
        <div className="mt-4 grid gap-2">
          <p className="font-semibold">{t('prosecution.title')}</p>
          <ProsecutionSteps stage={childCase.prosecutionStage} />
          {user && canUpdateProsecution(user, childCase) ? <StageSelect childCase={childCase} /> : null}
        </div>
        <div className="grid gap-2">
          <p className="font-semibold">{t('compStatus.title')}</p>
          {user && canUpdateCompensation(user, childCase) ? <CompensationSelect childCase={childCase} /> : null}
        </div>
        {childCase.legalEvents.length === 0 ? <p className="mt-3">{t('legal.empty')}</p> : null}
        <ol className="mt-3 grid gap-3">
          {childCase.legalEvents.map((event) => (
            <li key={event.id} className="overflow-hidden rounded-2xl border border-slate-200">
              <div className="grid gap-1 bg-slate-50 px-4 py-3 sm:grid-cols-[8rem_1fr] sm:items-baseline">
                <p className="text-sm font-semibold text-brand-800">{formatDate(event.date, locale)}</p>
                <p className="font-semibold">{pickText(locale, event.title, event.titleHi)}</p>
              </div>
              <p className="px-4 py-3">{pickText(locale, event.detail, event.detailHi)}</p>
              {event.fileName ? (
                <p className="px-4 pb-3 text-sm text-slate-600">
                  {t('files.attached')}: {event.fileName}
                </p>
              ) : null}
            </li>
          ))}
        </ol>
        {user && canAddLegal(user, childCase) ? (
          open ? (
            <div className="mt-4 grid gap-3">
              <Field label={t('legal.eventTitle')}>
                <TextInput value={title} onChange={(event) => setTitle(event.target.value)} />
              </Field>
              <Field label={t('legal.eventTitleHi')}>
                <TextInput value={titleHi} onChange={(event) => setTitleHi(event.target.value)} />
              </Field>
              <Field label={t('legal.detail')}>
                <TextArea value={detail} onChange={(event) => setDetail(event.target.value)} />
              </Field>
              <Field label={t('legal.detailHi')}>
                <TextArea value={detailHi} onChange={(event) => setDetailHi(event.target.value)} />
              </Field>
              <Field label={t('legal.date')}>
                <TextInput type="date" value={date} onChange={(event) => setDate(event.target.value)} />
              </Field>
              <FileField
                label={t('legal.file')}
                hint={t('files.hint')}
                action={t('files.choose')}
                value={fileName}
                onPick={setFileName}
              />
              <Field label={t('legal.act')}>
                <SelectInput value={actId} onChange={(event) => setActId(event.target.value)}>
                  {acts.map((act) => (
                    <option key={act.id} value={act.id}>
                      {pickText(locale, act.name, act.nameHi)}
                    </option>
                  ))}
                </SelectInput>
              </Field>
              <Button
                onClick={() => {
                  store.addLegalEvent(childCase.id, {
                    date,
                    title,
                    titleHi: titleHi || title,
                    detail,
                    detailHi: detailHi || detail,
                    actId,
                    fileName,
                  })
                  setOpen(false)
                  setTitle('')
                  setDetail('')
                  setFileName('')
                }}
              >
                {t('legal.save')}
              </Button>
            </div>
          ) : (
            <Button className="mt-4" variant="secondary" onClick={() => setOpen(true)}>
              {t('legal.add')}
            </Button>
          )
        ) : null}
      </Section>
    )
  }

  function RehabPanel() {
    const [rows, setRows] = useState<RehabEntry[]>(childCase?.rehab ?? [])
    if (!childCase || !user || caseView(user).schemes === 'hidden') return null
    const ownOnly = caseView(user).ownSchemesOnly
    const inDepartment = (schemeId: string) => {
      const scheme = schemeById(schemeId)
      if (!scheme) return false
      if (!ownOnly) return true
      return canRehab(user, childCase, scheme.department)
    }
    const recommended = rows.filter((entry) => {
      const scheme = schemeById(entry.schemeId)
      return Boolean(scheme && schemeGate(scheme, childCase).open && inDepartment(entry.schemeId))
    })
    const closed = schemes.filter((scheme) => {
      const gate = schemeGate(scheme, childCase)
      return Boolean(gate.reasonKey) && inDepartment(scheme.id)
    })
    const focus = recommended.find((entry) => entry.schemeId === schemeFocus) ?? recommended[0]
    const editable = recommended.some((entry) => {
      const scheme = schemeById(entry.schemeId)
      return scheme ? canRehab(user, childCase, scheme.department) : false
    })
    return (
      <Section title={t('rehab.title')}>
        {closed.length > 0 ? (
          <ul className="grid gap-1 text-sm text-slate-600">
            {closed.map((scheme) => (
              <li key={scheme.id}>
                <span className="font-semibold">{pickText(locale, scheme.name, scheme.nameHi)}</span>
                {' — '}
                {t('track.notRequired')}. {t(schemeGate(scheme, childCase).reasonKey ?? 'track.notRequired')}
              </li>
            ))}
          </ul>
        ) : null}
        {recommended.length === 0 ? <p>{t('rehab.empty')}</p> : null}
        <div className="flex flex-wrap gap-1">
          {recommended.map((entry) => {
            const scheme = schemeById(entry.schemeId)
            if (!scheme) return null
            const on = entry.schemeId === focus?.schemeId
            return (
              <button
                key={entry.schemeId}
                type="button"
                className={`min-h-9 cursor-pointer border px-3 text-sm font-semibold ${on ? 'border-ink bg-ink text-white' : 'border-ink/30 bg-white'}`}
                onClick={() => setSchemeFocus(entry.schemeId)}
              >
                {pickText(locale, scheme.name, scheme.nameHi)}
              </button>
            )
          })}
        </div>
        <ul className="grid gap-4">
          {recommended.filter((entry) => entry.schemeId === focus?.schemeId).map((entry) => {
            const scheme = schemeById(entry.schemeId)
            if (!scheme) return null
            const mine = canRehab(user, childCase, scheme.department)
            return (
              <li key={entry.schemeId} className="overflow-hidden rounded-2xl border border-slate-200">
                <div className="grid gap-1 bg-slate-50 px-4 py-3 sm:grid-cols-[1fr_auto] sm:items-center">
                  <p className="font-semibold">{pickText(locale, scheme.name, scheme.nameHi)}</p>
                  <p className="text-sm text-slate-600">
                    {t(`dept.${scheme.department}`)} · {mine ? t('rehab.yours') : t('rehab.others')}
                  </p>
                </div>
                <div className="grid gap-3 p-4">
                <DetailGrid rows={[[t('rehab.why'), pickText(locale, scheme.reason, scheme.reasonHi)]]} />
                <label className="mt-2 flex min-h-12 items-center gap-3 font-semibold">
                  <input
                    type="checkbox"
                    className="h-5 w-5"
                    checked={entry.enrolled}
                    disabled={!mine}
                    onChange={(event) =>
                      setRows((current) =>
                        current.map((item) => (item.schemeId === entry.schemeId ? { ...item, enrolled: event.target.checked } : item)),
                      )
                    }
                  />
                  {t('rehab.enrolled')}
                </label>
                <div className="mt-2 grid gap-3">
                  <Field label={t('rehab.note')}>
                    <TextInput
                      value={entry.sanctionNote}
                      disabled={!mine}
                      onChange={(event) =>
                        setRows((current) =>
                          current.map((item) =>
                            item.schemeId === entry.schemeId ? { ...item, sanctionNote: event.target.value } : item,
                          ),
                        )
                      }
                    />
                  </Field>
                  <Field label={t('rehab.noteHi')}>
                    <TextInput
                      value={entry.sanctionNoteHi}
                      disabled={!mine}
                      onChange={(event) =>
                        setRows((current) =>
                          current.map((item) =>
                            item.schemeId === entry.schemeId ? { ...item, sanctionNoteHi: event.target.value } : item,
                          ),
                        )
                      }
                    />
                  </Field>
                  <FileField
                    label={t('rehab.file')}
                    hint={t('files.hint')}
                    action={t('files.choose')}
                    value={entry.sanctionFile ?? ''}
                    disabled={!mine}
                    onPick={(fileName) =>
                      setRows((current) =>
                        current.map((item) => (item.schemeId === entry.schemeId ? { ...item, sanctionFile: fileName } : item)),
                      )
                    }
                  />
                  <Field label={t('rehab.dbt')}>
                    <SelectInput
                      value={entry.dbtStatus}
                      disabled={!mine}
                      onChange={(event) =>
                        setRows((current) =>
                          current.map((item) =>
                            item.schemeId === entry.schemeId
                              ? { ...item, dbtStatus: event.target.value as DbtStatus }
                              : item,
                          ),
                        )
                      }
                    >
                      {(['pending', 'processing', 'credited'] as DbtStatus[]).map((item) => (
                        <option key={item} value={item}>
                          {t(`dbt.${item}`)}
                        </option>
                      ))}
                    </SelectInput>
                  </Field>
                </div>
                </div>
              </li>
            )
          })}
        </ul>
        {editable ? (
          <Button className="mt-4" onClick={() => store.saveRehab(childCase.id, rows)}>
            {t('rehab.save')}
          </Button>
        ) : null}
      </Section>
    )
  }

  function CciPanel() {
    const [education, setEducation] = useState('')
    const [educationHi, setEducationHi] = useState('')
    const [health, setHealth] = useState('')
    const [healthHi, setHealthHi] = useState('')
    const [counselling, setCounselling] = useState('')
    const [counsellingHi, setCounsellingHi] = useState('')
    const [fileName, setFileName] = useState('')
    if (!childCase || !user || !caseView(user).care) return null
    return (
      <Section title={t('cci.title')}>
        {childCase.cciNotes.length === 0 ? <p>{t('cci.empty')}</p> : null}
        <ul className="grid gap-3">
          {childCase.cciNotes.map((note) => (
            <li key={note.id} className="overflow-hidden rounded-2xl border border-slate-200">
              <p className="bg-slate-50 px-4 py-3 font-semibold">{formatDate(note.date, locale)}</p>
              <div className="p-4">
              <DetailGrid
                rows={[
                  [t('cci.education'), pickText(locale, note.education, note.educationHi)],
                  [t('cci.health'), pickText(locale, note.health, note.healthHi)],
                  [t('cci.counselling'), pickText(locale, note.counselling, note.counsellingHi)],
                ]}
              />
              {note.fileName ? (
                <p className="mt-3">
                  {t('files.attached')}: {note.fileName}
                </p>
              ) : null}
              </div>
            </li>
          ))}
        </ul>
        {canAddCciNote(user, childCase) ? (
          <div className="mt-4 grid gap-3">
            <Field label={t('cci.education')}>
              <TextArea value={education} onChange={(event) => setEducation(event.target.value)} />
            </Field>
            <Field label={t('cci.eduHi')}>
              <TextArea value={educationHi} onChange={(event) => setEducationHi(event.target.value)} />
            </Field>
            <Field label={t('cci.health')}>
              <TextArea value={health} onChange={(event) => setHealth(event.target.value)} />
            </Field>
            <Field label={t('cci.healthHi')}>
              <TextArea value={healthHi} onChange={(event) => setHealthHi(event.target.value)} />
            </Field>
            <Field label={t('cci.counselling')}>
              <TextArea value={counselling} onChange={(event) => setCounselling(event.target.value)} />
            </Field>
            <Field label={t('cci.counselHi')}>
              <TextArea value={counsellingHi} onChange={(event) => setCounsellingHi(event.target.value)} />
            </Field>
            <FileField
              label={t('cci.file')}
              hint={t('files.hint')}
              action={t('files.choose')}
              value={fileName}
              onPick={setFileName}
            />
            <Button
              onClick={() =>
                store.addCciNote(childCase.id, {
                  date: todayISO(),
                  education,
                  educationHi: educationHi || education,
                  health,
                  healthHi: healthHi || health,
                  counselling,
                  counsellingHi: counsellingHi || counselling,
                  fileName,
                })
              }
            >
              {t('cci.add')}
            </Button>
          </div>
        ) : null}
      </Section>
    )
  }

  function DcpuPanel() {
    const [note, setNote] = useState(childCase?.reintegration ?? '')
    const [noteHi, setNoteHi] = useState(childCase?.reintegrationHi ?? '')
    if (!childCase || !user || !caseView(user).reintegration) return null
    return (
      <Section title={t('dcpu.title')}>
        <p>{pickText(locale, childCase.reintegration, childCase.reintegrationHi) || t('common.none')}</p>
        {user && canReintegration(user, childCase) ? (
          <div className="mt-3 grid gap-3">
            <Field label={t('dcpu.note')}>
              <TextArea value={note} onChange={(event) => setNote(event.target.value)} />
            </Field>
            <Field label={t('dcpu.noteHi')}>
              <TextArea value={noteHi} onChange={(event) => setNoteHi(event.target.value)} />
            </Field>
            <Button onClick={() => store.saveReintegration(childCase.id, note, noteHi || note)}>{t('dcpu.save')}</Button>
          </div>
        ) : null}
      </Section>
    )
  }
}

// Standalone (not nested in CaseDetail) so their local state survives store updates.
function CloseBox({ caseId }: { caseId: string }) {
  const { t } = useTranslation()
  const store = useStore()
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState<ClosureReason>('rehab_complete')
  const [note, setNote] = useState('')
  if (!open) {
    return (
      <Button variant="secondary" onClick={() => setOpen(true)}>
        {t('closure.start')}
      </Button>
    )
  }
  return (
    <div className="grid gap-3 rounded-xl border border-slate-200 p-3">
      <p className="font-semibold">{t('closure.title')}</p>
      <p>{t('closure.help')}</p>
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
      <div className="flex flex-wrap gap-3">
        <Button disabled={!note.trim()} onClick={() => store.closeCase(caseId, reason, note)}>
          {t('closure.confirm')}
        </Button>
        <Button variant="secondary" onClick={() => setOpen(false)}>
          {t('common.cancel')}
        </Button>
      </div>
    </div>
  )
}

function VerifyBox({ caseId }: { caseId: string }) {
  const { t } = useTranslation()
  const store = useStore()
  const [reason, setReason] = useState('')
  return (
    <div className="grid gap-3">
      <Button onClick={() => store.verifyCase(caseId)}>{t('case.verify')}</Button>
      <Field label={t('case.returnReason')}>
        <TextArea value={reason} onChange={(event) => setReason(event.target.value)} />
      </Field>
      <Button variant="danger" disabled={!reason.trim()} onClick={() => store.returnCase(caseId, reason)}>
        {t('case.return')}
      </Button>
    </div>
  )
}

function StageSelect({ childCase }: { childCase: ChildCase }) {
  const { t } = useTranslation()
  const store = useStore()
  const [stage, setStage] = useState<ProsecutionStage>(childCase.prosecutionStage)
  return (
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
      <Button variant="secondary" disabled={stage === childCase.prosecutionStage} onClick={() => store.setProsecution(childCase.id, stage)}>
        {t('common.save')}
      </Button>
    </div>
  )
}

function CompensationSelect({ childCase }: { childCase: ChildCase }) {
  const { t } = useTranslation()
  const store = useStore()
  const [status, setStatus] = useState<CompensationStatus>(childCase.compensationStatus)
  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="min-w-56 flex-1">
        <Field label={t('compStatus.update')}>
          <SelectInput value={status} onChange={(event) => setStatus(event.target.value as CompensationStatus)}>
            {COMPENSATION_ORDER.map((item) => (
              <option key={item} value={item}>
                {t(`compStatus.${item}`)}
              </option>
            ))}
          </SelectInput>
        </Field>
      </div>
      <Button variant="secondary" disabled={status === childCase.compensationStatus} onClick={() => store.setCompensation(childCase.id, status)}>
        {t('common.save')}
      </Button>
    </div>
  )
}

function blockName(id: string, locale: 'en' | 'hi') {
  const block = blockById(id)
  return block ? pickText(locale, block.name, block.nameHi) : id
}

function stationName(id: string, locale: 'en' | 'hi') {
  const station = stationById(id)
  return station ? pickText(locale, station.name, station.nameHi) : id
}
