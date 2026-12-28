import { DataTable } from '../../components/DataTable.tsx'
import { useMemo, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { committeeLabel, districts, institutionLabel } from '../../data/masters.ts'
import { DEMO_MODE } from '../../lib/demo.ts'
import { alertsFor } from '../../store/alerts.ts'
import { useStore } from '../../store/Store.tsx'
import type { AuditAction, RoleId } from '../../store/types.ts'
import { canViewCase, workQueue } from '../../store/workflow.ts'
import { formatDateTime, pickText } from '../../lib/format.ts'
import { Button, DetailGrid, Field, Notice, ScreenBar, Section, SelectInput, Stat, TextInput } from '../../components/ui.tsx'
import { BusyForm, useBusySubmit } from '../../components/BusyForm.tsx'
import { Check, LayoutGrid, MapPinned, Minus, ShieldCheck, Workflow } from 'lucide-react'
import { SCREENS, canOpen, dataScope } from '../../app/access.ts'
import { auditText } from '../audit/AuditPage.tsx'

const perms = ['register', 'forward', 'verify', 'cwc', 'rehab', 'card', 'care', 'followup', 'district', 'state', 'recommend', 'audit', 'masters'] as const

const matrix: Record<RoleId, (typeof perms)[number][]> = {
  leo: ['register', 'forward'],
  ls: ['verify', 'rehab'],
  cwc: ['cwc', 'card', 'followup'],
  cci: ['care', 'followup'],
  dcpu: ['followup', 'district'],
  nodal_education: ['rehab'],
  nodal_health: ['rehab'],
  nodal_social: ['rehab'],
  dm: ['district', 'followup'],
  lc: ['state', 'recommend', 'audit'],
  scps: ['state'],
  cid: ['state'],
  admin: ['state', 'audit', 'masters'],
}

/** What each role may open and do. Read-only: it shows the rules the system applies. */
export function AccessTables() {
  const { t } = useTranslation()
  const { user, users, loginAs } = useStore()
  if (!user) return null
  const roleIds = Object.keys(matrix) as RoleId[]
  const yes = <Check aria-label={t('common.yes')} className="mx-auto h-4 w-4 text-brand-700" />
  const no = <Minus aria-label={t('common.none')} className="mx-auto h-4 w-4 text-slate-300" />
  const tryRole = (role: RoleId) => users.find((item) => item.role === role && item.active)
  const rules = [
    { icon: LayoutGrid, title: t('access.ruleScreensTitle'), body: t('access.ruleScreensBody') },
    { icon: MapPinned, title: t('access.ruleDataTitle'), body: t('access.ruleDataBody') },
    { icon: Workflow, title: t('access.ruleActionsTitle'), body: t('access.ruleActionsBody') },
    { icon: ShieldCheck, title: t('access.ruleAdminTitle'), body: t('access.ruleAdminBody') },
  ]
  return (
    <div className="grid gap-4">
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
                {DEMO_MODE ? <th className="px-2 py-2 text-center">{t('access.tryIt')}</th> : null}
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
                    {DEMO_MODE ? (
                      <td className="px-2 py-2 text-center">
                        {sample && !current ? (
                          <button type="button" onClick={() => loginAs(sample.id)} className="whitespace-nowrap rounded-lg border border-slate-300 px-2 py-1 text-xs font-semibold hover:bg-slate-50">
                            {t('access.tryIt')}
                          </button>
                        ) : null}
                      </td>
                    ) : null}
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

/** An officer keeps their own phone number and password. Name, role and posting are the administrator's to change. */
function OwnDetails() {
  const { t } = useTranslation()
  const { user, savePhone, changePassword, notify } = useStore()
  const [phone, setPhone] = useState(user?.phone ?? '')
  const [form, setForm] = useState({ present: '', next: '', again: '' })
  const [problem, setProblem] = useState('')
  const phoneBusy = useBusySubmit()
  const passwordBusy = useBusySubmit()
  if (!user) return null
  const validPhone = /^[6-9]\d{9}$/.test(phone)
  function submit(event: FormEvent) {
    event.preventDefault()
    const stop = (key: string) => {
      setProblem(key)
      notify(key, 'danger')
    }
    if (form.next.length < 8) return stop('profile.tooShort')
    if (form.next !== form.again) return stop('profile.notSame')
    if (form.next === form.present) return stop('profile.sameAsOld')
    void passwordBusy.run(() => {
      if (!changePassword(form.present, form.next)) {
        stop('profile.wrongPassword')
        return
      }
      setProblem('')
      setForm({ present: '', next: '', again: '' })
    })
  }
  const secret = (key: keyof typeof form, label: string, autoComplete: string, hint?: string) => (
    <Field label={label} hint={hint}>
      <TextInput type="password" autoComplete={autoComplete} value={form[key]} onChange={(event) => setForm({ ...form, [key]: event.target.value })} />
    </Field>
  )
  return (
    <div className="grid items-start gap-3 lg:grid-cols-2">
      <Section title={t('profile.phone')}>
        <BusyForm busy={phoneBusy.busy}>
        <form
          className="grid gap-3"
          onSubmit={(event) => {
            event.preventDefault()
            if (validPhone) void phoneBusy.run(() => { savePhone(phone) })
          }}
        >
          <Field label={t('profile.phone')} hint={t('users.phoneHint')} error={phone && !validPhone ? t('users.needPhone') : undefined}>
            <TextInput inputMode="numeric" maxLength={10} value={phone} onChange={(event) => setPhone(event.target.value.replace(/\D/g, ''))} />
          </Field>
          <Button type="submit" className="justify-self-start" disabled={phoneBusy.busy || !validPhone || phone === user.phone}>{t('profile.savePhone')}</Button>
        </form>
        </BusyForm>
      </Section>
      <Section title={t('profile.changePassword')}>
        <BusyForm busy={passwordBusy.busy}>
        <form className="grid gap-3" onSubmit={submit}>
          {user.tempPassword ? <Notice tone="warn">{t('profile.isTemp')}</Notice> : null}
          {problem ? <div role="alert"><Notice tone="danger">{t(problem)}</Notice></div> : null}
          {secret('present', t('profile.presentPassword'), 'current-password')}
          {secret('next', t('profile.newPassword'), 'new-password', t('profile.passwordRule'))}
          {secret('again', t('profile.againPassword'), 'new-password')}
          <Button type="submit" className="justify-self-start" disabled={passwordBusy.busy || !form.present || !form.next || !form.again}>{t('profile.changePassword')}</Button>
        </form>
        </BusyForm>
      </Section>
    </div>
  )
}

const profileActions: AuditAction[] = ['login', 'navigate', 'view', 'create', 'edit', 'lock', 'verify', 'cwc', 'transfer', 'card', 'rehab', 'export']

export function ProfilePage() {
  const { t } = useTranslation()
  const { user, locale, cases, audit, settings } = useStore()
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
  const myCases = cases.filter((item) => canViewCase(user, item))
  const alertCount = alertsFor(user, cases, settings).length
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
        {/* Roles that only watch have no work of their own waiting. */}
        {['admin', 'dm', 'lc', 'scps'].includes(user.role) ? null : <Stat label={t('profile.waiting')} value={String(waiting)} valueClass="text-amber-700" />}
        <Stat label={t('profile.alertCount')} value={String(alertCount)} valueClass="text-red-700" />
        <Stat label={t('profile.caseCount')} value={String(myCases.length)} valueClass="text-brand-800" />
        <Stat label={t('profile.activity')} value={String(rows.length)} />
      </div>
      <DetailGrid
        rows={[
          [t('profile.posting'), pickText(locale, user.posting, user.postingHi)],
          ...(district ? ([[t('case.district'), pickText(locale, district.name, district.nameHi)]] as [string, string][]) : []),
          ...(user.role === 'cwc' && user.districtId ? ([[t('step.committee'), committeeLabel(user.districtId, locale)]] as [string, string][]) : []),
          ...(user.institutionId ? ([[t('cwc.institution'), institutionLabel(user.institutionId, locale)]] as [string, string][]) : []),
          [t('login.username'), user.username],
          [t('profile.otp'), t('profile.otpHelp')],
          [t('profile.dsc'), t('profile.dscHelp')],
        ]}
      />
      <OwnDetails key={user.id} />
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
