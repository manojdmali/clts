// Users: every account, who may sign in, and what each role may do. Accounts are switched off, never deleted,
// because their names stay on the records they worked on.

import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { KeyRound, Pencil, Plus, UserCheck, UserX } from 'lucide-react'
import { DataTable } from '../../components/DataTable.tsx'
import { Modal } from '../../components/Modal.tsx'
import { Button, Field, Notice, ScreenBar, SelectInput, TextInput } from '../../components/ui.tsx'
import { BusyForm, useBusySubmit } from '../../components/BusyForm.tsx'
import { dataScope } from '../../app/access.ts'
import { districts, institutions, officerPlace } from '../../data/masters.ts'
import { formatDateTime, pickText } from '../../lib/format.ts'
import { useStore, type UserProblem } from '../../store/Store.tsx'
import type { Locale, RoleId, User } from '../../store/types.ts'
import { workQueue } from '../../store/workflow.ts'
import { AccessTables } from './AdminPages.tsx'
import { ROLES } from './roles.ts'
import { PhoneViewLink } from '../field/PhoneView.tsx'

/** Ten characters without look-alikes (0/O, 1/l), for an account the officer has not signed in to yet. */
function newPassword() {
  const letters = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789'
  return [...crypto.getRandomValues(new Uint32Array(10))].map((value) => letters[value % letters.length]).join('')
}

const blank = (): User => ({ id: '', username: '', password: '', name: '', nameHi: '', role: 'leo', districtId: '', posting: '', postingHi: '', phone: '', active: true })

export function UsersPage() {
  const { t } = useTranslation()
  const { user } = useStore()
  const [params] = useSearchParams()
  const tab = params.get('tab') === 'access' ? 'access' : 'list'
  if (!user) return null
  return (
    <div className="grid gap-3">
      <ScreenBar title={t('nav.users')} note={t(tab === 'access' ? 'access.lede' : 'users.lede')} />
      <nav className="flex gap-1 border-b border-slate-200" aria-label={t('nav.users')}>
        {(['list', 'access'] as const).map((key) => (
          <Link
            key={key}
            to={key === 'access' ? '/app/users?tab=access' : '/app/users'}
            aria-current={tab === key ? 'page' : undefined}
            className={`-mb-px inline-flex min-h-11 items-center border-b-2 px-4 text-sm font-bold ${tab === key ? 'border-brand-700 text-brand-800' : 'border-transparent text-slate-600 hover:text-ink'}`}
          >
            {t(`users.tab_${key}`)}
          </Link>
        ))}
      </nav>
      {tab === 'access' ? <AccessTables /> : <UserList />}
    </div>
  )
}

function UserList() {
  const { t } = useTranslation()
  const [params] = useSearchParams()
  const { user: me, users, cases, audit, locale, saveUser, setUserActive, resetPassword, notify } = useStore()
  const { busy, run } = useBusySubmit()
  const [editing, setEditing] = useState<User | null>(null)
  const [problem, setProblem] = useState<string>('')
  const [switching, setSwitching] = useState<User | null>(null)
  const [resetting, setResetting] = useState<User | null>(null)
  /** Shown once, so the administrator can hand it over. */
  const [handover, setHandover] = useState<{ name: string; username: string; password: string } | null>(null)

  const lastSignIn = useMemo(() => {
    const found = new Map<string, string>()
    for (const entry of audit) if (entry.action === 'login' && !found.has(entry.userId)) found.set(entry.userId, entry.at)
    return found
  }, [audit])
  if (!me) return null

  const state = (item: User) => (!item.active ? 'off' : item.tempPassword ? 'temp' : 'active')
  const label = (item: User) => pickText(locale, item.name, item.nameHi)
  const change = (patch: Partial<User>) => setEditing((current) => (current ? { ...current, ...patch } : current))
  const local = editing ? dataScope(editing.role) === 'district' : false

  /** The usual posting line, unless the administrator writes another. */
  const usualPosting = (item: User, lng: Locale) => {
    const role = t(`roles.${item.role}`, { lng })
    const place = officerPlace({ ...item, districtId: item.districtId || null }, lng)
    return item.role === 'cwc' || item.role === 'cci' ? place || role : place ? `${role}, ${place}` : role
  }

  function save() {
    if (!editing) return
    const account: User = { ...editing, name: editing.name.trim(), nameHi: editing.nameHi.trim(), phone: editing.phone.trim() }
    if (!account.name || !account.nameHi) {
      setProblem('users.needName')
      notify('users.needName', 'danger')
      return
    }
    if (!/^[6-9]\d{9}$/.test(account.phone)) {
      setProblem('users.needPhone')
      notify('users.needPhone', 'danger')
      return
    }
    account.posting = account.posting.trim() || usualPosting(account, 'en')
    account.postingHi = account.postingHi.trim() || usualPosting(account, 'hi')
    // Once the administrator puts another person's name on it, it is no longer an invented officer.
    if (account.name !== users.find((item) => item.id === account.id)?.name) delete account.sample
    const isNew = !account.id
    if (isNew) Object.assign(account, { id: `user-${crypto.randomUUID()}`, password: newPassword(), tempPassword: true })
    void run(() => {
      const refused: UserProblem | null = saveUser(account)
      if (refused) {
        setProblem(`users.problem.${refused}`)
        notify(`users.problem.${refused}`, 'danger')
        return
      }
      if (isNew) setHandover({ name: account.name, username: account.username.trim().toLowerCase(), password: account.password })
      setEditing(null)
    })
  }

  function confirmSwitch() {
    if (!switching) return
    void run(() => {
      const refused = setUserActive(switching.id, !switching.active)
      if (refused) {
        setProblem(`users.problem.${refused}`)
        notify(`users.problem.${refused}`, 'danger')
        return
      }
      setSwitching(null)
    })
  }

  /** Work that would have nobody to do it once this account is off. */
  const alone = switching?.active
    ? !users.some((item) => item.id !== switching.id && item.active && item.role === switching.role && item.districtId === switching.districtId && item.institutionId === switching.institutionId)
    : false
  const waiting = switching && alone && dataScope(switching.role) === 'district' ? workQueue(switching, cases).length : 0
  const open = (item: User) => {
    setProblem('')
    setEditing({ ...item, districtId: item.districtId ?? '' })
  }
  const small = 'inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40'

  return (
    <>
      {handover ? (
        <Notice tone="ok">
          <span className="grid gap-1">
            <span className="font-semibold">{t('users.handover', { name: handover.name })}</span>
            <span>
              {t('login.username')}: <b className="font-mono">{handover.username}</b> · {t('users.tempPassword')}: <b className="font-mono">{handover.password}</b>
            </span>
            <button type="button" className="justify-self-start text-sm font-semibold underline" onClick={() => setHandover(null)}>
              {t('users.handoverDone')}
            </button>
          </span>
        </Notice>
      ) : null}
      <DataTable<User>
        key={params.toString()}
        title={t('users.tab_list')}
        initialFilters={{ role: params.get('role') ?? '', state: params.get('state') ?? '' }}
        rows={users}
        rowKey={(item) => item.id}
        initialSort={{ key: 'name', dir: 'asc' }}
        searchPlaceholder={t('users.search')}
        rowClassName={(item) => (item.active ? '' : 'opacity-70')}
        toolbar={
          <button
            type="button"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand-700 px-3 text-sm font-semibold text-white hover:bg-brand-800"
            onClick={() => {
              setProblem('')
              setEditing(blank())
            }}
          >
            <Plus size={16} aria-hidden /> {t('users.add')}
          </button>
        }
        filters={[
          { key: 'role', label: t('audit.role'), options: ROLES.map((role) => ({ value: role, label: t(`roles.${role}`) })), test: (item, value) => item.role === value },
          { key: 'district', label: t('case.district'), options: districts.map((item) => ({ value: item.id, label: pickText(locale, item.name, item.nameHi) })), test: (item, value) => item.districtId === value },
          { key: 'state', label: t('users.state'), options: ['active', 'temp', 'off'].map((value) => ({ value, label: t(`users.state_${value}`) })), test: (item, value) => state(item) === value },
        ]}
        minWidth="56rem"
        columns={[
          {
            key: 'name',
            header: t('masters.name'),
            sort: label,
            search: (item) => `${item.name} ${item.nameHi} ${item.username} ${item.phone}`,
            cell: (item) => (
              <span className="flex items-center gap-2.5">
                <PhoneViewLink officer={item} keepPlace />
                <span className="min-w-0">
                  <span className="block font-semibold text-ink">
                    {label(item)}
                    {item.sample ? <span className="ml-1.5 rounded bg-slate-200 px-1.5 py-0.5 text-[11px] font-semibold text-slate-700">{t('users.sample')}</span> : null}
                  </span>
                  <span className="block font-mono text-xs text-slate-600">{item.username}</span>
                </span>
              </span>
            ),
          },
          { key: 'role', header: t('audit.role'), sort: (item) => t(`roles.${item.role}`), cell: (item) => t(`roles.${item.role}`) },
          { key: 'place', header: t('users.place'), sort: (item) => officerPlace(item, locale), cell: (item) => officerPlace(item, locale) || t('access.scope_state') },
          { key: 'phone', header: t('profile.phone'), cell: (item) => <span className="tabular-nums">{item.phone}</span>, hideBelow: 'lg' },
          { key: 'last', header: t('users.lastSignIn'), sort: (item) => lastSignIn.get(item.id) ?? '', cell: (item) => (lastSignIn.has(item.id) ? formatDateTime(lastSignIn.get(item.id)!, locale) : t('users.never')), hideBelow: 'md' },
          {
            key: 'state',
            header: t('users.state'),
            sort: state,
            cell: (item) => (
              <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ${{ active: 'bg-brand-50 text-brand-800', temp: 'bg-amber-50 text-amber-900', off: 'bg-slate-200 text-slate-700' }[state(item)]}`}>
                {t(`users.state_${state(item)}`)}
              </span>
            ),
          },
          {
            key: 'actions',
            header: t('masters.actions'),
            className: 'text-right',
            cell: (item) => (
              <span className="flex justify-end gap-1">
                <button type="button" className={small} aria-label={`${t('masters.edit')}: ${label(item)}`} onClick={() => open(item)}>
                  <Pencil size={14} aria-hidden /> {t('masters.edit')}
                </button>
                <button type="button" className={small} disabled={item.id === me.id} aria-label={`${t('users.reset')}: ${label(item)}`} title={t('users.reset')} onClick={() => setResetting(item)}>
                  <KeyRound size={14} aria-hidden />
                </button>
                <button
                  type="button"
                  className={small}
                  disabled={item.id === me.id}
                  aria-label={`${t(item.active ? 'users.turnOff' : 'users.turnOn')}: ${label(item)}`}
                  onClick={() => {
                    setProblem('')
                    setSwitching(item)
                  }}
                >
                  {item.active ? <UserX size={14} aria-hidden /> : <UserCheck size={14} aria-hidden />} {t(item.active ? 'users.turnOff' : 'users.turnOn')}
                </button>
              </span>
            ),
          },
        ]}
      />

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing?.id ? t('masters.editTitle', { name: editing.name }) : t('users.add')}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditing(null)}>{t('common.cancel')}</Button>
            <Button disabled={busy} onClick={save}>{t('common.save')}</Button>
          </>
        }
      >
        {editing ? (
          <BusyForm busy={busy}>
          <form
            className="grid gap-3 sm:grid-cols-2"
            onSubmit={(event) => {
              event.preventDefault()
              save()
            }}
          >
            {problem ? <div className="sm:col-span-2" role="alert"><Notice tone="danger">{t(problem)}</Notice></div> : null}
            <Field label={`${t('masters.nameEn')} *`}><TextInput value={editing.name} onChange={(event) => change({ name: event.target.value })} /></Field>
            <Field label={`${t('masters.nameHi')} *`}><TextInput value={editing.nameHi} onChange={(event) => change({ nameHi: event.target.value })} /></Field>
            <Field label={`${t('audit.role')} *`} hint={editing.id === me.id ? t('users.ownRole') : undefined}>
              <SelectInput value={editing.role} disabled={editing.id === me.id} onChange={(event) => change({ role: event.target.value as RoleId, institutionId: undefined })}>
                {ROLES.map((role) => <option key={role} value={role}>{t(`roles.${role}`)}</option>)}
              </SelectInput>
            </Field>
            {local ? (
              <Field label={`${t('case.district')} *`}>
                <SelectInput value={editing.districtId ?? ''} onChange={(event) => change({ districtId: event.target.value, institutionId: undefined })}>
                  <option value="">{t('common.select')}</option>
                  {districts.map((item) => <option key={item.id} value={item.id}>{pickText(locale, item.name, item.nameHi)}</option>)}
                </SelectInput>
              </Field>
            ) : <p className="self-end pb-2 text-sm text-slate-600">{t('users.stateRole')}</p>}
            {editing.role === 'cci' ? (
              <div className="sm:col-span-2">
                <Field label={`${t('cwc.institution')} *`} hint={t('users.institutionHint')}>
                  <SelectInput value={editing.institutionId ?? ''} disabled={!editing.districtId} onChange={(event) => change({ institutionId: event.target.value })}>
                    <option value="">{t('common.select')}</option>
                    {institutions.filter((item) => item.districtId === editing.districtId).map((item) => <option key={item.id} value={item.id}>{pickText(locale, item.name, item.nameHi)}</option>)}
                  </SelectInput>
                </Field>
              </div>
            ) : null}
            <Field label={`${t('login.username')} *`} hint={t('users.usernameHint')}><TextInput value={editing.username} autoCapitalize="none" autoComplete="off" onChange={(event) => change({ username: event.target.value })} /></Field>
            <Field label={`${t('profile.phone')} *`} hint={t('users.phoneHint')}><TextInput inputMode="numeric" maxLength={10} value={editing.phone} onChange={(event) => change({ phone: event.target.value.replace(/\D/g, '') })} /></Field>
            <Field label={t('users.postingEn')} hint={t('users.postingHint')}><TextInput value={editing.posting} placeholder={usualPosting(editing, 'en')} onChange={(event) => change({ posting: event.target.value })} /></Field>
            <Field label={t('users.postingHi')}><TextInput value={editing.postingHi} placeholder={usualPosting(editing, 'hi')} onChange={(event) => change({ postingHi: event.target.value })} /></Field>
            {editing.id ? null : <p className="text-sm text-slate-600 sm:col-span-2">{t('users.newPasswordNote')}</p>}
            <button type="submit" className="sr-only">{t('common.save')}</button>
          </form>
          </BusyForm>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(switching)}
        onClose={() => setSwitching(null)}
        size="sm"
        title={switching ? t(switching.active ? 'users.offTitle' : 'users.onTitle', { name: label(switching) }) : ''}
        footer={
          <>
            <Button variant="secondary" onClick={() => setSwitching(null)}>{t('common.cancel')}</Button>
            <Button variant={switching?.active ? 'danger' : 'primary'} disabled={busy} onClick={confirmSwitch}>{t(switching?.active ? 'users.turnOff' : 'users.turnOn')}</Button>
          </>
        }
      >
        <div className="grid gap-3 text-sm">
          {problem ? <Notice tone="danger">{t(problem)}</Notice> : null}
          <p>{t(switching?.active ? 'users.offBody' : 'users.onBody')}</p>
          {waiting > 0 ? <Notice tone="warn">{t('users.nobodyElse', { count: waiting })}</Notice> : null}
        </div>
      </Modal>

      <Modal
        open={Boolean(resetting)}
        onClose={() => setResetting(null)}
        size="sm"
        title={resetting ? t('users.resetTitle', { name: label(resetting) }) : ''}
        footer={
          <>
            <Button variant="secondary" onClick={() => setResetting(null)}>{t('common.cancel')}</Button>
            <Button
              onClick={() => {
                if (!resetting) return
                const password = newPassword()
                void run(() => {
                  if (resetPassword(resetting.id, password)) setHandover({ name: resetting.name, username: resetting.username, password })
                  setResetting(null)
                })
              }}
            >
              {t('users.reset')}
            </Button>
          </>
        }
      >
        <p className="text-sm">{t('users.resetBody')}</p>
      </Modal>
    </>
  )
}
