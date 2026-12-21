import { useMemo, useState } from 'react'
import { Pager, usePaged } from '../../components/listing.tsx'
import { useTranslation } from 'react-i18next'
import { acts, blocks, districts, stations, users } from '../../data/masters.ts'
import { schemes } from '../../lib/schemes.ts'
import { deriveAlerts } from '../../store/alerts.ts'
import { useStore } from '../../store/Store.tsx'
import type { AuditAction, RoleId } from '../../store/types.ts'
import { workQueue } from '../../store/workflow.ts'
import { formatDateTime, pickText } from '../../lib/format.ts'
import { Button, DetailGrid, Notice, PageHeading, ScreenBar, Section, SelectInput, Stat } from '../../components/ui.tsx'
import { PREVIEW_EVENT } from '../../components/SessionTimeout.tsx'

const perms = ['register', 'forward', 'verify', 'cwc', 'rehab', 'card', 'care', 'district', 'state', 'audit', 'masters'] as const

const matrix: Record<RoleId, (typeof perms)[number][]> = {
  leo: ['register', 'forward'],
  ls: ['verify', 'rehab'],
  cwc: ['cwc', 'card'],
  cci: ['care'],
  dcpu: ['district'],
  nodal_education: ['rehab'],
  nodal_health: ['rehab'],
  nodal_social: ['rehab'],
  dm: ['district'],
  lc: ['state', 'audit'],
  scps: ['state'],
  cid: ['state'],
  admin: ['state', 'audit', 'masters'],
}

export function AdminHome() {
  const { t } = useTranslation()
  const { cases, audit, locale } = useStore()
  const latest = audit[0]
  return (
    <div className="grid gap-5">
      <PageHeading title={t('queue.adminTitle')} lede={t('queue.adminLede')} />
      <div className="grid gap-3 sm:grid-cols-3">
        <Section title={t('admin.users')}>
          <p className="text-3xl font-bold">{users.length}</p>
        </Section>
        <Section title={t('admin.cases')}>
          <p className="text-3xl font-bold">{cases.length}</p>
        </Section>
        <Section title={t('admin.lastAudit')}>
          <p>{latest ? t(latest.summaryKey, latest.summaryParams) : t('audit.empty')}</p>
          {latest ? <p>{formatDateTime(latest.at, locale)}</p> : null}
        </Section>
      </div>
      <Section title={t('admin.settings')}>
        <ul className="grid gap-2">
          <li className="flex flex-wrap items-center gap-3">
            {t('admin.timeout')}
            <Button variant="secondary" onClick={() => window.dispatchEvent(new Event(PREVIEW_EVENT))}>
              {t('session.preview')}
            </Button>
          </li>
          <li>{t('admin.single')}</li>
          <li>{t('admin.backup')}</li>
          <li>{t('admin.security')}</li>
        </ul>
      </Section>
    </div>
  )
}

export function MastersPage() {
  const { t } = useTranslation()
  const { user, locale } = useStore()
  const [filter, setFilter] = useState('')
  const query = filter.trim().toLowerCase()
  const match = (text: string) => text.toLowerCase().includes(query)
  const districtRows = useMemo(
    () => districts.filter((item) => match(`${item.name} ${item.nameHi} ${item.division}`)),
    [query],
  )
  const blockRows = useMemo(() => blocks.filter((item) => match(`${item.name} ${item.nameHi}`)), [query])
  const stationRows = useMemo(() => stations.filter((item) => match(`${item.name} ${item.nameHi}`)), [query])
  const districtPage = usePaged(districtRows, 8)
  const blockPage = usePaged(blockRows, 8)
  const stationPage = usePaged(stationRows, 8)
  if (!user || user.role !== 'admin') return <Notice tone="warn">{t('common.notAllowed')}</Notice>
  return (
    <div className="grid gap-5">
      <PageHeading title={t('admin.mastersTitle')} lede={t('admin.mastersLede')} />
      <input
        className="min-h-12 max-w-md rounded-xl border border-slate-300 px-3"
        value={filter}
        placeholder={t('admin.filter')}
        aria-label={t('admin.filter')}
        onChange={(event) => setFilter(event.target.value)}
      />
      <Section title={t('admin.districts')}>
        <ul className="grid gap-2 md:grid-cols-2">
          {districtPage.slice.map((item) => (
            <li key={item.id}>
              {pickText(locale, item.name, item.nameHi)} — {pickText(locale, item.division, item.divisionHi)}
            </li>
          ))}
        </ul>
        <div className="mt-3">
          <Pager
            page={districtPage.page}
            pages={districtPage.pages}
            from={districtPage.from}
            to={districtPage.to}
            total={districtPage.total}
            onPage={districtPage.setPage}
          />
        </div>
      </Section>
      <Section title={t('admin.blocks')}>
        <ul className="grid gap-2 md:grid-cols-2">
          {blockPage.slice.map((item) => (
            <li key={item.id}>{pickText(locale, item.name, item.nameHi)}</li>
          ))}
        </ul>
        <div className="mt-3">
          <Pager page={blockPage.page} pages={blockPage.pages} from={blockPage.from} to={blockPage.to} total={blockPage.total} onPage={blockPage.setPage} />
        </div>
      </Section>
      <Section title={t('admin.stations')}>
        <ul className="grid gap-2 md:grid-cols-2">
          {stationPage.slice.map((item) => (
            <li key={item.id}>{pickText(locale, item.name, item.nameHi)}</li>
          ))}
        </ul>
        <div className="mt-3">
          <Pager
            page={stationPage.page}
            pages={stationPage.pages}
            from={stationPage.from}
            to={stationPage.to}
            total={stationPage.total}
            onPage={stationPage.setPage}
          />
        </div>
      </Section>
      <Section title={t('admin.acts')}>
        {acts.map((item) => (
          <p key={item.id}>{pickText(locale, item.name, item.nameHi)}</p>
        ))}
      </Section>
      <Section title={t('admin.schemes')}>
        {schemes.map((item) => (
          <p key={item.id}>
            {pickText(locale, item.name, item.nameHi)} — {t(`dept.${item.department}`)}
          </p>
        ))}
      </Section>
    </div>
  )
}

export function AccessPage() {
  const { t } = useTranslation()
  const { user } = useStore()
  if (!user || user.role !== 'admin') return <Notice tone="warn">{t('common.notAllowed')}</Notice>
  const roleIds = Object.keys(matrix) as RoleId[]
  return (
    <div className="grid gap-4">
      <PageHeading title={t('admin.accessTitle')} lede={t('admin.accessLede')} />
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="w-full min-w-[64rem] text-left">
          <thead className="bg-slate-50">
            <tr>
              <th className="px-3 py-3">{t('audit.role')}</th>
              {perms.map((perm) => (
                <th key={perm} className="px-3 py-3">
                  {t(`admin.perm.${perm}`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {roleIds.map((role) => (
              <tr key={role} className="border-t border-slate-100">
                <th className="px-3 py-3 font-semibold">{t(`roles.${role}`)}</th>
                {perms.map((perm) => (
                  <td key={perm} className="px-3 py-3">
                    {matrix[role].includes(perm) ? t('common.yes') : t('common.none')}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

const profileActions: AuditAction[] = ['login', 'view', 'create', 'edit', 'lock', 'verify', 'cwc', 'card', 'rehab', 'export']

export function ProfilePage() {
  const { t } = useTranslation()
  const { user, locale, cases, audit } = useStore()
  const [scope, setScope] = useState<'all' | 'mine'>('all')
  const [action, setAction] = useState('')
  const rows = useMemo(() => {
    if (!user) return []
    return audit.filter((item) => {
      if (scope === 'mine' && item.userId !== user.id) return false
      return !action || item.action === action
    })
  }, [action, audit, scope, user])
  const paged = usePaged(rows, 5)
  if (!user) return null
  const district = districts.find((item) => item.id === user.districtId)
  const waiting = workQueue(user, cases).length
  const alertCount = deriveAlerts(cases).length
  return (
    <div className="grid gap-3">
      <ScreenBar title={pickText(locale, user.name, user.nameHi)} note={`${t(`roles.${user.role}`)} · ${t('profile.historyLine')}`}>
        <SelectInput className="max-w-40" value={scope} onChange={(event) => { setScope(event.target.value as 'all' | 'mine'); paged.setPage(1) }}>
          <option value="all">{t('profile.everyone')}</option>
          <option value="mine">{t('profile.mine')}</option>
        </SelectInput>
        <SelectInput className="max-w-48" value={action} onChange={(event) => { setAction(event.target.value); paged.setPage(1) }}>
          <option value="">{t('audit.any')}</option>
          {profileActions.map((item) => (
            <option key={item} value={item}>
              {t(`audit.actionLabel.${item}`)}
            </option>
          ))}
        </SelectInput>
      </ScreenBar>
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        <Stat label={t('profile.waiting')} value={String(waiting)} valueClass="text-amber-700" />
        <Stat label={t('profile.alertCount')} value={String(alertCount)} valueClass="text-red-700" />
        <Stat label={t('profile.caseCount')} value={String(cases.length)} valueClass="text-brand-800" />
        <Stat label={t('profile.activity')} value={String(rows.length)} />
      </div>
      <DetailGrid
        rows={[
          [t('profile.posting'), pickText(locale, user.posting, user.postingHi)],
          [t('profile.phone'), user.phone],
          ...(district ? ([[t('case.district'), pickText(locale, district.name, district.nameHi)]] as [string, string][]) : []),
          [t('profile.password'), t('profile.passwordHelp')],
          [t('profile.otp'), t('profile.otpHelp')],
          [t('profile.dsc'), t('profile.dscHelp')],
        ]}
      />
      <h2 className="text-base font-bold">{t('profile.activity')}</h2>
      {rows.length === 0 ? <Notice>{t('audit.empty')}</Notice> : null}
      {rows.length > 0 ? (
        <div className="overflow-x-auto rounded-3xl border border-slate-200/80 bg-white shadow-sm">
          <table className="w-full min-w-[40rem] text-left">
            <thead className="bg-ink text-white">
              <tr>
                <th className="px-3 py-3 font-semibold">{t('audit.when')}</th>
                <th className="px-3 py-3 font-semibold">{t('audit.who')}</th>
                <th className="px-3 py-3 font-semibold">{t('audit.role')}</th>
                <th className="px-3 py-3 font-semibold">{t('audit.what')}</th>
              </tr>
            </thead>
            <tbody>
              {paged.slice.map((item) => (
                <tr key={item.id} className="border-t border-slate-100 hover:bg-brand-50/60">
                  <td className="px-3 py-3">{formatDateTime(item.at, locale)}</td>
                  <td className="px-3 py-3">{item.userName}</td>
                  <td className="px-3 py-3">{t(`roles.${item.role}`)}</td>
                  <td className="px-3 py-3">{t(item.summaryKey, item.summaryParams)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      <Pager page={paged.page} pages={paged.pages} from={paged.from} to={paged.to} total={paged.total} onPage={paged.setPage} />
    </div>
  )
}
