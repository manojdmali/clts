// "Case file": what has been recorded so far, in case order. Read-only; the forms are under "Next step".

import { useTranslation } from 'react-i18next'
import { Fold, ProsecutionSteps, TransferNote, districtLabel } from '../../components/caseUi.tsx'
import { FileName } from '../../components/FileName.tsx'
import { DetailGrid } from '../../components/ui.tsx'
import { actById, committeeLabel, departmentLabel, institutionLabel } from '../../data/masters.ts'
import { schemeGate } from '../../lib/eligibility.ts'
import { formatDate, formatMoney, pickText } from '../../lib/format.ts'
import { schemeById } from '../../lib/schemes.ts'
import { finalOrderFor } from '../../store/records.ts'
import { useStore } from '../../store/Store.tsx'
import type { ChildCase } from '../../store/types.ts'
import { DEPARTMENT_OF, caseView } from '../../store/workflow.ts'
import { ProductionPanel, ReliefPanel, SirPanel } from './RecordPanels.tsx'

const SUB = 'mt-1 text-sm font-bold text-brand-800'

export function CaseFile({ childCase }: { childCase: ChildCase }) {
  const { t } = useTranslation()
  const { user, locale, users } = useStore()
  if (!user) return null
  const view = caseView(user)
  const none = t('common.none')
  const cwc = childCase.cwc
  const afterVerify = !['draft', 'registered', 'forwarded_locked'].includes(childCase.status)
  const showSir = ['cwc', 'dcpu', 'ls', 'dm', 'admin'].includes(user.role) && afterVerify
  const showRelief = (view.sensitive || user.role === 'lc') && childCase.status !== 'draft'
  const visible = childCase.rehab.flatMap((entry) => {
    const scheme = schemeById(entry.schemeId)
    if (!scheme || (view.ownSchemesOnly && DEPARTMENT_OF[user.role] !== scheme.department)) return []
    const gate = schemeGate(scheme, childCase)
    return gate.open || gate.reasonKey ? [{ entry, scheme, gate }] : []
  })
  const open = visible.filter((item) => item.gate.open)
  const history = caseHistory(childCase)

  return (
    <div className="grid gap-2">
      <p className="text-sm text-slate-600">{t('step.fileLede')}</p>
      {view.legal ? (
        <Fold title={t('legal.title')} note={`${t(`prosecution.${childCase.prosecutionStage}`)} · ${t(`compStatus.${childCase.compensationStatus}`)}`}>
          <DetailGrid
            rows={[
              [t('case.fir'), childCase.firNo || none],
              [t('case.acts'), childCase.acts.map((item) => pickText(locale, actById(item)?.name ?? item, actById(item)?.nameHi ?? '')).join(' · ') || none],
              [t('relief.ipc'), childCase.lawSections || none],
              [t('relief.otherLaws'), childCase.otherLaws || none],
              [t('form.remark'), childCase.profile.legalRemark || none],
            ]}
          />
          <h3 className={SUB}>{t('prosecution.title')}</h3>
          <ProsecutionSteps stage={childCase.prosecutionStage} />
          <h3 className={SUB}>{t('compStatus.title')}</h3>
          <DetailGrid
            rows={[
              [t('case.status'), t(`compStatus.${childCase.compensationStatus}`)],
              [t('compStatus.amount'), childCase.compensation ? formatMoney(childCase.compensation, locale) : t('common.notRecorded')],
              [t('compStatus.noticeNo'), childCase.compensationNotice.no || none],
              [t('compStatus.noticeDate'), childCase.compensationNotice.date ? formatDate(childCase.compensationNotice.date, locale) : none],
            ]}
          />
          {childCase.legalEvents.length === 0 ? <p>{t('legal.empty')}</p> : null}
          <ol className="grid gap-2">
            {childCase.legalEvents.map((event) => (
              <li key={event.id} className="rounded-xl border border-slate-200 px-3 py-2">
                <p className="font-semibold">
                  {formatDate(event.date, locale)} · {pickText(locale, event.title, event.titleHi)}
                </p>
                <p className="text-sm">{pickText(locale, event.detail, event.detailHi)}</p>
                {event.fileName ? (
                  <p className="text-sm text-slate-600">
                    {t('files.attached')}: <FileName name={event.fileName} />
                  </p>
                ) : null}
              </li>
            ))}
          </ol>
        </Fold>
      ) : null}

      {view.order ? (
        <Fold title={t('step.committee')} note={cwc ? `${t(`placement.${cwc.placement}`)} · ${formatDate(cwc.orderDate, locale)}` : t('step.noOrder')}>
          <TransferNote childCase={childCase} locale={locale} />
          <DetailGrid
            rows={[
              [t('form.referredTo'), committeeLabel(childCase.referral.districtId, locale)],
              [t('form.referredOn'), childCase.referral.date ? formatDate(childCase.referral.date, locale) : none],
            ]}
          />
          <h3 className={SUB}>{t('step.do.production')}</h3>
          <ProductionPanel childCase={childCase} readOnly />
          {showSir ? (
            <>
              <h3 className={SUB}>{t('cwc.sir')}</h3>
              <SirPanel childCase={childCase} readOnly />
            </>
          ) : null}
          {cwc ? (
            <>
              <h3 className={SUB}>{t('step.orderTitle')}</h3>
              <p className="rounded-xl bg-slate-50 px-3 py-2">{pickText(locale, cwc.inquiryNote, cwc.inquiryNoteHi)}</p>
              <DetailGrid
                rows={[
                  [t('cwc.placement'), `${t(`placement.${cwc.placement}`)}${cwc.fitPersonName ? ` — ${cwc.fitPersonName}` : ''}`],
                  ...(cwc.institutionId ? ([[t('cwc.institution'), institutionLabel(cwc.institutionId, locale)]] as [string, string][]) : []),
                  [t('finalOrder.title'), t(`finalOrder.${cwc.finalOrderType ?? finalOrderFor(cwc.placement)}`)],
                  [t('cwc.orderOn'), formatDate(cwc.orderDate, locale)],
                  [t('card.title'), cwc.cardApproved ? t('cwc.approved') : t('card.noStamp')],
                ]}
              />
            </>
          ) : null}
        </Fold>
      ) : null}

      {view.schemes !== 'hidden' || showRelief ? (
        <Fold title={t('step.benefits')} note={open.length > 0 ? t('step.enrolledOf', { done: open.filter((item) => item.entry.enrolled).length, total: open.length }) : none}>
          {visible.length === 0 ? <p>{t('rehab.empty')}</p> : null}
          <ul className="grid gap-2">
            {visible.map(({ entry, scheme, gate }) => (
              <li key={scheme.id} className="grid gap-0.5 rounded-xl border border-slate-200 px-3 py-2">
                <p className="font-semibold">{pickText(locale, scheme.name, scheme.nameHi)}</p>
                <p className="text-sm text-slate-700">
                  {departmentLabel(scheme.department, locale)} ·{' '}
                  {!gate.open
                    ? `${t('track.notRequired')}. ${t(gate.reasonKey ?? 'track.notRequired')}`
                    : entry.enrolled
                      ? `${entry.completed ? `${t('rehab.completed')}${entry.completedOn ? ` (${formatDate(entry.completedOn, locale)})` : ''}` : t('rehab.enrolled')} · ${t('rehab.dbt')}: ${t(`dbt.${entry.dbtStatus}`)}`
                      : t('step.notEnrolled')}
                </p>
                {entry.sanctionNote || entry.sanctionFile ? (
                  <p className="text-sm text-slate-600">
                    {[pickText(locale, entry.sanctionNote, entry.sanctionNoteHi), entry.sanctionFile].filter(Boolean).join(' · ')}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
          {showRelief ? (
            <>
              <h3 className={SUB}>{t('relief.title')}</h3>
              <ReliefPanel childCase={childCase} readOnly />
            </>
          ) : null}
        </Fold>
      ) : null}

      {view.care ? (
        <Fold title={t('cci.title')} note={childCase.cciNotes.length ? t('step.notes', { count: childCase.cciNotes.length }) : t('cci.empty')}>
          {childCase.admission ? (
            <DetailGrid
              rows={[
                [t('admission.date'), `${formatDate(childCase.admission.date, locale)} · ${institutionLabel(childCase.admission.institutionId, locale)}`],
                [t('admission.health'), childCase.admission.health],
                [t('admission.nutrition'), childCase.admission.nutrition || none],
                [t('admission.plan'), childCase.admission.plan],
              ]}
            />
          ) : null}
          {childCase.cciNotes.length === 0 ? <p>{t('cci.empty')}</p> : null}
          {childCase.cciNotes.map((note) => (
            <div key={note.id} className="grid gap-1">
              <h3 className={SUB}>{formatDate(note.date, locale)}</h3>
              <DetailGrid
                rows={[
                  ...(note.attendance ? ([[t('admission.attendance'), t(`admission.attend.${note.attendance}`)]] as [string, string][]) : []),
                  [t('cci.education'), pickText(locale, note.education, note.educationHi) || none],
                  [t('cci.health'), pickText(locale, note.health, note.healthHi) || none],
                  [t('cci.counselling'), pickText(locale, note.counselling, note.counsellingHi) || none],
                  ...(note.behaviour ? ([[t('cci.behaviour'), pickText(locale, note.behaviour, note.behaviourHi ?? '')]] as [string, string][]) : []),
                  ...(note.progress ? ([[t('cci.progress'), pickText(locale, note.progress, note.progressHi ?? '')]] as [string, string][]) : []),
                  ...(note.fileName ? ([[t('cci.file'), note.fileName]] as [string, string][]) : []),
                ]}
              />
            </div>
          ))}
        </Fold>
      ) : null}

      {view.reintegration ? (
        <Fold title={t('step.do.followup')} note={childCase.followUps.length ? t('dcpu.visits', { count: childCase.followUps.length }) : t('dcpu.none')}>
          {childCase.failureReview ? (
            <DetailGrid
              rows={[
                [t('failure.cause'), `${t(`failure.causes.${childCase.failureReview.cause}`)} · ${formatDate(childCase.failureReview.date, locale)}`],
                [t('failure.note'), childCase.failureReview.note],
              ]}
            />
          ) : null}
          {childCase.followUps.length === 0 ? <p>{t('dcpu.none')}</p> : null}
          <ol className="grid gap-2">
            {childCase.followUps.map((visit) => (
              <li key={visit.id} className="grid gap-0.5 rounded-xl border border-slate-200 px-3 py-2">
                <p className="font-semibold">
                  {visit.date ? `${formatDate(visit.date, locale)} · ` : ''}
                  {t(`visitKind.${visit.kind}`)}
                </p>
                {visit.livingWith ? <p className={`text-sm ${visit.livingWith === 'not_found' ? 'font-semibold text-red-800' : 'text-slate-700'}`}>{t('dcpu.living')}: {t(`livingWith.${visit.livingWith}`)}</p> : null}
                {visit.schooling ? <p className={`text-sm ${visit.schooling === 'dropped_out' ? 'font-semibold text-red-800' : 'text-slate-700'}`}>{t('dcpu.schooling')}: {t(`dcpu.school.${visit.schooling}`)}</p> : null}
                {visit.health ? <p className="text-sm text-slate-700">{t('dcpu.health')}: {visit.health}</p> : null}
                <p>{pickText(locale, visit.note, visit.noteHi)}</p>
                <p className="text-sm text-slate-600">
                  {[visit.byUserId ? officer(visit.byUserId) : '', visit.nextDate ? t('dcpu.planned', { date: formatDate(visit.nextDate, locale) }) : ''].filter(Boolean).join(' · ')}
                </p>
              </li>
            ))}
          </ol>
        </Fold>
      ) : null}

      {view.recommendations && childCase.recommendations.length > 0 ? (
        <Fold title={t('recommend.title')} note={t('recommend.open', { count: childCase.recommendations.filter((item) => !item.answer).length })}>
          <ol className="grid gap-2">
            {childCase.recommendations.map((item) => (
              <li key={item.id} className="grid gap-0.5 rounded-xl border border-slate-200 px-3 py-2">
                <p className="text-sm font-semibold text-slate-600">
                  {formatDate(item.date, locale)} · {officer(item.byUserId)} → {t(`recommend.office.${item.to}`)}
                </p>
                <p>{item.text}</p>
                <p className={`text-sm ${item.answer ? 'text-slate-700' : 'font-semibold text-amber-900'}`}>
                  {item.answer ? `${formatDate(item.answer.date, locale)} · ${officer(item.answer.byUserId)}: ${item.answer.text}` : t('recommend.waiting')}
                </p>
              </li>
            ))}
          </ol>
        </Fold>
      ) : null}

      {view.documents ? (
        <Fold title={t('step.history')} note={t('step.lines', { count: history.length })}>
          <ol className="grid gap-1.5">
            {history.map((item) => (
              <li key={item.key} className="grid gap-x-3 text-sm sm:grid-cols-[8rem_1fr]">
                <span className="font-semibold text-brand-800">{formatDate(item.date, locale)}</span>
                <span>
                  {t(item.text, item.params ?? {})}
                  {item.userId ? <span className="text-slate-600"> · {officer(item.userId)}</span> : null}
                </span>
              </li>
            ))}
          </ol>
        </Fold>
      ) : null}
    </div>
  )

  function officer(id: string) {
    const person = users.find((item) => item.id === id)
    return person ? pickText(locale, person.name, person.nameHi) : id
  }
}

interface HistoryLine {
  key: string
  date: string
  text: string
  params?: Record<string, string>
  userId?: string
}

/** Dated facts on the record, plus the actions officers logged on it. A logged action replaces its dated fact. */
function caseHistory(childCase: ChildCase): HistoryLine[] {
  const logged = childCase.workLog
  const has = (action: string) => logged.some((entry) => entry.action === action)
  const lines: HistoryLine[] = []
  if (childCase.producedOn) lines.push({ key: 'produced', date: childCase.producedOn, text: 'step.event.produced' })
  if (childCase.referral.date && childCase.referral.date !== childCase.producedOn) lines.push({ key: 'referred', date: childCase.referral.date, text: 'step.event.referred' })
  lines.push({ key: 'rescued', date: childCase.rescueDate, text: 'step.event.rescued' })
  if (!has('transfer')) {
    for (const [index, item] of (childCase.transfers ?? []).entries()) {
      lines.push({
        key: `transfer-${index}`,
        date: item.date,
        text: 'audit.transfer',
        params: { childId: childCase.childId, from: districtLabel(item.fromDistrictId, 'en'), to: districtLabel(item.toDistrictId, 'en') },
        userId: item.byUserId,
      })
    }
  }
  if (childCase.cwc && !has('cwc')) lines.push({ key: 'order', date: childCase.cwc.orderDate, text: 'step.event.order' })
  if (childCase.cwc?.cardApproved && !has('card')) lines.push({ key: 'card', date: childCase.cwc.cardDate || childCase.cwc.orderDate, text: 'step.event.card' })
  if (!has('reintegration')) for (const visit of childCase.followUps) if (visit.kind !== 'earlier') lines.push({ key: visit.id, date: visit.date, text: 'step.event.visit', userId: visit.byUserId })
  if (childCase.closure && !has('close')) lines.push({ key: 'close', date: childCase.closure.date, text: 'step.event.closed', userId: childCase.closure.byUserId })
  for (const entry of logged) lines.push({ key: entry.id, date: entry.at, text: entry.summaryKey, params: entry.summaryParams, userId: entry.userId })
  return lines.filter((line) => line.date).sort((a, b) => b.date.localeCompare(a.date))
}
