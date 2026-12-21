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
import { Notice, ScreenBar, TextInput } from '../../components/ui.tsx'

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
  const [query, setQuery] = useState('')
  const q = query.trim().toLowerCase()
  const match = (...values: string[]) => !q || values.some((value) => value.toLowerCase().includes(q))

  const middlemen = registers.middlemen.filter((item) => match(item.name, item.alias, item.village, item.route, item.district))
  const ngos = registers.ngos.filter((item) => match(item.name, item.district, item.focus, item.registration))
  const mukhias = registers.mukhias.filter((item) => match(item.panchayat, item.block, item.district, item.name))

  if (!user) return null
  const caseLink = (caseId: string) => {
    const row = cases.find((item) => item.id === caseId)
    if (!row) return null
    return canViewCase(user, row) ? (
      <Link key={caseId} className="font-mono text-sm font-semibold text-brand-800 underline-offset-2 hover:underline" to={`/app/cases/${row.id}`}>
        {row.childId}
      </Link>
    ) : (
      <span key={caseId} className="font-mono text-sm text-slate-600">
        {row.childId}
      </span>
    )
  }

  return (
    <div className="grid gap-3">
      <ScreenBar title={t('registers.title')} note={t('registers.lede')}>
        <TextInput className="max-w-64" placeholder={t('registers.search')} value={query} onChange={(event) => setQuery(event.target.value)} />
      </ScreenBar>
      <div className="flex flex-wrap gap-2" role="tablist" aria-label={t('registers.title')}>
        {TABS.map((item) => (
          <button
            key={item}
            type="button"
            role="tab"
            aria-selected={tab === item}
            onClick={() => setTab(item)}
            className={`min-h-11 cursor-pointer rounded-xl border px-4 font-semibold ${tab === item ? 'border-brand-700 bg-brand-50 text-brand-800' : 'border-slate-200 bg-white'}`}
          >
            {t(`registers.tabs.${item}`)} ({item === 'middlemen' ? middlemen.length : item === 'ngos' ? ngos.length : mukhias.length})
          </button>
        ))}
      </div>
      <Notice>{t(`registers.notes.${tab}`)}</Notice>

      {tab === 'middlemen' ? (
        <ul className="grid gap-3 lg:grid-cols-2">
          {middlemen.map((item) => (
            <li key={item.id} className="grid gap-2 rounded-3xl border border-slate-200/80 bg-white p-4 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-lg font-bold">
                    {item.name}
                    {item.alias ? <span className="font-normal text-slate-600"> ({t('registers.alias')} “{item.alias}”)</span> : null}
                  </p>
                  <p className="text-sm text-slate-700">
                    {item.village}, {districtLabel(item.district, locale)}
                  </p>
                </div>
                <span className={`rounded-full px-3 py-1 text-sm font-semibold ring-1 ${statusTone[item.status] ?? ''}`}>{t(`registers.status.${item.status}`)}</span>
              </div>
              <p>
                <span className="font-semibold">{t('registers.route')}:</span> {pickText(locale, item.route, item.routeHi)}
              </p>
              <p>
                <span className="font-semibold">{t('registers.modus')}:</span> {pickText(locale, item.modus, item.modusHi)}
              </p>
              <p className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">{t('registers.linked')}:</span>
                {item.caseIds.length ? item.caseIds.map(caseLink) : <span className="text-slate-600">{t('common.none')}</span>}
              </p>
            </li>
          ))}
        </ul>
      ) : null}

      {tab === 'ngos' ? (
        <Table
          header={[t('registers.ngo'), t('case.district'), t('registers.regNo'), t('registers.focus'), t('registers.contact'), t('registers.rescues')]}
          rows={ngos.map((item) => [item.name, districtLabel(item.district, locale), item.registration, pickText(locale, item.focus, item.focusHi), `${item.contact} · ${item.phone}`, String(item.rescues)])}
        />
      ) : null}

      {tab === 'mukhias' ? (
        <Table
          header={[t('registers.panchayat'), t('case.block'), t('case.district'), t('registers.mukhia'), t('registers.households'), t('registers.note')]}
          rows={mukhias.map((item) => [item.panchayat, item.block, districtLabel(item.district, locale), `${item.name} · ${item.phone}`, String(item.vulnerableHouseholds), pickText(locale, item.note, item.noteHi)])}
        />
      ) : null}
      <p className="text-sm text-slate-600">{t('registers.demo')}</p>
    </div>
  )
}

function Table({ header, rows }: { header: string[]; rows: string[][] }) {
  return (
    <div className="overflow-x-auto rounded-3xl border border-slate-200/80 bg-white shadow-sm">
      <table className="w-full min-w-[44rem] text-left">
        <thead className="bg-ink text-white">
          <tr>
            {header.map((cell) => (
              <th key={cell} className="px-3 py-3 font-semibold">
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index} className="border-t border-slate-100">
              {row.map((cell, c) => (
                <td key={c} className="px-3 py-3">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
