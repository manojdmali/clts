import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { userById } from '../../data/masters.ts'
import { downloadCsvReport, downloadXlsx } from '../../lib/export.ts'
import { formatDateTime, pickText } from '../../lib/format.ts'
import { useStore } from '../../store/Store.tsx'
import type { AuditAction } from '../../store/types.ts'
import { Button, Notice, PageHeading, SelectInput } from '../../components/ui.tsx'
import { Pager, usePaged } from '../../components/listing.tsx'

const actions: AuditAction[] = [
  'login',
  'logout',
  'view',
  'create',
  'edit',
  'lock',
  'export',
  'verify',
  'return',
  'cwc',
  'card',
  'rehab',
  'cci',
  'legal',
  'reintegration',
  'close',
  'prosecution',
  'compensation',
  'timeout',
  'sync',
  'reset',
]

export function AuditPage() {
  const { t } = useTranslation()
  const { user, audit, locale, logExport } = useStore()
  const [action, setAction] = useState('')
  const rows = audit.filter((item) => !action || item.action === action)
  const paged = usePaged(rows, 5)
  if (!user || (user.role !== 'admin' && user.role !== 'lc')) return <Notice tone="warn">{t('common.notAllowed')}</Notice>

  function exportLog(kind: 'xlsx' | 'csv' = 'csv') {
    const body = rows.map((item) => {
      const actor = userById(item.userId)
      return [
        item.at,
        actor ? pickText(locale, actor.name, actor.nameHi) : item.userName,
        item.role,
        item.action,
        t(item.summaryKey, item.summaryParams),
        item.ip,
        String(item.sessionMinutes),
        item.channel === 'mobile' ? t('audit.channelMobile') : t('audit.channelWeb'),
      ]
    })
    const report = {
      title: t('audit.title'),
      header: [t('audit.when'), t('audit.who'), t('audit.role'), t('audit.action'), t('audit.what'), t('audit.ip'), t('audit.session'), t('audit.channel')],
      rows: body,
    }
    if (kind === 'xlsx') downloadXlsx('clts-audit.xlsx', report)
    else downloadCsvReport('clts-audit.csv', report)
    logExport(`audit (${kind.toUpperCase()})`)
  }

  return (
    <div className="grid gap-4">
      <PageHeading title={t('audit.title')} lede={t('audit.lede')} />
      <div className="flex flex-wrap gap-3">
        <SelectInput className="max-w-xs" value={action} onChange={(event) => setAction(event.target.value)}>
          <option value="">{t('audit.any')}</option>
          {actions.map((item) => (
            <option key={item} value={item}>
              {t(`audit.actionLabel.${item}`)}
            </option>
          ))}
        </SelectInput>
        <Button variant="secondary" onClick={() => exportLog('xlsx')}>
          {t('reports.excel')}
        </Button>
        <Button variant="secondary" onClick={() => exportLog('csv')}>
          CSV
        </Button>
      </div>
      {rows.length === 0 ? <Notice>{t('audit.empty')}</Notice> : null}
      <div className="overflow-x-auto rounded-3xl border border-slate-200/80 bg-white shadow-sm">
        <table className="w-full min-w-[48rem] text-left">
          <thead className="bg-ink text-white">
            <tr>
              <th className="px-3 py-3">{t('audit.when')}</th>
              <th className="px-3 py-3">{t('audit.who')}</th>
              <th className="px-3 py-3">{t('audit.role')}</th>
              <th className="px-3 py-3">{t('audit.what')}</th>
              <th className="px-3 py-3">{t('audit.ip')}</th>
              <th className="px-3 py-3">{t('audit.session')}</th>
            </tr>
          </thead>
          <tbody>
            {paged.slice.map((item) => {
              const actor = userById(item.userId)
              return (
                <tr key={item.id} className="border-t border-slate-100">
                  <td className="px-3 py-3">{formatDateTime(item.at, locale)}</td>
                  <td className="px-3 py-3">{actor ? pickText(locale, actor.name, actor.nameHi) : item.userName}</td>
                  <td className="px-3 py-3">{t(`roles.${item.role}`)}</td>
                  <td className="px-3 py-3">
                    {t(item.summaryKey, item.summaryParams)}
                    {item.channel === 'mobile' ? (
                      <span className="ml-2 inline-block rounded-full bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-800 ring-1 ring-brand-600">
                        {t('audit.viaMobile')}
                      </span>
                    ) : null}
                  </td>
                  <td className="px-3 py-3">{item.ip}</td>
                  <td className="px-3 py-3">{item.sessionMinutes}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <Pager page={paged.page} pages={paged.pages} from={paged.from} to={paged.to} total={paged.total} onPage={paged.setPage} />
    </div>
  )
}
