import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { CheckCheck } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { childLabel, districtLabel } from '../../components/caseUi.tsx'
import { DataTable } from '../../components/DataTable.tsx'
import { ScreenBar, Stat } from '../../components/ui.tsx'
import { deriveAlerts, type AlertKind } from '../../store/alerts.ts'
import { useStore } from '../../store/Store.tsx'
import { canViewCase } from '../../store/workflow.ts'
import { formatDate } from '../../lib/format.ts'

const toneDot = { danger: 'bg-red-600', warn: 'bg-amber-500', info: 'bg-sky-500' } as const

export function AlertsPage() {
  const { t } = useTranslation()
  const { user, cases, seenAlerts, markAlertSeen, locale } = useStore()
  const rows = useMemo(() => {
    if (!user) return []
    return deriveAlerts(cases)
      .map((item) => ({ ...item, childCase: cases.find((row) => row.id === item.caseId) }))
      .filter((item) => item.childCase && canViewCase(user, item.childCase))
  }, [cases, user])
  if (!user) return null
  const unseen = rows.filter((item) => !seenAlerts.includes(item.id)).length
  const urgent = rows.filter((item) => item.kind === 'cwc_overdue').length
  const other = rows.filter((item) => item.tone === 'info').length
  const kinds = [...new Set(rows.map((item) => item.kind))]
  const districtIds = [...new Set(rows.map((item) => item.childCase?.districtId ?? ''))].filter(Boolean)

  return (
    <div className="grid gap-3">
      <ScreenBar title={t('alerts.title')} note={t('alerts.lede')} />
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        <Stat label={t('alerts.total')} value={String(rows.length)} valueClass="text-brand-800" />
        <Stat label={t('alerts.unseen')} value={String(unseen)} />
        <Stat label={t('alerts.urgent')} value={String(urgent)} valueClass="text-red-700" />
        <Stat label={t('alerts.other')} value={String(other)} valueClass="text-amber-700" />
      </div>
      <DataTable
        rows={rows}
        rowKey={(item) => item.id}
        initialSort={{ key: 'when', dir: 'desc' }}
        empty={t('alerts.empty')}
        minWidth="46rem"
        rowClassName={(item) => (seenAlerts.includes(item.id) ? 'text-slate-500' : '')}
        filters={[
          { key: 'kind', label: t('table.dtType'), options: kinds.map((kind) => ({ value: kind, label: t(`alerts.${kind as AlertKind}`) })), test: (item, value) => item.kind === value },
          {
            key: 'district',
            label: t('table.district'),
            options: districtIds.map((id) => ({ value: id, label: districtLabel(id, locale) })).sort((a, b) => a.label.localeCompare(b.label)),
            test: (item, value) => item.childCase?.districtId === value,
          },
          {
            key: 'seen',
            label: t('table.dtStatus'),
            options: [
              { value: 'new', label: t('alerts.unseen') },
              { value: 'seen', label: t('alerts.seen') },
            ],
            test: (item, value) => (value === 'seen') === seenAlerts.includes(item.id),
          },
        ]}
        columns={[
          {
            key: 'alert',
            header: t('alerts.title'),
            sort: (item) => t(`alerts.${item.kind}`),
            cell: (item) => (
              <span className="inline-flex min-w-[12rem] items-center gap-2 font-semibold">
                <span className={`h-2 w-2 shrink-0 rounded-full ${toneDot[item.tone as keyof typeof toneDot] ?? 'bg-slate-400'}`} aria-hidden="true" />
                <span className={item.tone === 'danger' ? 'text-red-700' : item.tone === 'warn' ? 'text-amber-800' : ''}>{t(`alerts.${item.kind}`)}</span>
                {!seenAlerts.includes(item.id) ? <span className="rounded-full bg-red-600 px-1.5 text-[10px] font-bold uppercase text-white">{t('table.dtNew')}</span> : null}
              </span>
            ),
          },
          {
            key: 'child',
            header: t('table.child'),
            sort: (item) => (item.childCase ? childLabel(item.childCase, locale) : item.childId),
            search: (item) => `${item.childCase ? `${item.childCase.name} ${item.childCase.nameHi}` : ''} ${item.childId}`,
            cell: (item) => (
              <>
                {item.childCase ? childLabel(item.childCase, locale) : item.childId}
                <div className="font-mono text-[11px] text-slate-600">{item.childId}</div>
              </>
            ),
          },
          { key: 'district', header: t('table.district'), sort: (item) => (item.childCase ? districtLabel(item.childCase.districtId, locale) : ''), cell: (item) => (item.childCase ? districtLabel(item.childCase.districtId, locale) : ''), hideBelow: 'md' },
          { key: 'when', header: t('table.rescue'), sort: (item) => item.at, cell: (item) => <span className="whitespace-nowrap">{formatDate(item.at, locale)}</span> },
          {
            key: 'act',
            header: t('alerts.open'),
            cell: (item) => (
              <span className="flex flex-wrap items-center gap-2">
                <Link className="inline-flex h-8 items-center rounded-lg bg-brand-700 px-3 text-xs font-bold text-white hover:bg-brand-800" to={`/app/cases/${item.caseId}`}>
                  {t('alerts.open')}
                </Link>
                {!seenAlerts.includes(item.id) ? (
                  <button type="button" onClick={() => markAlertSeen(item.id)} className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-300 px-2.5 text-xs font-semibold hover:bg-slate-50">
                    <CheckCheck aria-hidden size={14} /> {t('alerts.seen')}
                  </button>
                ) : null}
              </span>
            ),
          },
        ]}
      />
    </div>
  )
}
