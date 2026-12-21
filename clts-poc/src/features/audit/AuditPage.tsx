import { DataTable } from '../../components/DataTable.tsx'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { userById } from '../../data/masters.ts'
import { downloadCsvReport, downloadXlsx } from '../../lib/export.ts'
import { formatDateTime, pickText } from '../../lib/format.ts'
import { useStore } from '../../store/Store.tsx'
import type { AuditAction } from '../../store/types.ts'
import { Button, Notice, PageHeading, SelectInput } from '../../components/ui.tsx'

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
      <DataTable
        rows={rows}
        rowKey={(item) => item.id}
        initialSort={{ key: 'when', dir: 'desc' }}
        empty={t('audit.empty')}
        minWidth="52rem"
        filters={[
          { key: 'role', label: t('audit.role'), options: [...new Set(rows.map((item) => item.role))].map((role) => ({ value: role, label: t(`roles.${role}`) })), test: (item, value) => item.role === value },
          { key: 'channel', label: t('table.dtType'), options: [{ value: 'web', label: 'Web' }, { value: 'mobile', label: t('audit.viaMobile') }], test: (item, value) => (item.channel ?? 'web') === value },
        ]}
        columns={[
          { key: 'when', header: t('audit.when'), sort: (item) => item.at, cell: (item) => <span className="whitespace-nowrap">{formatDateTime(item.at, locale)}</span> },
          {
            key: 'who',
            header: t('audit.who'),
            sort: (item) => { const actor = userById(item.userId); return actor ? pickText(locale, actor.name, actor.nameHi) : item.userName },
            cell: (item) => { const actor = userById(item.userId); return actor ? pickText(locale, actor.name, actor.nameHi) : item.userName },
          },
          { key: 'role', header: t('audit.role'), sort: (item) => t(`roles.${item.role}`), cell: (item) => t(`roles.${item.role}`), hideBelow: 'md' },
          {
            key: 'what',
            header: t('audit.what'),
            search: (item) => t(item.summaryKey, item.summaryParams),
            cell: (item) => (
              <>
                {t(item.summaryKey, item.summaryParams)}
                {item.channel === 'mobile' ? (
                  <span className="ml-2 inline-block rounded-full bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-800 ring-1 ring-brand-600">{t('audit.viaMobile')}</span>
                ) : null}
              </>
            ),
          },
          { key: 'ip', header: t('audit.ip'), sort: (item) => item.ip, cell: (item) => <span className="font-mono text-xs">{item.ip}</span>, hideBelow: 'lg' },
          { key: 'session', header: t('audit.session'), sort: (item) => item.sessionMinutes, cell: (item) => item.sessionMinutes, hideBelow: 'lg' },
        ]}
      />
    </div>
  )
}
