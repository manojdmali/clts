import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ChildPortrait } from '../../components/caseUi.tsx'
import type { CaseStatus } from '../../store/types.ts'
import { STATUS_ORDER } from '../../store/types.ts'
import { caseView } from '../../store/workflow.ts'
import { useStore } from '../../store/Store.tsx'
import type { ChildCase } from '../../store/types.ts'
import { mySeat, schemeProgress, seatPhase, seatsForStage, stagesForSeat, type SeatId, type SeatPhase } from './hub.ts'

export type CaseTab = 'journey' | 'record' | 'action' | 'relief' | 'schemes' | 'legal' | 'order' | 'care' | 'monitor' | 'sir' | 'production'

const NEXT_KEY: Record<CaseStatus, string> = {
  draft: 'next.draft',
  registered: 'next.registered',
  forwarded_locked: 'next.locked',
  ls_verified: 'next.ls',
  cwc_ordered: 'next.cwc',
  rehab_in_progress: 'next.rehab',
  card_issued: 'next.card',
  monitoring: 'next.monitoring',
  closed: 'next.closed',
}

const PHASE_CLASS: Record<SeatPhase, string> = {
  now: 'border-2 border-brand-700 bg-brand-50',
  done: 'border border-brand-700 bg-white',
  later: 'border border-slate-300 bg-slate-50',
  aside: 'border border-dashed border-slate-300 bg-white',
}

export function CaseJourney({
  childCase,
  onOpen,
}: {
  childCase: ChildCase
  onOpen: (tab: CaseTab, schemeId?: string) => void
}) {
  const { t } = useTranslation()
  const { user, locale } = useStore()
  const [stage, setStage] = useState<CaseStatus>(childCase.status)
  const [seat, setSeat] = useState<SeatId | null>(null)
  if (!user) return null
  const officer = user

  const view = caseView(officer)
  const mine = mySeat(officer.role)
  const activeSeats = seatsForStage(childCase.status)
  const shownSeat = seat ?? activeSeats[0]
  const rank = STATUS_ORDER.indexOf(childCase.status)

  function detail(id: SeatId) {
    if (id === 'labour') {
      if (childCase.status === 'draft') return t('hub.recordOpen')
      if (childCase.status === 'registered') return t('hub.recordReady')
      if (childCase.status === 'forwarded_locked') return t('hub.recordSent')
      const progress = schemeProgress(childCase, 'labour')
      if (progress.total > 0 && rank >= STATUS_ORDER.indexOf('cwc_ordered')) {
        return t('hub.schemes', { done: progress.done, total: progress.total })
      }
      return childCase.rescueDate ? t('hub.verified') : t('hub.recordOpen')
    }
    if (id === 'committee') {
      if (childCase.status === 'ls_verified') return t('hub.inquiryNow')
      if (childCase.cwc?.cardApproved) return t('hub.cardDone')
      if (childCase.cwc) return t('hub.cardNow')
      if (rank >= STATUS_ORDER.indexOf('ls_verified')) return t('hub.inquiryNow')
      return t('hub.inquiryLater')
    }
    if (id === 'education' || id === 'health' || id === 'social') {
      const progress = schemeProgress(childCase, id)
      if (progress.total === 0) return t('hub.aside')
      if (rank < STATUS_ORDER.indexOf('cwc_ordered')) return t('hub.schemesWait')
      return t('hub.schemes', { done: progress.done, total: progress.total })
    }
    if (id === 'police') {
      if (!childCase.firNo) return t('hub.noFir')
      return t('hub.fir', { fir: childCase.firNo, stage: t(`prosecution.${childCase.prosecutionStage}`) })
    }
    if (id === 'care') {
      if (rank < STATUS_ORDER.indexOf('cwc_ordered')) return t('hub.careLater')
      if (childCase.cwc?.placement === 'cci') return t('hub.inCare')
      return t('hub.withFamily')
    }
    if (childCase.status === 'monitoring') return t('hub.followNow')
    if (childCase.reintegration || childCase.status === 'closed') return t('hub.followDone')
    return t('hub.followLater')
  }

  function openTab(id: SeatId): { tab: CaseTab; schemeId?: string } | null {
    if (id === 'labour') {
      if (officer.role === 'ls' && childCase.status === 'forwarded_locked') return { tab: 'action' }
      if (rank >= STATUS_ORDER.indexOf('cwc_ordered') && view.schemes !== 'hidden') {
        const next = schemeProgress(childCase, 'labour').nextId
        if (next) return { tab: 'schemes', schemeId: next }
      }
      return view.documents || officer.role === 'leo' ? { tab: 'record' } : null
    }
    if (id === 'committee') {
      if (!view.order) return null
      return { tab: childCase.status === 'ls_verified' ? 'action' : 'order' }
    }
    if (id === 'education' || id === 'health' || id === 'social') {
      if (view.schemes === 'hidden') return null
      return { tab: 'schemes', schemeId: schemeProgress(childCase, id).nextId }
    }
    if (id === 'police') return view.legal ? { tab: 'legal' } : null
    if (id === 'care') return view.care ? { tab: 'care' } : null
    return view.reintegration ? { tab: 'monitor' } : null
  }

  function chooseSeat(id: SeatId) {
    setSeat(id)
    const owned = stagesForSeat(id)
    const currentOwned = owned.find((item) => item === childCase.status) ?? owned[owned.length - 1]
    if (currentOwned) setStage(currentOwned)
  }

  const seats = (['labour', 'committee', 'education', 'health', 'social', 'police', 'care', 'district'] as const).map((id) => {
    const phase = seatPhase(id, childCase)
    return { id, phase, line: detail(id), open: openTab(id) }
  })

  return (
    <section className="grid gap-3 border border-ink bg-white p-3 sm:p-4" aria-label={t('hub.title')}>
      <div>
        <h2 className="text-base font-bold">{t('hub.title')}</h2>
        <p className="mt-1 text-sm text-slate-700">{t('hub.lede')}</p>
      </div>
      <div className="case-hub">
        {seats.slice(0, 4).map((item) => (
          <SeatCard
            key={item.id}
            item={item}
            mine={mine === item.id}
            selected={shownSeat === item.id}
            onChoose={() => chooseSeat(item.id)}
            onOpen={onOpen}
          />
        ))}
        <div data-seat="child" className="order-first flex flex-col items-center justify-center gap-2 border-2 border-brand-800 bg-[#f4faf6] px-3 py-3 sm:order-none">
          <ChildPortrait childCase={childCase} locale={locale} compact />
          <p className="text-center text-xs font-semibold text-brand-800">
            {t('hub.stageOf', { n: rank + 1, total: STATUS_ORDER.length })}
            {' · '}
            {t(`status.${childCase.status}`)}
          </p>
        </div>
        {seats.slice(4).map((item) => (
          <SeatCard
            key={item.id}
            item={item}
            mine={mine === item.id}
            selected={shownSeat === item.id}
            onChoose={() => chooseSeat(item.id)}
            onOpen={onOpen}
          />
        ))}
      </div>
      <div>
        <h3 className="mb-2 text-sm font-bold">{t('hub.stages')}</h3>
        <ol className="flex flex-wrap gap-1.5" aria-label={t('hub.stages')}>
          {STATUS_ORDER.map((item, index) => {
            const state = index < rank ? 'done' : index === rank ? 'now' : 'later'
            const selected = stage === item
            const color =
              state === 'now'
                ? 'bg-brand-700 text-white'
                : state === 'done'
                  ? 'border border-brand-700 bg-white text-brand-800'
                  : 'border border-slate-300 bg-slate-50 text-slate-600'
            return (
              <li key={item}>
                <button
                  type="button"
                  aria-current={state === 'now' ? 'step' : undefined}
                  aria-pressed={selected}
                  className={`min-h-9 cursor-pointer px-2.5 text-left text-xs font-semibold ${color} ${selected ? 'outline outline-2 outline-offset-1 outline-ink' : ''}`}
                  onClick={() => {
                    setStage(item)
                    setSeat(seatsForStage(item)[0])
                  }}
                >
                  {index + 1}. {t(`status.${item}`)}
                </button>
              </li>
            )
          })}
        </ol>
        <div className="mt-3 border border-slate-300 bg-slate-50 p-3">
          <p className="text-sm font-bold">
            {t(`status.${stage}`)}
            {' · '}
            {seatsForStage(stage)
              .map((id) => t(`hub.seat.${id}`))
              .join(', ')}
          </p>
          <p className="mt-1 text-sm text-slate-700">{t(NEXT_KEY[stage])}</p>
        </div>
      </div>
    </section>
  )
}

function SeatCard({
  item,
  mine,
  selected,
  onChoose,
  onOpen,
}: {
  item: { id: SeatId; phase: SeatPhase; line: string; open: { tab: CaseTab; schemeId?: string } | null }
  mine: boolean
  selected: boolean
  onChoose: () => void
  onOpen: (tab: CaseTab, schemeId?: string) => void
}) {
  const { t } = useTranslation()
  return (
    <article
      data-seat={item.id}
      className={`flex flex-col gap-1 p-2.5 ${PHASE_CLASS[item.phase]} ${selected ? 'outline outline-2 outline-offset-1 outline-ink' : ''}`}
    >
      <button type="button" className="cursor-pointer text-left" onClick={onChoose}>
        <span className="flex flex-wrap items-center gap-1.5">
          <span className="text-sm font-bold">{t(`hub.seat.${item.id}`)}</span>
          {mine ? <span className="bg-ink px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-white uppercase">{t('hub.you')}</span> : null}
          <span className="text-[10px] font-bold tracking-wide text-slate-600 uppercase">{t(`hub.${item.phase}`)}</span>
        </span>
        <span className="mt-0.5 block text-xs text-slate-700">{t(`hub.job.${item.id}`)}</span>
        <span className="mt-1 block text-xs font-semibold">{item.line}</span>
      </button>
      {item.open ? (
        <button
          type="button"
          className="mt-auto min-h-8 cursor-pointer self-start text-xs font-bold text-brand-800 underline-offset-2 hover:underline"
          onClick={() => onOpen(item.open!.tab, item.open!.schemeId)}
        >
          {t('hub.open')}
        </button>
      ) : null}
    </article>
  )
}
