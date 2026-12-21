import { useMemo, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { acts, districts } from '../../data/masters.ts'
import { downloadCsvReport, downloadXlsx, printReport, type Report } from '../../lib/export.ts'
import { pickText, todayISO } from '../../lib/format.ts'
import { useStore } from '../../store/Store.tsx'
import { STATUS_ORDER } from '../../store/types.ts'
import { CaseTable, districtLabel } from '../../components/caseUi.tsx'
import { Button, ScreenBar, SelectInput, Stat } from '../../components/ui.tsx'

export function SearchPage() {
  const { t } = useTranslation()
  const [params, setParams] = useSearchParams()
  const { user, cases, locale, logExport } = useStore()
  const [query, setQuery] = useState(params.get('q') ?? '')
  const [districtId, setDistrictId] = useState(params.get('district') ?? '')
  const [status, setStatus] = useState(params.get('status') ?? '')
  const [act, setAct] = useState(params.get('act') ?? '')
  const [from, setFrom] = useState(params.get('from') ?? '')
  const [to, setTo] = useState(params.get('to') ?? '')

  const rows = useMemo(() => {
    if (!user) return []
    const q = (params.get('q') ?? '').trim().toLowerCase()
    return cases.filter((item) => {
      if (q) {
        const blob = [item.childId, item.name, item.nameHi, item.firNo, item.employerName, item.aadhaarLast4].join(' ').toLowerCase()
        if (!blob.includes(q)) return false
      }
      const district = params.get('district') ?? ''
      if (district && item.districtId !== district) return false
      const stage = params.get('status') ?? ''
      if (stage && item.status !== stage) return false
      const actId = params.get('act') ?? ''
      if (actId && !item.acts.includes(actId)) return false
      const start = params.get('from') ?? ''
      const end = params.get('to') ?? ''
      if (start && item.rescueDate < start) return false
      if (end && item.rescueDate > end) return false
      return true
    })
  }, [cases, params, user])

  if (!user) return null
  const withFir = rows.filter((item) => item.firNo).length
  const stillOpen = rows.filter((item) => item.status !== 'closed').length
  const districtCount = new Set(rows.map((item) => item.districtId)).size

  function apply(event: FormEvent) {
    event.preventDefault()
    const next = new URLSearchParams()
    if (query) next.set('q', query)
    if (districtId) next.set('district', districtId)
    if (status) next.set('status', status)
    if (act) next.set('act', act)
    if (from) next.set('from', from)
    if (to) next.set('to', to)
    setParams(next)
  }

  function resultReport(): Report {
    return {
      title: t('search.title'),
      subtitle: t('search.results', { count: rows.length }),
      header: [t('case.id'), t('case.name'), t('case.district'), t('table.stage'), t('case.rescueDate'), t('case.fir'), t('case.employer')],
      rows: rows.map((item) => [
        item.childId,
        pickText(locale, item.name, item.nameHi),
        districtLabel(item.districtId, locale),
        t(`status.${item.status}`),
        item.rescueDate,
        item.firNo,
        item.employerName,
      ]),
    }
  }

  function exportRows(kind: 'xlsx' | 'pdf' | 'csv') {
    const report = resultReport()
    if (kind === 'xlsx') downloadXlsx(`clts-search-${todayISO()}.xlsx`, report)
    else if (kind === 'csv') downloadCsvReport(`clts-search-${todayISO()}.csv`, report)
    else if (!printReport(report, t('reports.footer'))) return
    logExport(`${t('audit.exportWhat')} (${kind.toUpperCase()})`)
  }

  return (
    <div className="grid gap-3">
      <ScreenBar title={t('search.title')} note={t('search.lede')}>
        <Button type="button" variant="secondary" onClick={() => exportRows('xlsx')}>
          {t('reports.excel')}
        </Button>
        <Button type="button" variant="secondary" onClick={() => exportRows('pdf')}>
          {t('reports.pdf')}
        </Button>
        <Button type="button" variant="secondary" onClick={() => exportRows('csv')}>
          CSV
        </Button>
      </ScreenBar>
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        <Stat label={t('search.matches')} value={String(rows.length)} valueClass="text-brand-800" />
        <Stat label={t('search.districts')} value={String(districtCount)} />
        <Stat label={t('search.withFir')} value={String(withFir)} />
        <Stat label={t('search.stillOpen')} value={String(stillOpen)} valueClass="text-amber-700" />
      </div>
      <form className="grid gap-2 rounded-2xl border border-slate-200/80 bg-white p-3 shadow-sm md:grid-cols-3 xl:grid-cols-6" onSubmit={apply}>
        <label className="grid gap-1 text-sm font-semibold md:col-span-3 xl:col-span-2">
          {t('search.query')}
          <input className="min-h-10 rounded-xl border border-slate-300 px-3 font-normal" value={query} onChange={(event) => setQuery(event.target.value)} />
        </label>
        <label className="grid gap-1 text-sm font-semibold">
          {t('search.district')}
          <SelectInput value={districtId} onChange={(event) => setDistrictId(event.target.value)}>
            <option value="">{t('search.allDistricts')}</option>
            {districts.map((item) => (
              <option key={item.id} value={item.id}>
                {pickText(locale, item.name, item.nameHi)}
              </option>
            ))}
          </SelectInput>
        </label>
        <label className="grid gap-1 text-sm font-semibold">
          {t('search.stage')}
          <SelectInput value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="">{t('search.anyStage')}</option>
            {STATUS_ORDER.map((item) => (
              <option key={item} value={item}>
                {t(`status.${item}`)}
              </option>
            ))}
          </SelectInput>
        </label>
        <label className="grid gap-1 text-sm font-semibold">
          {t('search.act')}
          <SelectInput value={act} onChange={(event) => setAct(event.target.value)}>
            <option value="">{t('search.anyAct')}</option>
            {acts.map((item) => (
              <option key={item.id} value={item.id}>
                {pickText(locale, item.name, item.nameHi)}
              </option>
            ))}
          </SelectInput>
        </label>
        <label className="grid gap-1 text-sm font-semibold">
          {t('search.from')}
          <input type="date" className="min-h-10 rounded-xl border border-slate-300 px-3 font-normal" value={from} onChange={(event) => setFrom(event.target.value)} />
        </label>
        <label className="grid gap-1 text-sm font-semibold">
          {t('search.to')}
          <input type="date" className="min-h-10 rounded-xl border border-slate-300 px-3 font-normal" value={to} onChange={(event) => setTo(event.target.value)} />
        </label>
        <div className="flex items-end">
          <Button type="submit">{t('common.search')}</Button>
        </div>
      </form>
      <CaseTable key={params.toString()} rows={rows} emptyKey="search.empty" />
    </div>
  )
}
