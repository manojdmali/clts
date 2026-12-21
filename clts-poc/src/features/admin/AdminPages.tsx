import { DataTable } from '../../components/DataTable.tsx'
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
import { Check, LayoutGrid, MapPinned, Minus, ShieldCheck, Workflow } from 'lucide-react'
import { SCREENS, canOpen, dataScope } from '../../app/access.ts'
import { auditText } from '../audit/AuditPage.tsx'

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
  const { user, loginAs } = useStore()
  if (!user) return null
  const roleIds = Object.keys(matrix) as RoleId[]
  const yes = <Check aria-label={t('common.yes')} className="mx-auto h-4 w-4 text-brand-700" />
  const no = <Minus aria-label={t('common.none')} className="mx-auto h-4 w-4 text-slate-300" />
  const tryRole = (role: RoleId) => users.find((item) => item.role === role)
  const rules = [
    { icon: LayoutGrid, title: t('access.ruleScreensTitle'), body: t('access.ruleScreensBody') },
    { icon: MapPinned, title: t('access.ruleDataTitle'), body: t('access.ruleDataBody') },
    { icon: Workflow, title: t('access.ruleActionsTitle'), body: t('access.ruleActionsBody') },
    { icon: ShieldCheck, title: t('access.ruleAdminTitle'), body: t('access.ruleAdminBody') },
  ]
  return (
    <div className="grid gap-4">
      <PageHeading title={t('admin.accessTitle')} lede={t('access.lede')} />
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {rules.map((rule, index) => (
          <li key={rule.title} className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
            <span className="flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-700"><rule.icon className="h-4 w-4" aria-hidden /></span>
              <span className="text-xs font-bold uppercase tracking-wider text-amber-700">{t('access.rule', { n: index + 1 })}</span>
            </span>
            <h2 className="mt-2 font-bold text-ink">{rule.title}</h2>
            <p className="mt-1 text-sm text-slate-600">{rule.body}</p>
          </li>
        ))}
      </ul>

      <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
        <h2 className="border-b border-slate-100 bg-slate-50/70 px-4 py-2.5 text-sm font-bold">{t('access.screensTitle')}</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[68rem] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wide text-slate-600">
                <th className="sticky left-0 z-[1] bg-slate-50 px-3 py-2">{t('audit.role')}</th>
                <th className="px-2 py-2">{t('access.scope')}</th>
                {SCREENS.map((screen) => (
                  <th key={screen} className="px-2 py-2 text-center">{t(`nav.${screen}`)}</th>
                ))}
                <th className="px-2 py-2 text-center">{t('access.tryIt')}</th>
              </tr>
            </thead>
            <tbody>
              {roleIds.map((role) => {
                const sample = tryRole(role)
                const current = user.role === role
                return (
                  <tr key={role} className={`border-b border-slate-100 last:border-0 ${current ? 'bg-amber-50/60' : 'hover:bg-slate-50'}`}>
                    <th className={`sticky left-0 z-[1] px-3 py-2 font-semibold ${current ? 'bg-amber-50' : 'bg-white'}`}>
                      {t(`roles.${role}`)}
                      {current ? <span className="ml-1.5 rounded-full bg-amber-400 px-1.5 text-[10px] font-bold text-ink">{t('access.you')}</span> : null}
                    </th>
                    <td className="px-2 py-2">
                      <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ${dataScope(role) === 'state' ? 'bg-sky-50 text-sky-800' : 'bg-slate-100 text-slate-700'}`}>
                        {t(`access.scope_${dataScope(role)}`)}
                      </span>
                    </td>
                    {SCREENS.map((screen) => (
                      <td key={screen} className="px-2 py-2 text-center">{canOpen(role, screen) ? yes : no}</td>
                    ))}
                    <td className="px-2 py-2 text-center">
                      {sample && !current ? (
                        <button type="button" onClick={() => loginAs(sample.id)} className="whitespace-nowrap rounded-lg border border-slate-300 px-2 py-1 text-xs font-semibold hover:bg-slate-50">
                          {t('access.tryIt')}
                        </button>
                      ) : null}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
        <h2 className="border-b border-slate-100 bg-slate-50/70 px-4 py-2.5 text-sm font-bold">{t('access.actionsTitle')}</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[60rem] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wide text-slate-600">
                <th className="sticky left-0 z-[1] bg-slate-50 px-3 py-2">{t('audit.role')}</th>
                {perms.map((perm) => (
                  <th key={perm} className="px-2 py-2 text-center">{t(`admin.perm.${perm}`)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {roleIds.map((role) => (
                <tr key={role} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                  <th className="sticky left-0 z-[1] bg-white px-3 py-2 font-semibold">{t(`roles.${role}`)}</th>
                  {perms.map((perm) => (
                    <td key={perm} className="px-2 py-2 text-center">{matrix[role].includes(perm) ? yes : no}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}

const profileActions: AuditAction[] = ['login', 'navigate', 'view', 'create', 'edit', 'lock', 'verify', 'cwc', 'card', 'rehab', 'export']

export function ProfilePage() {
  const { t } = useTranslation()
  const { user, locale, cases, audit } = useStore()
  const [scope, setScope] = useState<'all' | 'mine'>('all')
  const [action, setAction] = useState('')
  const rows = useMemo(() => {
    if (!user) return []
    return audit.filter((item) => {
      if ((scope === 'mine' || !canOpen(user.role, 'audit')) && item.userId !== user.id) return false
      return !action || item.action === action
    })
  }, [action, audit, scope, user])
  if (!user) return null
  const district = districts.find((item) => item.id === user.districtId)
  const waiting = workQueue(user, cases).length
  const alertCount = deriveAlerts(cases).length
  return (
    <div className="grid gap-3">
      <ScreenBar title={pickText(locale, user.name, user.nameHi)} note={`${t(`roles.${user.role}`)} · ${t('profile.historyLine')}`}>
        {canOpen(user.role, 'audit') ? (
          <SelectInput className="max-w-40" value={scope} onChange={(event) => setScope(event.target.value as 'all' | 'mine')}>
            <option value="all">{t('profile.everyone')}</option>
            <option value="mine">{t('profile.mine')}</option>
          </SelectInput>
        ) : null}
        <SelectInput className="max-w-48" value={action} onChange={(event) => setAction(event.target.value)}>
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
      <DataTable
        rows={rows}
        rowKey={(item) => item.id}
        initialSort={{ key: 'when', dir: 'desc' }}
        empty={t('audit.empty')}
        minWidth="40rem"
        filters={[
          { key: 'role', label: t('audit.role'), options: [...new Set(rows.map((item) => item.role))].map((role) => ({ value: role, label: t(`roles.${role}`) })), test: (item, value) => item.role === value },
        ]}
        columns={[
          { key: 'when', header: t('audit.when'), sort: (item) => item.at, cell: (item) => <span className="whitespace-nowrap">{formatDateTime(item.at, locale)}</span> },
          { key: 'who', header: t('audit.who'), sort: (item) => item.userName, cell: (item) => item.userName },
          { key: 'role', header: t('audit.role'), sort: (item) => t(`roles.${item.role}`), cell: (item) => t(`roles.${item.role}`), hideBelow: 'md' },
          { key: 'what', header: t('audit.what'), search: (item) => auditText(t, item), cell: (item) => auditText(t, item) },
        ]}
      />
    </div>
  )
}
