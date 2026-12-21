// Activity log: every sign-in, section visit, case action and export, grouped by section of the system.

import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import {
  Bell,
  BookUser,
  FileBarChart,
  FolderOpen,
  KeyRound,
  LayoutDashboard,
  ScrollText,
  Search,
  Settings,
  Smartphone,
  UserRound,
  type LucideIcon,
} from 'lucide-react'
import { DataTable } from '../../components/DataTable.tsx'
import { ScreenBar } from '../../components/ui.tsx'
import { userById } from '../../data/masters.ts'
import { downloadCsvReport, downloadXlsx } from '../../lib/export.ts'
import { formatDateTime, pickText } from '../../lib/format.ts'
import { useStore } from '../../store/Store.tsx'
import type { AuditEntry } from '../../store/types.ts'
import { LOG_SECTIONS, sectionOf, type LogSection } from '../../app/access.ts'

const SECTION_ICON: Record<LogSection, LucideIcon> = {
  session: KeyRound,
  home: LayoutDashboard,
  cases: FolderOpen,
  field: Smartphone,
  search: Search,
  reports: FileBarChart,
  registers: BookUser,
  alerts: Bell,
  audit: ScrollText,
  admin: Settings,
  profile: UserRound,
}

const SECTION_TONE: Record<LogSection, string> = {
  session: 'bg-slate-100 text-slate-700',
  home: 'bg-sky-50 text-sky-800',
  cases: 'bg-brand-50 text-brand-800',
  field: 'bg-teal-50 text-teal-800',
  search: 'bg-indigo-50 text-indigo-800',
  reports: 'bg-amber-50 text-amber-800',
  registers: 'bg-violet-50 text-violet-800',
  alerts: 'bg-red-50 text-red-800',
  audit: 'bg-slate-100 text-slate-800',
  admin: 'bg-slate-100 text-slate-800',
  profile: 'bg-pink-50 text-pink-800',
}

/** The sentence for one log line; a section visit names the section in the reader's language. */
export function auditText(t: TFunction, entry: AuditEntry) {
  if (entry.action === 'navigate') return t('audit.navigate', { section: t(`nav.${entry.summaryParams.section ?? 'home'}`) })
  return t(entry.summaryKey, entry.summaryParams)
}

export function AuditPage() {
  const { t } = useTranslation()
  const { user, audit, locale, logExport } = useStore()
  const [section, setSection] = useState<LogSection | ''>('')
  const rows = useMemo(() => audit.map((entry) => ({ ...entry, section: sectionOf(entry) })), [audit])
  const shown = useMemo(() => (section ? rows.filter((entry) => entry.section === section) : rows), [rows, section])
  if (!user) return null

  const who = (entry: AuditEntry) => {
    const actor = userById(entry.userId)
    return actor ? pickText(locale, actor.name, actor.nameHi) : entry.userName
  }
  const today = new Date().toISOString().slice(0, 10)
  const counts = Object.fromEntries(LOG_SECTIONS.map((key) => [key, rows.filter((entry) => entry.section === key).length])) as Record<LogSection, number>
  const people = new Set(rows.map((entry) => entry.userId)).size
  const todayCount = rows.filter((entry) => entry.at.slice(0, 10) === today).length
  const visits = rows.filter((entry) => entry.action === 'navigate').length

  function exportLog(kind: 'xlsx' | 'csv') {
    const report = {
      title: t('audit.title'),
      header: [t('audit.when'), t('audit.who'), t('audit.role'), t('audit.section'), t('audit.action'), t('audit.what'), t('audit.ip'), t('audit.session'), t('audit.channel')],
      rows: shown.map((entry) => [
        entry.at,
        who(entry),
        t(`roles.${entry.role}`),
        t(`audit.sections.${entry.section}`),
        t(`audit.actionLabel.${entry.action}`),
        auditText(t, entry),
        entry.ip,
        String(entry.sessionMinutes),
        entry.channel === 'mobile' ? t('audit.channelMobile') : t('audit.channelWeb'),
      ]),
    }
    if (kind === 'xlsx') downloadXlsx('clts-activity-log.xlsx', report)
    else downloadCsvReport('clts-activity-log.csv', report)
    logExport(`${t('audit.title')} (${kind.toUpperCase()})`)
  }

  const exportButton = 'inline-flex h-9 items-center rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50'
  const actionsUsed = [...new Set(rows.map((entry) => entry.action))]
  const rolesUsed = [...new Set(rows.map((entry) => entry.role))]
  const usersUsed = [...new Set(rows.map((entry) => entry.userId))]

  return (
    <div className="grid gap-3">
      <ScreenBar title={t('audit.title')} note={t('audit.lede')}>
        <button type="button" className={exportButton} onClick={() => exportLog('xlsx')}>
          {t('reports.excel')}
        </button>
        <button type="button" className={exportButton} onClick={() => exportLog('csv')}>
          CSV
        </button>
      </ScreenBar>

      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        {[
          [t('audit.totalLines'), rows.length, 'text-brand-800'],
          [t('audit.todayLines'), todayCount, 'text-sky-800'],
          [t('audit.peopleActive'), people, 'text-ink'],
          [t('audit.sectionVisits'), visits, 'text-amber-700'],
        ].map(([label, value, tone]) => (
          <div key={String(label)} className="rounded-2xl border border-slate-200/80 bg-white px-3.5 py-3 shadow-sm">
            <p className="text-xs font-semibold text-slate-500">{label}</p>
            <p className={`text-2xl font-bold tabular-nums ${tone}`}>{value}</p>
          </div>
        ))}
      </div>

      <section className="rounded-2xl border border-slate-200/80 bg-white p-3 shadow-sm" aria-labelledby="bySection">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 id="bySection" className="text-sm font-bold text-ink">{t('audit.bySection')}</h2>
          {section ? (
            <button type="button" onClick={() => setSection('')} className="text-xs font-semibold text-brand-800 hover:underline">
              {t('audit.allSections')}
            </button>
          ) : null}
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6 2xl:grid-cols-11">
          {LOG_SECTIONS.map((key) => {
            const Icon = SECTION_ICON[key]
            const active = section === key
            return (
              <button
                key={key}
                type="button"
                aria-pressed={active}
                onClick={() => setSection(active ? '' : key)}
                className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition ${active ? 'border-brand-700 bg-brand-50 ring-1 ring-brand-700' : 'border-slate-200 hover:bg-slate-50'} ${counts[key] === 0 ? 'opacity-50' : ''}`}
              >
                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${SECTION_TONE[key]}`}>
                  <Icon className="h-4 w-4" aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-xs font-semibold text-slate-600">{t(`audit.sections.${key}`)}</span>
                  <span className="block text-base font-bold tabular-nums text-ink">{counts[key]}</span>
                </span>
              </button>
            )
          })}
        </div>
      </section>

      <DataTable
        key={section}
        title={section ? t(`audit.sections.${section}`) : t('audit.allSections')}
        rows={shown}
        rowKey={(entry) => entry.id}
        initialSort={{ key: 'when', dir: 'desc' }}
        pageSizes={[15, 30, 60]}
        empty={t('audit.empty')}
        minWidth="58rem"
        filters={[
          ...(section ? [] : [{ key: 'section', label: t('audit.section'), options: LOG_SECTIONS.filter((key) => counts[key] > 0).map((key) => ({ value: key, label: t(`audit.sections.${key}`) })), test: (entry: (typeof rows)[number], value: string) => entry.section === value }]),
          { key: 'action', label: t('audit.action'), options: actionsUsed.map((action) => ({ value: action, label: t(`audit.actionLabel.${action}`) })), test: (entry, value) => entry.action === value },
          { key: 'user', label: t('audit.who'), options: usersUsed.map((id) => ({ value: id, label: who(rows.find((entry) => entry.userId === id) as AuditEntry) })), test: (entry, value) => entry.userId === value },
          { key: 'role', label: t('audit.role'), options: rolesUsed.map((role) => ({ value: role, label: t(`roles.${role}`) })), test: (entry, value) => entry.role === value },
          { key: 'channel', label: t('audit.channel'), options: [{ value: 'web', label: t('audit.channelWeb') }, { value: 'mobile', label: t('audit.channelMobile') }], test: (entry, value) => (entry.channel ?? 'web') === value },
        ]}
        columns={[
          { key: 'when', header: t('audit.when'), sort: (entry) => entry.at, cell: (entry) => <span className="whitespace-nowrap tabular-nums">{formatDateTime(entry.at, locale)}</span> },
          {
            key: 'who',
            header: t('audit.who'),
            sort: (entry) => who(entry),
            search: (entry) => `${who(entry)} ${t(`roles.${entry.role}`)}`,
            cell: (entry) => (
              <span className="block min-w-[9rem]">
                <span className="block font-semibold">{who(entry)}</span>
                <span className="block text-[11px] text-slate-500">{t(`roles.${entry.role}`)}</span>
              </span>
            ),
          },
          {
            key: 'section',
            header: t('audit.section'),
            sort: (entry) => t(`audit.sections.${entry.section}`),
            cell: (entry) => {
              const Icon = SECTION_ICON[entry.section]
              return (
                <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ${SECTION_TONE[entry.section]}`}>
                  <Icon className="h-3.5 w-3.5" aria-hidden />
                  {t(`audit.sections.${entry.section}`)}
                </span>
              )
            },
          },
          { key: 'action', header: t('audit.action'), sort: (entry) => t(`audit.actionLabel.${entry.action}`), cell: (entry) => <span className="whitespace-nowrap">{t(`audit.actionLabel.${entry.action}`)}</span>, hideBelow: 'md' },
          {
            key: 'what',
            header: t('audit.what'),
            search: (entry) => auditText(t, entry),
            cell: (entry) => (
              <>
                {auditText(t, entry)}
                {entry.channel === 'mobile' ? (
                  <span className="ml-2 inline-block rounded-full bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-800 ring-1 ring-brand-600">{t('audit.viaMobile')}</span>
                ) : null}
              </>
            ),
          },
          { key: 'ip', header: t('audit.ip'), sort: (entry) => entry.ip, cell: (entry) => <span className="font-mono text-xs">{entry.ip}</span>, hideBelow: 'lg' },
          { key: 'session', header: t('audit.session'), sort: (entry) => entry.sessionMinutes, cell: (entry) => <span className="tabular-nums">{entry.sessionMinutes}</span>, hideBelow: 'lg' },
        ]}
      />
    </div>
  )
}
