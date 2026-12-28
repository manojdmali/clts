// The administrator's Overview: where the children are on their way from rescue to a settled life, what needs
// attention, who is doing the work, and what changed. Every block opens the screen that holds its records.

import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { AlertTriangle, ArrowRight, CheckCircle2, ClipboardCheck, Clock3, FilePlus2, HeartHandshake, Home, Info, Landmark, Scale, type LucideIcon } from 'lucide-react'
import { dataScope } from '../../app/access.ts'
import { districts, institutionLabel, officerPlace } from '../../data/masters.ts'
import { formatDate, formatDateTime, formatNumber, hoursSince, pickText, todayISO } from '../../lib/format.ts'
import { alertsFor, districtGaps, officerLoads, type AlertItem, type AlertKind } from '../../store/alerts.ts'
import { useStore } from '../../store/Store.tsx'
import type { RoleId } from '../../store/types.ts'
import { slaOf, slaRank } from '../../store/sla.ts'
import { ResponsibleList, SlaCell } from '../../components/Sla.tsx'
import { childLabel, districtLabel } from '../../components/caseUi.tsx'
import { JOURNEY, isLate, journeyStep, visitDue, type JourneyStep, livesIn } from '../../store/workflow.ts'
import { auditText } from '../audit/AuditPage.tsx'
import { PhoneViewLink } from '../field/PhoneView.tsx'
import { ROLES } from './roles.ts'

const STEP_ICON: Record<JourneyStep, LucideIcon> = { register: FilePlus2, check: ClipboardCheck, committee: Scale, support: HeartHandshake, followup: Home, closed: CheckCircle2 }
const TONE = {
  danger: { icon: AlertTriangle, text: 'text-red-700', bar: 'bg-red-600', soft: 'bg-red-50' },
  warn: { icon: Clock3, text: 'text-amber-800', bar: 'bg-amber-500', soft: 'bg-amber-50' },
  info: { icon: Info, text: 'text-sky-800', bar: 'bg-sky-600', soft: 'bg-sky-50' },
} as const

/** A light card: what it shows, in one line why, and a link to the screen behind it. */
function Panel({ id, title, lede, to, action, className = '', children }: { id: string; title: string; lede: string; to: string; action: string; className?: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className={`flex flex-col rounded-lg border border-slate-200 bg-white p-4 sm:p-5 ${className}`}>
      <div className="mb-3 flex flex-wrap items-start justify-between gap-x-4 gap-y-1 sm:flex-nowrap">
        <div className="min-w-0">
          <h2 id={id} className="text-lg font-bold leading-snug">{title}</h2>
          <p className="text-sm text-slate-600">{lede}</p>
        </div>
        <Link to={to} className="inline-flex min-h-9 shrink-0 items-center gap-1.5 text-sm font-semibold text-brand-800 hover:underline">
          {action} <ArrowRight aria-hidden size={15} />
        </Link>
      </div>
      {children}
    </section>
  )
}

export function AdminHome() {
  const { t } = useTranslation()
  const { user, cases, users, audit, settings, fieldQueue, locale } = useStore()
  if (!user) return null
  const number = (value: number) => formatNumber(value, locale)
  const active = users.filter((item) => item.active)
  const temp = active.filter((item) => item.tempPassword).length
  const today = todayISO()
  const signedIn = new Set(audit.filter((item) => item.action === 'login' && todayISO(new Date(item.at)) === today).map((item) => item.userId)).size

  const steps = JOURNEY.map((key) => {
    const rows = cases.filter((item) => journeyStep(item) === key)
    return { key, count: rows.length, late: rows.filter((item) => isLate(item, settings)).length, visits: rows.filter((item) => visitDue(item, settings)).length }
  })
  const late = steps.reduce((sum, item) => sum + item.late, 0)
  const closed = steps.find((item) => item.key === 'closed')?.count ?? 0

  const alerts = alertsFor(user, cases, settings)
  const count = (kind: AlertKind) => alerts.filter((item) => item.kind === kind).length
  const kinds = [...alerts.reduce((map, item) => map.set(item.kind, { tone: item.tone, count: (map.get(item.kind)?.count ?? 0) + 1 }), new Map<AlertKind, { tone: AlertItem['tone']; count: number }>())].sort((a, b) => b[1].count - a[1].count)
  const mostAlerts = Math.max(1, ...kinds.map(([, item]) => item.count))

  const gaps = districtGaps(user, users, cases)
  const gapChildren = gaps.reduce((sum, item) => sum + item.children, 0)
  const loads = officerLoads(user, users, cases, settings)
  const covered = (role: RoleId) => new Set(active.filter((item) => item.role === role).map((item) => item.districtId)).size
  // An institution that has children but nobody to write their notes.
  const unattended = [...new Set(cases.filter((item) => item.status !== 'closed' && livesIn(item)).map(livesIn))].filter(
    (id) => id && !active.some((item) => item.role === 'cci' && item.institutionId === id),
  )
  const backupOld = !settings.lastBackupAt || hoursSince(settings.lastBackupAt) > 7 * 24

  type Todo = { key: string; tone: keyof typeof TONE; title: string; why: string; to: string; action: string }
  const todo: Todo[] = []
  const add = (when: number | boolean, item: Todo) => {
    if (when) todo.push(item)
  }
  const past = count('cwc_overdue')
  const stuck = count('step_late') + count('sir_late') + count('order_late')
  add(past, { key: 'past', tone: 'danger', title: t('ov.past', { count: past }), why: t('ov.pastWhy'), to: '/app/alerts?kind=cwc_overdue', action: t('ov.seeChildren') })
  add(gapChildren, { key: 'gap', tone: 'danger', title: t('ov.gap', { count: gapChildren }), why: t('ov.gapWhy', { count: gaps.length }), to: '/app/officers', action: t('ov.seeDistricts') })
  add(stuck, { key: 'stuck', tone: 'danger', title: t('ov.stuck', { count: stuck }), why: t('ov.stuckWhy'), to: '/app/alerts', action: t('ov.seeChildren') })
  add(unattended.length, { key: 'cci', tone: 'warn', title: t('ov.institution', { count: unattended.length }), why: unattended.slice(0, 3).map((id) => institutionLabel(id, locale)).join(', '), to: '/app/users?role=cci', action: t('ov.openUsers') })
  add(fieldQueue.length, { key: 'outbox', tone: 'warn', title: t('ov.outbox', { count: fieldQueue.length }), why: t('ov.outboxWhy'), to: '/app/users?role=leo', action: t('ov.openUsers') })
  add(temp, { key: 'temp', tone: 'info', title: t('ov.temp', { count: temp }), why: t('ov.tempWhy'), to: '/app/users?state=temp', action: t('ov.openUsers') })
  add(backupOld, { key: 'backup', tone: 'info', title: t(settings.lastBackupAt ? 'ov.oldBackup' : 'ov.noBackup'), why: t('ov.backupWhy'), to: '/app/settings', action: t('ov.openSettings') })

  const changes = audit.filter((item) => item.action !== 'navigate').slice(0, 7)
  const who = (id: string, fallback: string) => {
    const found = users.find((item) => item.id === id)
    return found ? pickText(locale, found.name, found.nameHi) : fallback
  }
  const limits = [
    ['leo', settings.stepDays.leo],
  ] as const

  return (
    <div className="grid gap-4 lg:gap-5">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div>
          <p className="text-sm text-slate-600">{formatDate(today, locale)}</p>
          <h1 className="text-2xl font-bold leading-tight">{t('ov.title', { count: cases.length - closed })}</h1>
          <p className="text-slate-700">{late ? t('ov.late', { count: late }) : t('ov.noneLate')}</p>
        </div>
        <Link to="/app/tracking" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-brand-700 px-4 text-sm font-bold text-white hover:bg-brand-800">
          {t('nav.tracking')} <ArrowRight aria-hidden size={16} />
        </Link>
      </div>

      <Panel id="ov-journey" title={t('journey.title')} lede={t('journey.lede')} to="/app/cases" action={t('ov.allChildren')}>
        <ol className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {steps.map((step, index) => {
            const Icon = STEP_ICON[step.key]
            return (
              <li key={step.key} className={`flex flex-col rounded-lg border p-3 ${step.key === 'closed' ? 'border-brand-100 bg-brand-50' : 'border-slate-200 bg-slate-50/70'}`}>
                <Link to={`/app/cases?step=${step.key}`} className="group flex flex-1 flex-col">
                  <span className="flex items-center gap-2 text-sm font-bold">
                    <Icon aria-hidden size={18} className="shrink-0 text-brand-700" />
                    <span className="group-hover:underline">{index + 1}. {t(`journey.${step.key}`)}</span>
                  </span>
                  <span className="mt-2 flex items-baseline gap-2">
                    <span className="text-3xl font-bold leading-none tabular-nums">{number(step.count)}</span>
                    <span className="text-sm text-slate-600">{t('journey.children', { count: step.count })}</span>
                  </span>
                  <span className="mt-1.5 text-xs leading-snug text-slate-600">{t(`journey.${step.key}_who`)}</span>
                </Link>
                {step.late ? (
                  <Link to={`/app/cases?step=${step.key}&late=1`} className="mt-2 inline-flex min-h-8 items-center gap-1.5 self-start text-sm font-semibold text-red-700 hover:underline">
                    <AlertTriangle aria-hidden size={14} /> {t('journey.lateCount', { count: step.late })}
                  </Link>
                ) : step.key === 'followup' && step.visits ? (
                  <Link to="/app/alerts?kind=visit_due" className="mt-2 inline-flex min-h-8 items-center gap-1.5 self-start text-sm font-semibold text-amber-800 hover:underline">
                    <Clock3 aria-hidden size={14} /> {t('journey.visits', { count: step.visits })}
                  </Link>
                ) : (
                  <span className="mt-2 inline-flex min-h-8 items-center gap-1.5 self-start text-sm text-brand-800">
                    <CheckCircle2 aria-hidden size={14} /> {t(step.key === 'closed' ? 'journey.done' : 'journey.onTime')}
                  </span>
                )}
              </li>
            )
          })}
        </ol>
      </Panel>

      {late ? (
        <Panel id="ov-late" title={t('sla.panel')} lede={t('sla.panelLede')} to="/app/cases?sla=late" action={t('sla.seeLate', { count: late })}>
          <ul className="divide-y divide-slate-100">
            {[...cases].filter((item) => slaOf(item, settings).state === 'late').sort((a, b) => slaRank(slaOf(a, settings)) - slaRank(slaOf(b, settings))).slice(0, 5).map((item) => (
              <li key={item.id} className="grid gap-x-5 gap-y-2 py-3 first:pt-0 last:pb-0 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1.6fr)]">
                <div className="min-w-0">
                  <Link to={`/app/cases/${item.id}`} className="font-semibold text-brand-800 underline-offset-2 hover:underline">{childLabel(item, locale)}</Link>
                  <p className="text-sm text-slate-600">{districtLabel(item.districtId, locale)} · {t(`status.${item.status}`)}</p>
                </div>
                <SlaCell childCase={item} />
                <ResponsibleList childCase={item} />
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}

      <div className="grid gap-4 lg:gap-5 xl:grid-cols-2">
        <Panel id="ov-attention" title={t('ov.attention')} lede={t('ov.attentionLede')} to="/app/alerts" action={t('ov.allAlerts')}>
          {todo.length === 0 ? (
            <p className="flex items-center gap-2"><CheckCircle2 aria-hidden size={18} className="text-brand-700" /> {t('ov.fine')}</p>
          ) : (
            <ul className="grid gap-2">
              {todo.map((item) => {
                const tone = TONE[item.tone]
                return (
                  <li key={item.key}>
                    <Link to={item.to} className={`group flex items-start gap-3 rounded-lg p-3 ${tone.soft}`}>
                      <tone.icon aria-hidden size={18} className={`mt-0.5 shrink-0 ${tone.text}`} />
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold leading-snug">{item.title}</span>
                        <span className="block text-sm text-slate-700">{item.why}</span>
                      </span>
                      <span className="hidden shrink-0 self-center text-sm font-semibold text-brand-800 group-hover:underline sm:inline">{item.action}</span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </Panel>

        <Panel id="ov-kinds" title={t('ov.kinds')} lede={t('ov.kindsLede', { count: alerts.length })} to="/app/alerts" action={t('ov.allAlerts')}>
          {kinds.length === 0 ? <p>{t('ov.fine')}</p> : (
            <ul className="grid gap-1">
              {kinds.map(([kind, item]) => {
                const tone = TONE[item.tone]
                return (
                  <li key={kind}>
                    <Link to={`/app/alerts?kind=${kind}`} className="group block rounded-lg px-2 py-1.5 hover:bg-slate-50">
                      <span className="flex items-baseline justify-between gap-3 text-sm">
                        <span className="flex min-w-0 items-center gap-2">
                          <tone.icon aria-hidden size={14} className={`shrink-0 ${tone.text}`} />
                          <span className="group-hover:underline">{t(`alerts.${kind}`)}</span>
                        </span>
                        <b className="tabular-nums">{number(item.count)}</b>
                      </span>
                      <span className="mt-1 block h-2 bg-slate-100" aria-hidden="true">
                        <span className={`block h-full rounded-r ${tone.bar}`} style={{ width: `${(item.count / mostAlerts) * 100}%` }} />
                      </span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </Panel>

        <Panel id="ov-officers" title={t('ov.officers')} lede={t('ov.officersLede')} to="/app/officers" action={t('ov.allOfficers')}>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-600">
                  <th className="py-2 pr-3 font-semibold">{t('officers.officer')}</th>
                  <th className="px-2 py-2 text-right font-semibold">{t('officers.work')}</th>
                  <th className="px-2 py-2 text-right font-semibold">{t('officers.late')}</th>
                  <th className="py-2 pl-2 text-right font-semibold">{t('nav.alerts')}</th>
                </tr>
              </thead>
              <tbody>
                {loads.slice(0, 7).map((item) => (
                  <tr key={item.officer.id} className="border-b border-slate-100 last:border-0">
                    <td className="py-1.5 pr-3">
                      <span className="flex items-center gap-2.5">
                        <PhoneViewLink officer={item.officer} keepPlace />
                        <span className="min-w-0">
                          <span className="block font-semibold leading-snug">{pickText(locale, item.officer.name, item.officer.nameHi)}</span>
                          <span className="block text-xs text-slate-600">{t(`roles.${item.officer.role}`)} · {officerPlace(item.officer, locale) || t('access.scope_state')}</span>
                        </span>
                      </span>
                    </td>
                    <td className="px-2 text-right tabular-nums">{number(item.work)}</td>
                    <td className={`px-2 text-right tabular-nums ${item.late ? 'font-bold text-red-700' : ''}`}>{number(item.late)}</td>
                    <td className="pl-2 text-right tabular-nums">{number(item.alerts)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-slate-600">{t('phoneView.note')}</p>
        </Panel>

        <Panel id="ov-roles" title={t('ov.roles')} lede={t('ov.rolesLede', { count: active.length, today: signedIn })} to="/app/users" action={t('ov.openUsers')}>
          <ul className="grid gap-0.5">
            {ROLES.map((role) => {
              const accounts = active.filter((item) => item.role === role).length
              const state = dataScope(role) === 'state'
              const share = state ? (accounts ? 100 : 0) : (covered(role) / districts.length) * 100
              return (
                <li key={role}>
                  <Link to={`/app/users?role=${role}`} className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 rounded-lg px-2 py-1.5 text-sm hover:bg-slate-50 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)_9rem]">
                    <span className="group-hover:underline">{t(`roles.${role}`)}</span>
                    <span className="col-span-2 row-start-2 mt-1 block h-2 bg-slate-100 sm:col-span-1 sm:row-start-auto sm:mt-0" aria-hidden="true">
                      <span className="block h-full rounded-r bg-brand-600" style={{ width: `${share}%` }} />
                    </span>
                    <span className="text-right text-xs tabular-nums text-slate-700">
                      <b className="text-sm text-ink">{number(accounts)}</b> · {state ? t('access.scope_state') : t('ov.coverage', { count: covered(role), total: districts.length })}
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </Panel>

        <Panel id="ov-recent" title={t('ov.recent')} lede={t('ov.recentLede')} to="/app/audit" action={t('ov.openLog')}>
          <ol className="grid">
            {changes.map((item) => {
              const line = (
                <>
                  <span className="block leading-snug"><b>{who(item.userId, item.userName)}</b> <span className="text-slate-600">· {t(`roles.${item.role}`)}</span></span>
                  <span className="block text-sm">{auditText(t, item)}</span>
                  <span className="block text-xs text-slate-600">{formatDateTime(item.at, locale)}{item.channel === 'mobile' ? ` · ${t('audit.channelMobile')}` : ''}</span>
                </>
              )
              const linked = cases.some((row) => row.id === item.entityId)
              return (
                <li key={item.id} className="relative border-l-2 border-slate-200 pb-3 pl-4 last:pb-0">
                  <span aria-hidden="true" className="absolute -left-[5px] top-1.5 h-2 w-2 bg-brand-600" style={{ borderRadius: 999 }} />
                  {linked ? <Link to={`/app/cases/${item.entityId}`} className="block rounded-lg hover:bg-slate-50">{line}</Link> : line}
                </li>
              )
            })}
          </ol>
        </Panel>

        <Panel id="ov-settings" title={t('ov.rules')} lede={t('ov.rulesLede')} to="/app/settings" action={t('ov.openSettings')}>
          <dl className="grid text-sm">
            {[
              ...limits.map(([key, days]) => [t(`roles.${key}`), t('ov.days', { count: days })]),
              [t('sla.clock.sir'), t('ov.days', { count: settings.stepDays.cwc })],
              [t('sla.clock.order'), t('ov.months', { count: settings.orderMonths })],
              [t('ov.departments'), t('ov.days', { count: settings.stepDays.departments })],
              [t('ov.visitEvery'), t('ov.days', { count: settings.visitDays })],
              [t('ov.visitLater'), t('ov.days', { count: settings.visitDaysLater })],
              [t('ov.careEvery'), t('ov.days', { count: settings.careNoteDays })],
              [t('ov.backup'), settings.lastBackupAt ? formatDateTime(settings.lastBackupAt, locale) : t('ov.never')],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4 border-b border-slate-100 py-2 last:border-0">
                <dt className="text-slate-700">{label}</dt>
                <dd className="text-right font-semibold tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 flex items-center gap-2 text-sm">
            <Landmark aria-hidden size={16} className="shrink-0 text-brand-700" />
            <Link to="/app/masters" className="font-semibold text-brand-800 hover:underline">{t('ov.openMasters')}</Link>
          </p>
        </Panel>
      </div>
    </div>
  )
}
