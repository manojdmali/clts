// Registers kept alongside the case records, as in the earlier Bihar CLTS: middlemen and agents
// ("Gunda Panji"), NGOs working on rescue, and Mukhias (Panchayati Raj members) of vulnerable panchayats.

import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import registers from '../../data/registers.json'
import { pickText } from '../../lib/format.ts'
import { useStore } from '../../store/Store.tsx'
import { canViewCase } from '../../store/workflow.ts'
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
  const { user, cases, locale } = useStore()
  const [tab, setTab] = useState<Tab>('middlemen')

  if (!user) return null
  const caseLink = (caseId: string) => {
    const row = cases.find((item) => item.id === caseId)
    if (!row) return null
    return canViewCase(user, row) ? (
      <Link key={caseId} className="font-mono text-xs font-semibold text-brand-800 underline-offset-2 hover:underline" to={`/app/cases/${row.id}`}>
        {row.childId}
      </Link>
    ) : (
      <span key={caseId} className="font-mono text-xs text-slate-600">
        {row.childId}
      </span>
    )
  }
  const districtFilter = <T extends { district: string }>(items: T[]) => ({
    key: 'district',
    label: t('case.district'),
    options: [...new Set(items.map((item) => item.district))].map((id) => ({ value: id, label: districtLabel(id, locale) })).sort((a, b) => a.label.localeCompare(b.label)),
    test: (item: T, value: string) => item.district === value,
  })
  const counts: Record<Tab, number> = { middlemen: registers.middlemen.length, ngos: registers.ngos.length, mukhias: registers.mukhias.length }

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
            {
              key: 'linked',
              header: t('registers.linked'),
              sort: (item) => item.caseIds.length,
              cell: (item) => <span className="flex flex-wrap gap-1.5">{item.caseIds.length ? item.caseIds.map(caseLink) : <span className="text-slate-400">{t('common.none')}</span>}</span>,
            },
          ]}
        />
      ) : null}

      {tab === 'ngos' ? (
        <DataTable
          key="ngos"
          rows={registers.ngos}
          rowKey={(item) => item.id}
          searchPlaceholder={t('registers.search')}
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
          ]}
        />
      ) : null}

      {tab === 'mukhias' ? (
        <DataTable
          key="mukhias"
          rows={registers.mukhias}
          rowKey={(item) => item.id}
          searchPlaceholder={t('registers.search')}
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
          ]}
        />
      ) : null}
      <p className="text-sm text-slate-600">{t('registers.demo')}</p>
    </div>
  )
}
