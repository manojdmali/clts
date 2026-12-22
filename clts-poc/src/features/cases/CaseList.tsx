// Children: the one place to find a child. Search, filters and downloads work on the same list.

import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Download, Plus, SlidersHorizontal, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { acts, departmentLabel } from '../../data/masters.ts'
import { downloadCsvReport, downloadXlsx, printReport, type Report } from '../../lib/export.ts'
import { pickText, todayISO } from '../../lib/format.ts'
import { useStore } from '../../store/Store.tsx'
import type { ChildCase } from '../../store/types.ts'
import { SLA_GROUPS, responsibleFor, slaGroup, slaOf, type SlaGroup } from '../../store/sla.ts'
import { GroupTiles } from '../../components/GroupTiles.tsx'
import { SLA_LOOK } from '../../components/slaLook.ts'
import { slaText } from '../../components/slaText.ts'
import { JOURNEY, canViewCase, journeyStep } from '../../store/workflow.ts'
import { CaseTable, districtLabel } from '../../components/caseUi.tsx'
import { ScreenBar, SelectInput } from '../../components/ui.tsx'

const MORE = ['act', 'from', 'to'] as const

export function CaseList() {
  const { t } = useTranslation()
  const { user, users, cases, settings, locale, logExport } = useStore()
  const [params, setParams] = useSearchParams()
  const [opened, setOpened] = useState(false)
  if (!user) return null

  const act = params.get('act') ?? ''
  const from = params.get('from') ?? ''
  const to = params.get('to') ?? ''
  // A step of the child's journey, or only the late ones, when opened from the Overview.
  const step = JOURNEY.find((item) => item === params.get('step'))
  // "late" is both late groups together: the menu, the Overview and older links use it.
  const chosen: SlaGroup | 'late' | undefined = params.get('late') === '1' || params.get('sla') === 'late' ? 'late' : SLA_GROUPS.find((item) => item === params.get('sla'))
  const more = [act, from, to].filter(Boolean).length
  // Filters in use are never hidden.
  const open = opened || more > 0
  const found = cases.filter(
    (item) =>
      canViewCase(user, item) &&
      (!step || journeyStep(item) === step) &&
      (!act || item.acts.includes(act)) &&
      (!from || item.rescueDate >= from) &&
      (!to || (item.rescueDate !== '' && item.rescueDate <= to)),
  )
  const groupOf = new Map(found.map((item) => [item.id, slaGroup(slaOf(item, settings))]))
  const isChosen = (group: SlaGroup) => chosen === group || (chosen === 'late' && (group === 'long' || group === 'recent'))
  const rows = chosen ? found.filter((item) => isChosen(groupOf.get(item.id)!)) : found
  const toggle = (state: SlaGroup) => {
    const next = new URLSearchParams(params)
    next.delete('late')
    if (chosen === state) next.delete('sla')
    else next.set('sla', state)
    setParams(next, { replace: true })
  }
  const setMore = (key: (typeof MORE)[number], value: string) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true })
  }

  function exportRows(kind: 'xlsx' | 'pdf' | 'csv', shown: ChildCase[]) {
    const report: Report = {
      title: t('case.title'),
      subtitle: t('search.results', { count: shown.length }),
      header: [t('case.id'), t('case.name'), t('case.district'), t('table.stage'), t('case.rescueDate'), t('case.fir'), t('case.employer'), t('sla.title'), t('sla.dueDate'), t('sla.department'), t('sla.officer')],
      rows: shown.map((item) => {
        const sla = slaOf(item, settings)
        const people = responsibleFor(item, users)
        return [
        item.childId,
        pickText(locale, item.name, item.nameHi),
        districtLabel(item.districtId, locale),
        t(`status.${item.status}`),
        item.rescueDate,
        item.firNo,
        item.employerName,
        slaText(sla, t, locale),
        sla.dueOn,
        people.map((entry) => departmentLabel(entry.department, locale)).join('; '),
        people.map((entry) => (entry.officers.length ? entry.officers.map((officer) => pickText(locale, officer.name, officer.nameHi)).join(', ') : `${t('sla.noOfficer')} (${t(`roles.${entry.role}`)})`)).join('; '),
        ]
      }),
    }
    if (kind === 'xlsx') downloadXlsx(`clts-children-${todayISO()}.xlsx`, report)
    else if (kind === 'csv') downloadCsvReport(`clts-children-${todayISO()}.csv`, report)
    else if (!printReport(report, t('reports.footer'))) return
    logExport(`${t('audit.exportWhat')} (${kind.toUpperCase()})`)
  }

  const button = 'inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-sm font-semibold'
  const dateInput = 'h-10 rounded-lg border border-slate-300 bg-white px-3 font-normal'
  return (
    <div className="grid gap-3">
      <ScreenBar title={t('case.title')} note={t('search.lede')}>
        {user.role === 'leo' ? (
          <Link to="/app/cases/new" className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-brand-700 px-4 text-sm font-bold text-white hover:bg-brand-800">
            <Plus aria-hidden size={16} /> {t('case.new')}
          </Link>
        ) : null}
      </ScreenBar>
      <GroupTiles
        label={t('sla.title')}
        className="sm:grid-cols-3 xl:grid-cols-6"
        tiles={SLA_GROUPS.map((key) => ({ key, label: t(`sla.group_${key}`), count: found.filter((item) => groupOf.get(item.id) === key).length, look: SLA_LOOK[key], on: isChosen(key) }))}
        onPick={toggle}
      />
      {open ? (
        <div id="more-filters" className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200/80 bg-white p-3 text-sm font-semibold shadow-sm">
          <label className="grid gap-1">
            {t('search.act')}
            <SelectInput value={act} onChange={(event) => setMore('act', event.target.value)}>
              <option value="">{t('search.anyAct')}</option>
              {acts.map((item) => (
                <option key={item.id} value={item.id}>
                  {pickText(locale, item.name, item.nameHi)}
                </option>
              ))}
            </SelectInput>
          </label>
          <label className="grid gap-1">
            {t('search.from')}
            <input type="date" className={dateInput} value={from} onChange={(event) => setMore('from', event.target.value)} />
          </label>
          <label className="grid gap-1">
            {t('search.to')}
            <input type="date" className={dateInput} value={to} onChange={(event) => setMore('to', event.target.value)} />
          </label>
        </div>
      ) : null}
      {step || chosen ? (
        <p className="flex flex-wrap items-center gap-2 text-sm">
          <span className="font-semibold">{[step ? t(`journey.${step}`) : '', chosen ? t(`sla.group_${chosen}`) : ''].filter(Boolean).join(' · ')}</span>
          <Link to="/app/cases" className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 font-semibold hover:bg-slate-50">
            <X aria-hidden size={14} /> {t('journey.showAll')}
          </Link>
        </p>
      ) : null}
      <CaseTable
        key={`${user.id}|${params.get('q') ?? ''}|${step ?? ''}|${chosen ?? ''}`}
        rows={rows}
        emptyKey="search.empty"
        initialQuery={params.get('q') ?? ''}
        initialFilters={{ district: params.get('district') ?? '', stage: params.get('status') ?? '' }}
        toolbar={(shown) => (
          <>
            <button type="button" aria-expanded={open} aria-controls="more-filters" onClick={() => setOpened(!open)} className={`${button} ${more ? 'border-brand-600 text-brand-800' : 'border-slate-300 bg-white'}`}>
              <SlidersHorizontal aria-hidden size={14} /> {t('search.more')}
              {more ? ` (${more})` : ''}
            </button>
            <label className="relative">
              <span className="sr-only">{t('search.download')}</span>
              <Download aria-hidden size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2" />
              <select
                value=""
                disabled={shown.length === 0}
                onChange={(event) => exportRows(event.target.value as 'xlsx' | 'pdf' | 'csv', shown)}
                className="h-9 cursor-pointer rounded-lg border border-slate-300 bg-white pl-8 pr-2 text-sm font-semibold disabled:opacity-50"
              >
                <option value="">{t('search.download')}</option>
                <option value="xlsx">{t('reports.excel')}</option>
                <option value="pdf">{t('reports.pdf')}</option>
                <option value="csv">CSV</option>
              </select>
            </label>
          </>
        )}
      />
    </div>
  )
}
