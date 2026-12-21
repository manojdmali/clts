import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { districts } from '../../data/masters.ts'
import { Pager, usePaged } from '../../components/listing.tsx'
import { childLabel, districtLabel } from '../../components/caseUi.tsx'
import { Button, Notice, ScreenBar, SelectInput, Stat } from '../../components/ui.tsx'
import { deriveAlerts, type AlertKind } from '../../store/alerts.ts'
import { useStore } from '../../store/Store.tsx'
import { formatDate, pickText } from '../../lib/format.ts'

export function AlertsPage() {
  const { t } = useTranslation()
  const { user, cases, seenAlerts, markAlertSeen, locale } = useStore()
  const [kind, setKind] = useState('')
  const [districtId, setDistrictId] = useState('')
  const all = useMemo(() => deriveAlerts(cases), [cases])
  const rows = all.filter((item) => {
    const childCase = cases.find((row) => row.id === item.caseId)
    if (!childCase) return false
    if (districtId && childCase.districtId !== districtId) return false
    return !kind || item.kind === kind
  })
  const kinds = [...new Set(all.map((item) => item.kind))]
  const paged = usePaged(rows, 6)
  if (!user) return null
  const unseen = rows.filter((item) => !seenAlerts.includes(item.id)).length
  const urgent = rows.filter((item) => item.kind === 'cwc_overdue').length
  const other = rows.filter((item) => item.tone === 'info').length

  return (
    <div className="grid gap-3">
      <ScreenBar title={t('alerts.title')} note={t('alerts.lede')}>
        <SelectInput className="max-w-48" value={districtId} onChange={(event) => { setDistrictId(event.target.value); paged.setPage(1) }}>
          <option value="">{t('alerts.anyDistrict')}</option>
          {districts.map((item) => (
            <option key={item.id} value={item.id}>
              {pickText(locale, item.name, item.nameHi)}
            </option>
          ))}
        </SelectInput>
        <SelectInput className="max-w-xs" value={kind} onChange={(event) => { setKind(event.target.value); paged.setPage(1) }}>
          <option value="">{t('search.anyStage')}</option>
          {kinds.map((item) => (
            <option key={item} value={item}>
              {t(`alerts.${item as AlertKind}`)}
            </option>
          ))}
        </SelectInput>
      </ScreenBar>
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        <Stat label={t('alerts.total')} value={String(rows.length)} valueClass="text-brand-800" />
        <Stat label={t('alerts.unseen')} value={String(unseen)} />
        <Stat label={t('alerts.urgent')} value={String(urgent)} valueClass="text-red-700" />
        <Stat label={t('alerts.other')} value={String(other)} valueClass="text-amber-700" />
      </div>
      {rows.length === 0 ? <Notice>{t('alerts.empty')}</Notice> : null}
      {rows.length > 0 ? (
        <div className="overflow-x-auto rounded-3xl border border-slate-200/80 bg-white shadow-sm">
          <table className="w-full min-w-[48rem] border-collapse text-left">
            <thead className="bg-ink text-white">
              <tr>
                <th className="px-3 py-3 font-semibold">{t('alerts.title')}</th>
                <th className="px-3 py-3 font-semibold">{t('table.child')}</th>
                <th className="px-3 py-3 font-semibold">{t('table.district')}</th>
                <th className="px-3 py-3 font-semibold">{t('table.rescue')}</th>
                <th className="px-3 py-3 font-semibold">{t('alerts.open')}</th>
              </tr>
            </thead>
            <tbody>
              {paged.slice.map((item) => {
                const childCase = cases.find((row) => row.id === item.caseId)
                const tone = item.tone === 'danger' ? 'text-red-700' : item.tone === 'warn' ? 'text-amber-800' : 'text-slate-700'
                return (
                  <tr key={item.id} className="border-t border-slate-100 hover:bg-brand-50/60">
                    <td className={`px-3 py-3 font-semibold ${tone}`}>{t(`alerts.${item.kind}`)}</td>
                    <td className="px-3 py-3">
                      {childCase ? childLabel(childCase, locale) : item.childId}
                      <div className="font-mono text-slate-700">{item.childId}</div>
                    </td>
                    <td className="px-3 py-3">{childCase ? districtLabel(childCase.districtId, locale) : ''}</td>
                    <td className="px-3 py-3">{formatDate(item.at, locale)}</td>
                    <td className="px-3 py-3">
                      <span className="flex flex-wrap items-center gap-2">
                        <Link className="font-semibold text-brand-800 underline-offset-2 hover:underline" to={`/app/cases/${item.caseId}`}>
                          {t('alerts.open')}
                        </Link>
                        {!seenAlerts.includes(item.id) ? (
                          <Button variant="secondary" onClick={() => markAlertSeen(item.id)}>
                            {t('alerts.seen')}
                          </Button>
                        ) : null}
                      </span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      ) : null}
      <Pager page={paged.page} pages={paged.pages} from={paged.from} to={paged.to} total={paged.total} onPage={paged.setPage} />
    </div>
  )
}
