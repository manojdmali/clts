import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CheckCheck } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { childLabel, districtLabel } from '../../components/caseUi.tsx'
import { DataTable } from '../../components/DataTable.tsx'
import { GroupTiles } from '../../components/GroupTiles.tsx'
import { SlaCell } from '../../components/Sla.tsx'
import { ALERT_LOOK } from '../../components/slaLook.ts'
import { ScreenBar } from '../../components/ui.tsx'
import { ALERT_GROUPS, DOERS, alertGroup, alertOwners, alertsFor, type AlertGroup, type AlertKind } from '../../store/alerts.ts'
import { slaOf, slaRank } from '../../store/sla.ts'
import { useStore } from '../../store/Store.tsx'
import { pickText } from '../../lib/format.ts'
import { EscalationInbox } from './EscalationInbox.tsx'

export function AlertsPage() {
  const { t } = useTranslation()
  const [params, setParams] = useSearchParams()
  const { user, users, cases, settings, seenAlerts, markAlertSeen, locale } = useStore()
  const all = useMemo(() => {
    if (!user) return []
    return alertsFor(user, cases, settings).map((item) => {
      const childCase = cases.find((row) => row.id === item.caseId)
      return { ...item, childCase, group: alertGroup(item, childCase, settings), owners: childCase ? alertOwners(item, childCase) : [] }
    })
  }, [cases, settings, user])
  if (!user) return null
  // Those who watch over the work see who has to act. The administrator does not tick alerts off for the officers.
  const watches = !DOERS.includes(user.role)
  const maySee = user.role !== 'admin'
  const chosen = ALERT_GROUPS.find((item) => item === params.get('group'))
  const rows = chosen ? all.filter((item) => item.group === chosen) : all
  const toggle = (group: AlertGroup) => {
    const next = new URLSearchParams(params)
    if (chosen === group) next.delete('group')
    else next.set('group', group)
    setParams(next, { replace: true })
  }
  type Row = (typeof all)[number]
  /** The officers of the child's district who hold this job. */
  const officers = (item: Row, role: string) =>
    users.filter((entry) => entry.active && entry.role === role && entry.districtId === item.childCase?.districtId).map((entry) => pickText(locale, entry.name, entry.nameHi)).join(', ')
  const kinds = [...new Set(rows.map((item) => item.kind))]
  const districtIds = [...new Set(rows.map((item) => item.childCase?.districtId ?? ''))].filter(Boolean)

  return (
    <div className="grid gap-3">
      <ScreenBar title={user.role === 'dcpu' ? t('nav.sirQueue') : t('alerts.title')} note={t(watches ? 'alerts.ledeWatch' : 'alerts.lede')} />
      <EscalationInbox />
      <GroupTiles
        label={t('alerts.title')}
        className="lg:grid-cols-4"
        tiles={ALERT_GROUPS.map((key) => ({ key, label: t(`alerts.group_${key}`), count: all.filter((item) => item.group === key).length, look: ALERT_LOOK[key], on: chosen === key }))}
        onPick={toggle}
      />
      <DataTable
        groups={ALERT_GROUPS.map((key) => {
          const { icon: Icon, head, text } = ALERT_LOOK[key]
          return { key, label: t(`alerts.group_${key}`), className: head, icon: <Icon aria-hidden size={16} className={`shrink-0 ${text}`} /> }
        })}
        groupOf={(item) => item.group}
        rows={rows}
        rowKey={(item) => item.id}
        initialFilters={{ kind: params.get('kind') ?? '', owner: params.get('role') ?? '', district: params.get('district') ?? '' }}
        initialSort={{ key: 'limit', dir: 'asc' }}
        empty={t('alerts.empty')}
        minWidth={watches ? '66rem' : '46rem'}
        rowClassName={(item) => (seenAlerts.includes(item.id) ? 'text-slate-500' : '')}
        filters={[
          ...(watches ? [{ key: 'owner', label: t('alerts.owner'), options: DOERS.filter((role) => rows.some((item) => item.owners.includes(role))).map((role) => ({ value: role as string, label: t(`roles.${role}`) })), test: (item: Row, value: string) => (item.owners as string[]).includes(value) }] : []),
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
                {t(`alerts.${item.kind}`)}
                {maySee && !seenAlerts.includes(item.id) ? <span className="rounded-full bg-brand-100 px-1.5 text-[11px] font-bold text-brand-800">{t('table.dtNew')}</span> : null}
              </span>
            ),
          },
          { key: 'limit', header: t('sla.title'), sort: (item) => (item.childCase ? slaRank(slaOf(item.childCase, settings)) : 0), search: () => '', cell: (item) => (item.childCase ? <SlaCell childCase={item.childCase} /> : null) },
          {
            key: 'child',
            header: t('table.child'),
            sort: (item) => (item.childCase ? childLabel(item.childCase, locale) : item.childId),
            search: (item) => `${item.childCase ? `${item.childCase.name} ${item.childCase.nameHi}` : ''} ${item.childId}`,
            cell: (item) => (
              <>
                {item.childCase ? childLabel(item.childCase, locale) : item.childId}
                <div className="whitespace-nowrap font-mono text-[11px] text-slate-600">{item.childId}</div>
              </>
            ),
          },
          { key: 'district', header: t('table.district'), sort: (item) => (item.childCase ? districtLabel(item.childCase.districtId, locale) : ''), cell: (item) => (item.childCase ? districtLabel(item.childCase.districtId, locale) : ''), hideBelow: 'md' },
          ...(watches ? [{ key: 'owner', header: t('alerts.owner'), sort: (item: Row) => item.owners.map((role) => t(`roles.${role}`)).join(', '), search: (item: Row) => item.owners.map((role) => `${t(`roles.${role}`)} ${officers(item, role)}`).join(' '), cell: (item: Row) => (
            <ul className="grid min-w-[21rem] gap-0.5 leading-snug">
              {item.owners.map((role) => <li key={role}><b>{t(`roles.${role}`)}:</b> {officers(item, role) || t('sla.noOfficer')}</li>)}
            </ul>
          ) }] : []),
          {
            key: 'act',
            header: t('alerts.open'),
            cell: (item) => (
              <span className="flex flex-wrap items-center gap-2">
                <Link className="inline-flex h-9 items-center whitespace-nowrap rounded-lg border border-brand-700 bg-white px-3 text-xs font-bold text-brand-800 hover:bg-brand-50" to={`/app/cases/${item.caseId}`}>
                  {t('alerts.open')}
                </Link>
                {maySee && !seenAlerts.includes(item.id) ? (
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
