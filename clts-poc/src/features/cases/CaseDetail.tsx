import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { FileText, IdCard } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { committeeLabel, placeName } from '../../data/masters.ts'
import { BANK_ACCOUNT } from '../../data/memoScan.ts'
import { formatDate, formatDateTime, formatMoney, pickText } from '../../lib/format.ts'
import { useStore } from '../../store/Store.tsx'
import type { ChildCase, User } from '../../store/types.ts'
import { canEditRegistration, canReintegration, canViewCase, caseView, rescueDistrictId } from '../../store/workflow.ts'
import { ChildPortrait, Fold, PhaseBar, ReRescueTag, StatusPill, agencyNames, childLabel, districtLabel } from '../../components/caseUi.tsx'
import { DetailGrid, Notice, Section } from '../../components/ui.tsx'
import { ChangeList } from './Added.tsx'
import { CaseFile } from './CaseFile.tsx'
import { ChildWork, LinkedRecords } from './ChildWork.tsx'
import { FlowMap } from './FlowMap.tsx'
import { NextStep } from './NextStep.tsx'
import { profileRows } from './RecordPanels.tsx'
import { StepsBoard } from './StepsBoard.tsx'
import { WorkingNow } from './WorkingNow.tsx'

const TABS = ['next', 'steps', 'details', 'file'] as const
/** These officers fill no form on a child, so they start at the nine steps. The District Magistrate records follow-up visits. */
const WATCHERS = ['scps', 'admin']

export function CaseDetail() {
  const { id = '' } = useParams()
  const { t } = useTranslation()
  const { user, cases, locale, logView, users } = useStore()
  const childCase = cases.find((item) => item.id === id)
  const watches = Boolean(user && (WATCHERS.includes(user.role) || (user.role === 'dm' && childCase && !canReintegration(user, childCase))))
  const tabs = watches ? TABS.filter((key) => key !== 'next') : TABS
  // Another child or another officer starts at the first tab again.
  const seat = `${id}|${user?.id}`
  const [chosen, setChosen] = useState<{ seat: string; tab: (typeof TABS)[number] }>({ seat, tab: tabs[0] })
  const tab = chosen.seat === seat ? chosen.tab : tabs[0]

  useEffect(() => {
    if (childCase && user && canViewCase(user, childCase)) logView(childCase.id)
  }, [childCase, user, logView])

  if (!user || !childCase || !canViewCase(user, childCase)) {
    return <Notice tone="warn">{t('case.notFound')}</Notice>
  }

  const view = caseView(user)
  const closedBy = childCase.closure?.byUserId ? users.find((item) => item.id === childCase.closure?.byUserId) : undefined
  const closedByName = closedBy ? pickText(locale, closedBy.name, closedBy.nameHi) : ''

  return (
    <div className="grid gap-3">
      <section className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <ChildPortrait childCase={childCase} locale={locale} photoOnly />
          <div className="min-w-0 flex-1 basis-56">
            <h1 className="text-xl font-bold leading-tight">{childLabel(childCase, locale)}</h1>
            <p className="font-mono text-sm text-slate-600">{childCase.childId}</p>
            <p className="text-sm text-slate-700">
              {t('case.years', { age: childCase.age })} · {t(`gender.${childCase.gender}`)} · {districtLabel(childCase.districtId, locale)} · {t('step.rescuedOn', { date: formatDate(childCase.rescueDate, locale) })}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <ReRescueTag childCase={childCase} />
            <StatusPill status={childCase.status} />
            {view.card ? (
              <Link className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-300 px-3 text-sm font-semibold text-brand-800 hover:border-brand-600" to={`/app/cases/${childCase.id}/card`}>
                <IdCard aria-hidden size={16} />
                {childCase.cwc?.cardApproved ? t('card.open') : t('card.draft')}
              </Link>
            ) : null}
          </div>
        </div>
        <PhaseBar childCase={childCase} />
        <WorkingNow childCase={childCase} />
      </section>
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
      <div className="grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-white p-1 sm:flex sm:justify-self-start" role="tablist" aria-label={childLabel(childCase, locale)}>
        {tabs.map((key) => (
          <button
            key={key}
            id={`tab-${key}`}
            type="button"
            role="tab"
            aria-selected={tab === key}
            aria-controls="case-panel"
            className={`min-h-10 cursor-pointer rounded-lg px-3 text-sm font-semibold sm:px-5 ${tab === key ? 'bg-ink text-white' : 'text-ink hover:bg-slate-100'}`}
            onClick={() => setChosen({ seat, tab: key })}
          >
            {t(`step.tabs.${key}`)}
          </button>
        ))}
      </div>
      <div id="case-panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
        {/* Stays mounted, so text typed in a form is still there after a look at the other tabs. */}
        <div hidden={tab !== 'next'}>
          {watches ? null : <NextStep key={`${childCase.id}-${user.id}`} childCase={childCase} />}
        </div>
        {tab === 'steps' ? (
          <div className="grid gap-3">
            <StepsBoard childCase={childCase} />
            <FlowMap childCase={childCase} />
            <Fold title={t('steps.record')} note={t('steps.recordNote')}>
              <ChildWork key={seat} childCase={childCase} />
            </Fold>
          </div>
        ) : null}
        {tab === 'details' ? <ChildDetails user={user} childCase={childCase} /> : null}
        {tab === 'file' ? <CaseFile childCase={childCase} /> : null}
      </div>
    </div>
  )
}

function ChildDetails({ user, childCase }: { user: User; childCase: ChildCase }) {
  const { t } = useTranslation()
  const { locale } = useStore()
  const view = caseView(user)
  const memoEvent = childCase.legalEvents.find((event) => /memo|ज्ञापन/i.test(`${event.title} ${event.titleHi}`))
  const documents: Array<{ key: string; label: string; name: string; missing?: string }> = [
    { key: 'photo', label: t('files.photo'), name: childCase.photoFileName || (childCase.photoDataUrl ? t('files.attached') : ''), missing: childCase.profile.photoReason ? t(`form.photoReason.${childCase.profile.photoReason}`) : '' },
    ...(childCase.memoFileName || memoEvent ? [{ key: 'memo', label: t('files.memo'), name: childCase.memoFileName || (memoEvent ? pickText(locale, memoEvent.title, memoEvent.titleHi) : '') }] : []),
    { key: 'fir', label: t('files.fir'), name: childCase.firFileName || childCase.firNo },
    ...(childCase.sir.fileName ? [{ key: 'sir', label: t('cwc.sir'), name: childCase.sir.fileName }] : []),
    ...childCase.legalEvents
      .filter((event) => event.fileName)
      .map((event) => ({ key: event.id, label: pickText(locale, event.title, event.titleHi), name: event.fileName ?? '' })),
  ]
  return (
    <div className="grid gap-3">
      {canEditRegistration(user, childCase) ? (
        <Link className="justify-self-start font-semibold text-brand-800 underline-offset-2 hover:underline" to={`/app/cases/${childCase.id}/edit`}>
          {t('case.edit')}
        </Link>
      ) : childCase.locked && childCase.status !== 'closed' ? (
        <Notice tone="info">{t('common.locked')}</Notice>
      ) : null}
      {childCase.source === 'memo_scan' ? <Notice tone="ok">{t('case.sourceScan')}</Notice> : null}
      {childCase.source === 'legacy' ? <Notice tone="info">{t('profile.migrated', { id: childCase.profile.legacyId })}</Notice> : null}
      {childCase.source === 'field_app' ? (
        <Notice tone="info">{t('field.sourceNotice', { when: childCase.capturedAt ? formatDateTime(childCase.capturedAt, locale) : '—' })}</Notice>
      ) : null}
      <div className="grid gap-3 lg:grid-cols-2">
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
                    [t('case.income'), childCase.familyIncome == null ? t('common.notRecorded') : formatMoney(childCase.familyIncome, locale)],
                    ...(BANK_ACCOUNT
                      ? [
                          [t('case.bank'), childCase.bankAccount || t('common.none')],
                          [t('case.ifsc'), childCase.ifsc || t('common.none')],
                        ]
                      : []),
                  ] as [string, string][])
                : []),
              ...(view.family
                ? ([
                    [t('case.guardian'), `${childCase.guardianName} (${t(`relation.${childCase.guardianRelation}`)})`],
                    [t('case.phone'), childCase.guardianPhone || (childCase.profile.noPhone ? t('form.noPhone') : t('common.none'))],
                    ...profileRows(childCase, t, locale),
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
                    [t('case.district'), districtLabel(rescueDistrictId(childCase), locale)],
                    [t('case.block'), placeName('block', childCase.blockId, locale) || t('common.none')],
                    [t('case.station'), placeName('station', childCase.stationId, locale) || t('common.none')],
                    [t('case.employer'), childCase.employerName],
                    [t('case.work'), pickText(locale, childCase.natureOfWork, childCase.natureOfWorkHi)],
                    [t('case.agency'), agencyNames(childCase.rescueAgencies, t)],
                    [t('form.referredTo'), `${committeeLabel(childCase.referral.districtId, locale)}${childCase.referral.date ? ` · ${formatDate(childCase.referral.date, locale)}` : ''}`],
                    [t('case.geo'), childCase.lat ? `${pickText(locale, childCase.geoLabel, childCase.geoLabelHi)} (${childCase.lat.toFixed(3)}, ${childCase.lng.toFixed(3)})` : t('common.notRecorded')],
                  ]
            }
          />
        </Section>
      </div>
      {view.documents ? (
        <Section title={t('files.documents')}>
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {documents.map((item) => (
              <li key={item.key} className={`flex items-start gap-2 rounded-xl border px-3 py-2 ${item.name ? 'border-brand-700 bg-brand-50' : 'border-dashed border-slate-300 bg-slate-50'}`}>
                <FileText aria-hidden size={16} className={`mt-0.5 shrink-0 ${item.name ? 'text-brand-800' : 'text-slate-500'}`} />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold">{item.label}</span>
                  <span className="block text-xs break-words text-slate-700">{item.name || item.missing || t('files.none')}</span>
                </span>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}
      {childCase.status === 'draft' || childCase.status === 'registered' ? null : (
        <Section title={t('changes.title')}>
          <p className="text-sm text-slate-700">{t('changes.lede')}</p>
          <ChangeList childCase={childCase} />
        </Section>
      )}
      <LinkedRecords childCase={childCase} />
    </div>
  )
}
