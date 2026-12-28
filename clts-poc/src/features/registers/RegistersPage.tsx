// Registers kept alongside the case records, as in the earlier Bihar CLTS: middlemen and agents
// ("Gunda Panji"), NGOs working on rescue, and Mukhias (Panchayati Raj members) of vulnerable panchayats.

import { useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { BookUser, Eye, FileDown, FileSpreadsheet, HandHeart, Printer, UserRoundSearch } from 'lucide-react'
import { DetailList, Modal } from '../../components/Modal.tsx'
import { downloadCsvReport, downloadXlsx, printReport, type Report } from '../../lib/export.ts'
import { todayISO } from '../../lib/format.ts'
import { useTranslation } from 'react-i18next'
import registers from '../../data/registers.json'
import { pickText } from '../../lib/format.ts'
import { useStore } from '../../store/Store.tsx'
import { canViewCase } from '../../store/workflow.ts'
import { childrenOf } from '../../store/childWork.ts'
import { districtLabel } from '../../components/caseUi.tsx'
import { Notice, ScreenBar } from '../../components/ui.tsx'
import { DataTable } from '../../components/DataTable.tsx'

type Tab = 'middlemen' | 'ngos' | 'mukhias'
const TABS: Tab[] = ['middlemen', 'ngos', 'mukhias']

const statusTone: Record<string, string> = {
  fir_named: 'bg-red-50 text-red-900 ring-red-200',
  arrested: 'bg-slate-100 text-slate-900 ring-slate-300',
  under_watch: 'bg-amber-50 text-amber-950 ring-amber-200',
}

export function RegistersPage() {
  const { t } = useTranslation()
  const { user, cases, locale, logExport } = useStore()
  const [params, setParams] = useSearchParams()
  const asked = params.get('tab') as Tab | null
  const tab: Tab = asked && TABS.includes(asked) ? asked : 'middlemen'
  const setTab = (next: Tab) => setParams({ tab: next })
  const [viewing, setViewing] = useState<{ tab: Tab; id: string } | null>(null)

  if (!user) return null
  /** Linked cases this officer may open; children of other districts are not named. */
  const linkedCases = (kind: Tab, id: string) => childrenOf(kind, id, cases).filter((row) => canViewCase(user, row))
  const caseLinks = (kind: Tab, id: string) =>
    linkedCases(kind, id).map((row) => (
      <Link key={row.id} className="font-mono text-xs font-semibold text-brand-800 underline-offset-2 hover:underline" to={`/app/cases/${row.id}`}>
        {row.childId}
      </Link>
    ))
  const districtFilter = <T extends { district: string }>(items: T[]) => ({
    key: 'district',
    label: t('case.district'),
    options: [...new Set(items.map((item) => item.district))].map((id) => ({ value: id, label: districtLabel(id, locale) })).sort((a, b) => a.label.localeCompare(b.label)),
    test: (item: T, value: string) => item.district === value,
  })
  const counts: Record<Tab, number> = { middlemen: registers.middlemen.length, ngos: registers.ngos.length, mukhias: registers.mukhias.length }

  /** Every field of one entry, for the view pop-up and the downloads. */
  const fieldsOf = (kind: Tab, id: string): Array<[string, string]> => {
    if (kind === 'middlemen') {
      const item = registers.middlemen.find((row) => row.id === id)
      if (!item) return []
      return [
        [t('registers.name'), item.name],
        [t('registers.aliasLabel'), item.alias || '—'],
        [t('registers.village'), item.village],
        [t('case.district'), districtLabel(item.district, locale)],
        [t('registers.route'), pickText(locale, item.route, item.routeHi)],
        [t('registers.modus'), pickText(locale, item.modus, item.modusHi)],
        [t('registers.statusLabel'), t(`registers.status.${item.status}`)],
        [t('registers.linked'), linkedCases(kind, id).map((row) => row.childId).join(', ') || '—'],
      ]
    }
    if (kind === 'ngos') {
      const item = registers.ngos.find((row) => row.id === id)
      if (!item) return []
      return [
        [t('registers.ngo'), item.name],
        [t('case.district'), districtLabel(item.district, locale)],
        [t('registers.regNo'), item.registration],
        [t('registers.focus'), pickText(locale, item.focus, item.focusHi)],
        [t('registers.contact'), item.contact],
        [t('registers.phone'), item.phone],
        [t('registers.rescues'), String(item.rescues)],
        [t('childwork.children'), linkedCases(kind, id).map((row) => row.childId).join(', ') || '—'],
      ]
    }
    const item = registers.mukhias.find((row) => row.id === id)
    if (!item) return []
    return [
      [t('registers.panchayat'), item.panchayat],
      [t('case.block'), item.block],
      [t('case.district'), districtLabel(item.district, locale)],
      [t('registers.mukhia'), item.name],
      [t('registers.phone'), item.phone],
      [t('registers.households'), String(item.vulnerableHouseholds)],
      [t('registers.note'), pickText(locale, item.note, item.noteHi)],
      [t('childwork.children'), linkedCases(kind, id).map((row) => row.childId).join(', ') || '—'],
    ]
  }
  const idsOf = (kind: Tab) => (kind === 'middlemen' ? registers.middlemen : kind === 'ngos' ? registers.ngos : registers.mukhias).map((row) => row.id)
  const reportOf = (kind: Tab, ids = idsOf(kind)): Report => {
    const first = fieldsOf(kind, ids[0] ?? '')
    return {
      title: `${t('registers.title')} — ${t(`registers.tabs.${kind}`)}`,
      subtitle: t('registers.downloadedOn', { date: todayISO() }),
      header: first.map(([label]) => label),
      rows: ids.map((id) => fieldsOf(kind, id).map(([, value]) => value)),
    }
  }
  const download = (kind: Tab, format: 'xlsx' | 'csv' | 'pdf', ids?: string[]) => {
    const report = reportOf(kind, ids)
    const file = `clts-register-${kind}-${todayISO()}`
    if (format === 'xlsx') downloadXlsx(`${file}.xlsx`, report)
    if (format === 'csv') downloadCsvReport(`${file}.csv`, report)
    if (format === 'pdf' && !printReport(report, t('reports.footer'))) return
    logExport(`${report.title} (${format === 'xlsx' ? 'Excel' : format.toUpperCase()}${ids ? ', 1 row' : ''})`)
  }
  const viewButton = (kind: Tab, id: string) => (
    <button type="button" onClick={() => setViewing({ tab: kind, id })} className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2 text-xs font-semibold text-slate-700 hover:border-brand-600 hover:text-brand-800">
      <Eye size={14} aria-hidden /> {t('reports.view')}
    </button>
  )
  const linkedLabel = (kind: Tab) => t(kind === 'middlemen' ? 'registers.linked' : 'childwork.children')
  const linkedColumn = (kind: Tab) => ({
    key: 'linked',
    header: linkedLabel(kind),
    sort: (item: { id: string }) => linkedCases(kind, item.id).length,
    cell: (item: { id: string }) => (
      <span className="flex flex-wrap gap-1.5">{linkedCases(kind, item.id).length ? caseLinks(kind, item.id) : <span className="text-slate-400">{t('common.none')}</span>}</span>
    ),
  })
  const toolbar = (
    <span className="flex gap-1.5">
      <button type="button" onClick={() => download(tab, 'xlsx')} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50">
        <FileSpreadsheet size={15} aria-hidden /> Excel
      </button>
      <button type="button" onClick={() => download(tab, 'pdf')} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50">
        <Printer size={15} aria-hidden /> PDF
      </button>
      <button type="button" onClick={() => download(tab, 'csv')} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50">
        <FileDown size={15} aria-hidden /> CSV
      </button>
    </span>
  )
  const TAB_ICON: Record<Tab, typeof BookUser> = { middlemen: UserRoundSearch, ngos: HandHeart, mukhias: BookUser }

  return (
    <div className="grid gap-3">
      <ScreenBar title={t('registers.title')} note={t('registers.lede')} />
      <div className="flex flex-wrap gap-2" role="tablist" aria-label={t('registers.title')}>
        {TABS.map((item) => (
          <button
            key={item}
            type="button"
            role="tab"
            aria-selected={tab === item}
            onClick={() => setTab(item)}
            className={`inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border px-4 text-sm font-semibold ${tab === item ? 'border-brand-700 bg-brand-700 text-white' : 'border-slate-200 bg-white hover:bg-slate-50'}`}
          >
            {(() => {
              const TabIcon = TAB_ICON[item]
              return <TabIcon size={16} aria-hidden />
            })()}
            {t(`registers.tabs.${item}`)}
            <span className={`rounded-full px-2 text-xs ${tab === item ? 'bg-white/20' : 'bg-slate-100'}`}>{counts[item]}</span>
          </button>
        ))}
      </div>
      <Notice>{t(`registers.notes.${tab}`)}</Notice>

      {tab === 'middlemen' ? (
        <DataTable
          key="middlemen"
          rows={registers.middlemen}
          rowKey={(item) => item.id}
          searchPlaceholder={t('registers.search')}
          toolbar={toolbar}
          minWidth="56rem"
          filters={[
            districtFilter(registers.middlemen),
            {
              key: 'status',
              label: t('table.dtStatus'),
              options: [...new Set(registers.middlemen.map((item) => item.status))].map((status) => ({ value: status, label: t(`registers.status.${status}`) })),
              test: (item, value) => item.status === value,
            },
          ]}
          columns={[
            {
              key: 'name',
              header: t('registers.tabs.middlemen'),
              sort: (item) => item.name,
              search: (item) => `${item.name} ${item.alias}`,
              cell: (item) => (
                <div className="min-w-[10rem]">
                  <p className="font-semibold">{item.name}</p>
                  {item.alias ? <p className="text-xs text-slate-600">{t('registers.alias')} “{item.alias}”</p> : null}
                </div>
              ),
            },
            { key: 'place', header: t('case.district'), sort: (item) => districtLabel(item.district, locale), search: (item) => `${item.village} ${item.district}`, cell: (item) => <span>{item.village}, {districtLabel(item.district, locale)}</span> },
            { key: 'route', header: t('registers.route'), search: (item) => `${item.route} ${item.routeHi}`, cell: (item) => pickText(locale, item.route, item.routeHi), hideBelow: 'md' },
            { key: 'modus', header: t('registers.modus'), search: (item) => `${item.modus} ${item.modusHi}`, cell: (item) => <span className="line-clamp-2 max-w-xs">{pickText(locale, item.modus, item.modusHi)}</span>, hideBelow: 'lg' },
            { key: 'status', header: t('table.dtStatus'), sort: (item) => item.status, cell: (item) => <span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${statusTone[item.status] ?? ''}`}>{t(`registers.status.${item.status}`)}</span> },
            linkedColumn('middlemen'),
            { key: 'view', header: '', cell: (item) => viewButton('middlemen', item.id) },
          ]}
        />
      ) : null}

      {tab === 'ngos' ? (
        <DataTable
          key="ngos"
          rows={registers.ngos}
          rowKey={(item) => item.id}
          searchPlaceholder={t('registers.search')}
          toolbar={toolbar}
          minWidth="52rem"
          filters={[districtFilter(registers.ngos)]}
          initialSort={{ key: 'rescues', dir: 'desc' }}
          columns={[
            { key: 'name', header: t('registers.ngo'), sort: (item) => item.name, cell: (item) => <span className="font-semibold">{item.name}</span> },
            { key: 'district', header: t('case.district'), sort: (item) => districtLabel(item.district, locale), cell: (item) => districtLabel(item.district, locale) },
            { key: 'reg', header: t('registers.regNo'), sort: (item) => item.registration, cell: (item) => <span className="font-mono text-xs">{item.registration}</span>, hideBelow: 'md' },
            { key: 'focus', header: t('registers.focus'), search: (item) => `${item.focus} ${item.focusHi}`, cell: (item) => pickText(locale, item.focus, item.focusHi), hideBelow: 'lg' },
            { key: 'contact', header: t('registers.contact'), search: (item) => `${item.contact} ${item.phone}`, cell: (item) => <span>{item.contact}<span className="block text-xs text-slate-500">{item.phone}</span></span> },
            { key: 'rescues', header: t('registers.rescues'), sort: (item) => item.rescues, cell: (item) => <span className="font-bold tabular-nums">{item.rescues}</span>, className: 'text-right' },
            linkedColumn('ngos'),
            { key: 'view', header: '', cell: (item) => viewButton('ngos', item.id) },
          ]}
        />
      ) : null}

      {tab === 'mukhias' ? (
        <DataTable
          key="mukhias"
          rows={registers.mukhias}
          rowKey={(item) => item.id}
          searchPlaceholder={t('registers.search')}
          toolbar={toolbar}
          minWidth="52rem"
          filters={[districtFilter(registers.mukhias)]}
          initialSort={{ key: 'households', dir: 'desc' }}
          columns={[
            { key: 'panchayat', header: t('registers.panchayat'), sort: (item) => item.panchayat, cell: (item) => <span className="font-semibold">{item.panchayat}</span> },
            { key: 'block', header: t('case.block'), sort: (item) => item.block, cell: (item) => item.block, hideBelow: 'md' },
            { key: 'district', header: t('case.district'), sort: (item) => districtLabel(item.district, locale), cell: (item) => districtLabel(item.district, locale) },
            { key: 'mukhia', header: t('registers.mukhia'), search: (item) => `${item.name} ${item.phone}`, cell: (item) => <span>{item.name}<span className="block text-xs text-slate-500">{item.phone}</span></span> },
            { key: 'households', header: t('registers.households'), sort: (item) => item.vulnerableHouseholds, cell: (item) => <span className="font-bold tabular-nums">{item.vulnerableHouseholds}</span> },
            { key: 'note', header: t('registers.note'), search: (item) => `${item.note} ${item.noteHi}`, cell: (item) => <span className="line-clamp-2 max-w-xs">{pickText(locale, item.note, item.noteHi)}</span>, hideBelow: 'lg' },
            linkedColumn('mukhias'),
            { key: 'view', header: '', cell: (item) => viewButton('mukhias', item.id) },
          ]}
        />
      ) : null}
      <p className="text-sm text-slate-600">{t('registers.demo')}</p>

      <Modal
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        icon={viewing ? (() => { const ViewIcon = TAB_ICON[viewing.tab]; return <ViewIcon size={18} aria-hidden /> })() : null}
        title={viewing ? fieldsOf(viewing.tab, viewing.id)[0]?.[1] ?? '' : ''}
        subtitle={viewing ? `${t('registers.title')} · ${t(`registers.tabs.${viewing.tab}`)}` : ''}
        footer={
          viewing ? (
            <>
              <button type="button" onClick={() => download(viewing.tab, 'csv', [viewing.id])} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700">
                <FileDown size={15} aria-hidden /> {t('reports.rowCsv')}
              </button>
              <button type="button" onClick={() => download(viewing.tab, 'pdf', [viewing.id])} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand-700 px-3 text-sm font-bold text-white">
                <Printer size={15} aria-hidden /> {t('reports.rowPdf')}
              </button>
            </>
          ) : null
        }
      >
        {viewing ? (
          <div className="grid gap-3">
            <DetailList items={fieldsOf(viewing.tab, viewing.id).filter(([label]) => label !== linkedLabel(viewing.tab)).map(([label, value]): [string, ReactNode] => [label, value])} />
            {linkedCases(viewing.tab, viewing.id).length > 0 ? (
              <div>
                <h3 className="mb-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">{linkedLabel(viewing.tab)}</h3>
                <div className="flex flex-wrap gap-2">
                  {caseLinks(viewing.tab, viewing.id)}
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </Modal>
    </div>
  )
}
