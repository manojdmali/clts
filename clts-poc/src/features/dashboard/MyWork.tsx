// "My work": the home of every officer who acts on cases. All records on top, latest first; below them one short list per kind of task.

import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, CheckCircle2, Plus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { homeLabel } from '../../app/access.ts'
import { EscalationInbox } from '../alerts/EscalationInbox.tsx'
import { CaseTable, StatusPill, childLabel } from '../../components/caseUi.tsx'
import { ScreenBar } from '../../components/ui.tsx'
import { institutionById, institutionLabel } from '../../data/masters.ts'
import { formatDate, hoursSince } from '../../lib/format.ts'
import { sirFiled } from '../../store/records.ts'
import { useStore } from '../../store/Store.tsx'
import type { ChildCase, RoleId, Settings, User } from '../../store/types.ts'
import { benefitsPending, canViewCase, careNoteDue, compensationOpen, daysOnClock, droppedOut, failureOpen, firMissing, isLate, isPastDay, isProvisional, lastCareNote, needsAdmission, newestFirst, nextVisitOn, prosecutionOpen, registrationReady, stepLimit, toAnswer, visitDue } from '../../store/workflow.ts'

interface WorkGroup {
  key: string
  rows: ChildCase[]
  /** Opens the registration form instead of the case page. */
  edit?: boolean
}

const WORK_ROLES: RoleId[] = ['leo', 'ls', 'cwc', 'cci', 'dcpu']

export function hasWorkHome(role: RoleId) {
  return WORK_ROLES.includes(role)
}

export function workGroups(user: User, cases: ChildCase[], settings: Settings): WorkGroup[] {
  const mine = cases.filter((item) => canViewCase(user, item)).sort(newestFirst)
  switch (user.role) {
    case 'leo': {
      const returned = mine.filter((item) => item.status === 'registered' && item.returnReason)
      const ready = mine.filter((item) => item.status === 'registered' && registrationReady(item) && !item.returnReason)
      const unfinished = mine.filter((item) => item.status === 'draft' || (item.status === 'registered' && !registrationReady(item) && !item.returnReason))
      return [
        { key: 'returned', rows: returned, edit: true },
        { key: 'ready', rows: ready },
        { key: 'drafts', rows: unfinished, edit: true },
        { key: 'incomplete', rows: mine.filter((item) => isProvisional(item) && !registrationReady(item)), edit: true },
      ]
    }
    case 'ls':
      return [
        { key: 'fir', rows: mine.filter(firMissing) },
        { key: 'recommended', rows: mine.filter((item) => toAnswer(user, item).length > 0) },
        { key: 'labour', rows: mine.filter(compensationOpen) },
        { key: 'prosecution', rows: mine.filter(prosecutionOpen) },
      ]
    case 'cwc':
      return [
        { key: 'verify', rows: mine.filter(isProvisional) },
        { key: 'order', rows: mine.filter((item) => item.status === 'ls_verified' && sirFiled(item.sir)) },
        { key: 'awaitSir', rows: mine.filter((item) => item.status === 'ls_verified' && !sirFiled(item.sir)) },
        ...(mine.some((item) => item.cwc && !item.cwc.cardApproved && item.status !== 'closed') ? [{ key: 'card', rows: mine.filter((item) => ['cwc_ordered', 'rehab_in_progress'].includes(item.status) && !item.cwc?.cardApproved) }] : []),
        { key: 'followup', rows: mine.filter((item) => visitDue(item, settings)) },
      ]
    case 'cci':
      return [
        { key: 'admit', rows: mine.filter(needsAdmission) },
        { key: 'careDue', rows: mine.filter((item) => careNoteDue(item, settings)) },
        { key: 'inCare', rows: mine.filter((item) => item.status !== 'closed' && !needsAdmission(item) && !careNoteDue(item, settings)) },
        { key: 'followup', rows: mine.filter((item) => visitDue(item, settings)) },
      ]
    case 'dcpu':
      return [
        { key: 'sir', rows: mine.filter((item) => item.status === 'ls_verified' && !sirFiled(item.sir)) },
        { key: 'failure', rows: mine.filter(failureOpen) },
        { key: 'dropout', rows: mine.filter(droppedOut) },
        { key: 'recommended', rows: mine.filter((item) => toAnswer(user, item).length > 0) },
        { key: 'followup', rows: mine.filter((item) => visitDue(item, settings)) },
        { key: 'planned', rows: mine.filter((item) => item.status !== 'monitoring' && Boolean(nextVisitOn(item, settings)) && !visitDue(item, settings)) },
        { key: 'benefits', rows: mine.filter(benefitsPending) },
        { key: 'close', rows: mine.filter((item) => item.status === 'monitoring' && !benefitsPending(item) && !visitDue(item, settings)) },
      ]
    default:
      return []
  }
}

const SHOWN = 5

export function WorkSection({ group }: { group: WorkGroup }) {
  const { t } = useTranslation()
  const { user, locale, settings } = useStore()
  const [all, setAll] = useState(false)
  const rows = all ? group.rows : group.rows.slice(0, SHOWN)
  return (
    <section id={`work-${group.key}`} className="scroll-mt-20 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
      <h2 className="flex items-center gap-2 border-b border-slate-100 bg-slate-50/70 px-4 py-2.5 text-sm font-bold">
        {t(`work.${group.key}`)}
        <span className="rounded-full bg-slate-200 px-2 py-0.5 text-xs tabular-nums">{group.rows.length}</span>
      </h2>
      {rows.length === 0 ? (
        <p className="flex items-center gap-2 px-4 py-3 text-sm text-slate-600">
          <CheckCircle2 aria-hidden size={16} className="text-brand-700" /> {t('work.none')}
        </p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {rows.map((item) => {
            const idle = Math.floor(hoursSince(item.updatedAt.slice(0, 10)) / 24)
            const lastNote = lastCareNote(item)
            const next = nextVisitOn(item, settings)
            return (
              <li key={item.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5">
                <div className="min-w-0 flex-1 basis-52">
                  <p className="truncate font-semibold">{childLabel(item, locale)}</p>
                  <p className="text-xs text-slate-600">
                    <span className="font-mono">{item.childId}</span>
                    {idle > 0 ? ` · ${t('work.idle', { count: idle })}` : ''}
                  </p>
                  {group.key === 'inCare' || group.key === 'careDue' ? (
                    <p className="mt-0.5 text-sm text-slate-700">{lastNote ? t('work.lastNote', { date: formatDate(lastNote, locale) }) : t('work.noNote')}</p>
                  ) : null}
                  {group.key === 'followup' || group.key === 'planned' ? (
                    <p className="mt-0.5 text-sm text-slate-700">{next ? t('work.visitDue', { date: formatDate(next, locale) }) : t('work.firstVisit')}</p>
                  ) : null}
                  {group.key === 'recommended' && user ? <p className="mt-0.5 text-sm text-amber-900">{toAnswer(user, item).map((entry) => entry.text).join(' · ')}</p> : null}
                </div>
                {!isPastDay(item) && isLate(item, settings) ? (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-950">{t('work.late', { count: daysOnClock(item, settings), limit: stepLimit(item, settings) })}</span>
                ) : null}
                {isPastDay(item) ? <span className="rounded-full bg-red-700 px-2 py-0.5 text-[11px] font-bold text-white">{t('dash.pastDay')}</span> : null}
                <StatusPill status={item.status} />
                <Link
                  to={`/app/cases/${item.id}${group.edit ? '/edit' : ''}`}
                  aria-label={`${t(`work.do_${group.key}`)}: ${childLabel(item, locale)}`}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-brand-700 px-3.5 text-sm font-bold text-white hover:bg-brand-800"
                >
                  {t(`work.do_${group.key}`)} <ArrowRight aria-hidden size={15} />
                </Link>
              </li>
            )
          })}
        </ul>
      )}
      {group.rows.length > SHOWN ? (
        <button type="button" onClick={() => setAll(!all)} className="min-h-10 w-full cursor-pointer border-t border-slate-100 text-sm font-semibold text-brand-800 hover:bg-slate-50">
          {all ? t('work.less') : t('work.more', { count: group.rows.length })}
        </button>
      ) : null}
    </section>
  )
}

export function MyWork() {
  const { t } = useTranslation()
  const { user, cases, settings, locale } = useStore()
  if (!user) return null
  const groups = workGroups(user, cases, settings)
  const home = institutionById(user.institutionId)
  const mine = cases.filter((item) => canViewCase(user, item))
  const living = mine.filter((item) => item.status !== 'closed').length
  // Lists with work come first; empty ones stay visible, so an officer sees that nothing was missed.
  const ordered = [...groups.filter((group) => group.rows.length > 0), ...groups.filter((group) => group.rows.length === 0)]
  return (
    <div className="grid gap-4">
      {user.role === 'dcpu' ? <EscalationInbox /> : null}
      <ScreenBar title={t(homeLabel(user.role))} note={home ? t('work.institution', { name: institutionLabel(home.id, locale), count: living, total: home.capacity }) : t(`work.lede_${user.role}`)}>
        {user.role === 'leo' ? (
          <Link to="/app/cases/new" className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-brand-700 px-5 font-bold text-white hover:bg-brand-800">
            <Plus aria-hidden size={18} /> {t('case.new')}
          </Link>
        ) : null}
      </ScreenBar>
      <CaseTable key={user.id} rows={mine} pageSize={5} title={t('work.all')} />
      <h2 className="mt-2 text-lg font-bold">{t('work.byTask')}</h2>
      {ordered.map((group) => (
        <WorkSection key={`${user.id}-${group.key}`} group={group} />
      ))}
    </div>
  )
}
