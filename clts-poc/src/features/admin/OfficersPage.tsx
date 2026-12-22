// Officers' work: what waits with each officer, what is late, and where children wait with no officer at all.
// For the administrator and for those who watch over the work.

import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { DataTable } from '../../components/DataTable.tsx'
import { districtLabel } from '../../components/caseUi.tsx'
import { ScreenBar, Stat } from '../../components/ui.tsx'
import { canOpen } from '../../app/access.ts'
import { officerPlace } from '../../data/masters.ts'
import { formatDateTime, formatNumber, pickText } from '../../lib/format.ts'
import { DOERS, districtGaps, officerLoads, type DistrictGap, type OfficerLoad } from '../../store/alerts.ts'
import { useStore } from '../../store/Store.tsx'
import { PhoneViewLink } from '../field/PhoneView.tsx'

export function OfficersPage() {
  const { t } = useTranslation()
  const { user, users, cases, settings, audit, locale } = useStore()
  if (!user) return null
  const loads = officerLoads(user, users, cases, settings)
  const gaps = districtGaps(user, users, cases)
  const number = (value: number) => formatNumber(value, locale)
  const last = (id: string) => audit.find((entry) => entry.userId === id)?.at ?? ''
  const place = (item: OfficerLoad) => officerPlace(item.officer, locale) || t('access.scope_state')
  return (
    <div className="grid gap-4">
      <ScreenBar title={t('nav.officers')} note={t('officers.lede')} />
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        <Stat label={t('officers.active')} value={number(loads.length)} />
        <Stat label={t('officers.withLate')} value={number(loads.filter((item) => item.late > 0).length)} valueClass="text-ink" />
        <Stat label={t('officers.gapChildren')} value={number(gaps.reduce((sum, item) => sum + item.children, 0))} valueClass="text-ink" />
        <Stat label={t('officers.gapDistricts')} value={number(gaps.length)} valueClass="text-amber-700" />
      </div>
      <DataTable<OfficerLoad>
        title={t('officers.tableTitle')}
        rows={loads}
        rowKey={(item) => item.officer.id}
        searchPlaceholder={t('users.search')}
        minWidth="52rem"
        filters={[
          { key: 'role', label: t('audit.role'), options: DOERS.filter((role) => loads.some((item) => item.officer.role === role)).map((role) => ({ value: role, label: t(`roles.${role}`) })), test: (item, value) => item.officer.role === value },
          { key: 'district', label: t('case.district'), options: [...new Set(loads.map((item) => item.officer.districtId ?? ''))].filter(Boolean).map((id) => ({ value: id, label: districtLabel(id, locale) })), test: (item, value) => item.officer.districtId === value },
        ]}
        columns={[
          {
            key: 'name',
            header: t('officers.officer'),
            sort: (item) => pickText(locale, item.officer.name, item.officer.nameHi),
            search: (item) => `${item.officer.name} ${item.officer.nameHi} ${place(item)}`,
            cell: (item) => (
              <span className="flex items-center gap-2.5">
                <PhoneViewLink officer={item.officer} keepPlace />
                <span className="min-w-0">
                  <span className="block font-semibold">{pickText(locale, item.officer.name, item.officer.nameHi)}</span>
                  <span className="block text-xs text-slate-600">{t(`roles.${item.officer.role}`)}</span>
                </span>
              </span>
            ),
          },
          { key: 'place', header: t('users.place'), sort: place, cell: place },
          { key: 'work', header: t('officers.work'), sort: (item) => item.work, cell: (item) => <span className="tabular-nums">{number(item.work)}</span> },
          {
            key: 'late',
            header: t('officers.late'),
            sort: (item) => item.late,
            cell: (item) => <span className={`tabular-nums ${item.late ? 'font-bold text-orange-900' : ''}`}>{number(item.late)}</span>,
          },
          {
            key: 'alerts',
            header: t('nav.alerts'),
            sort: (item) => item.alerts,
            cell: (item) =>
              // Those who only watch see just the late alerts on the Alerts screen, so the link would not match the number.
              item.alerts && user.role === 'admin' ? (
                <Link className="font-semibold text-brand-800 underline underline-offset-2" to={`/app/alerts?role=${item.officer.role}${item.officer.districtId ? `&district=${item.officer.districtId}` : ''}`}>
                  {t('officers.seeAlerts', { count: item.alerts })}
                </Link>
              ) : (
                number(item.alerts)
              ),
          },
          { key: 'last', header: t('officers.lastActive'), sort: (item) => last(item.officer.id), cell: (item) => (last(item.officer.id) ? formatDateTime(last(item.officer.id), locale) : t('users.never')), hideBelow: 'md' },
        ]}
      />
      <DataTable<DistrictGap>
        title={t('officers.gapTitle')}
        rows={gaps}
        rowKey={(item) => item.districtId}
        initialSort={{ key: 'children', dir: 'desc' }}
        empty={t('officers.noGap')}
        minWidth="36rem"
        toolbar={canOpen(user.role, 'users') ? <Link to="/app/users" className="inline-flex h-9 items-center rounded-lg bg-brand-700 px-3 text-sm font-semibold text-white hover:bg-brand-800">{t('officers.addOfficer')}</Link> : undefined}
        columns={[
          { key: 'district', header: t('case.district'), sort: (item) => districtLabel(item.districtId, locale), cell: (item) => <Link className="font-semibold text-brand-800 underline underline-offset-2" to={`/app/cases?district=${item.districtId}`}>{districtLabel(item.districtId, locale)}</Link> },
          { key: 'children', header: t('officers.waiting'), sort: (item) => item.children, cell: (item) => <span className="tabular-nums">{number(item.children)}</span> },
          { key: 'roles', header: t('officers.missing'), cell: (item) => item.roles.map((role) => t(`roles.${role}`)).join(', ') },
        ]}
      />
    </div>
  )
}
