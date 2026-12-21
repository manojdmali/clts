import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ChevronDown, ShieldCheck } from 'lucide-react'
import { users } from '../../data/masters.ts'
import type { RoleId, User } from '../../store/types.ts'
import { useStore } from '../../store/Store.tsx'
import { pickText } from '../../lib/format.ts'
import { Button, Field, Notice, TextInput } from '../../components/ui.tsx'
import { clearTimeoutFlag, readTimeoutFlag } from '../../components/SessionTimeout.tsx'
import { BrandLogo } from '../../components/Brand.tsx'
import { publicUrl } from '../../lib/publicUrl.ts'

const groups: { key: string; roles: RoleId[] }[] = [
  { key: 'login.groupField', roles: ['leo', 'cci'] },
  { key: 'login.groupDistrict', roles: ['ls', 'cwc', 'dcpu', 'nodal_education', 'nodal_health', 'nodal_social', 'dm'] },
  { key: 'login.groupState', roles: ['lc', 'scps', 'cid'] },
  { key: 'login.groupAdmin', roles: ['admin'] },
]

const RESEND_SECONDS = 30

function newCode() {
  const values = new Uint32Array(1)
  crypto.getRandomValues(values)
  return String(100000 + (values[0]! % 900000))
}

function maskPhone(phone: string) {
  return phone ? `XXXXXX${phone.slice(-4)}` : 'XXXXXXXXXX'
}

export function LoginPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const { user, locale, setLocale, login, checkCredentials } = useStore()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [picked, setPicked] = useState('')
  const [accountsOpen, setAccountsOpen] = useState(false)
  const [failed, setFailed] = useState(false)
  const [pending, setPending] = useState<User | null>(null)
  const [code, setCode] = useState('')
  const [entered, setEntered] = useState('')
  const [otpFailed, setOtpFailed] = useState(false)
  const [resendIn, setResendIn] = useState(0)
  const [timedOut] = useState(() => readTimeoutFlag() || params.get('timeout') === '1')

  useEffect(() => {
    clearTimeoutFlag()
  }, [])

  useEffect(() => {
    if (resendIn <= 0) return
    const timer = window.setTimeout(() => setResendIn((value) => value - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [resendIn])

  function startOtp(account: User) {
    setPending(account)
    setCode(newCode())
    setEntered('')
    setOtpFailed(false)
    setResendIn(RESEND_SECONDS)
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    const found = checkCredentials(username, password)
    setFailed(!found)
    if (found) startOtp(found)
  }

  function enter(account: User) {
    setUsername(account.username)
    setPassword(account.password)
    setPicked(account.id)
    setFailed(false)
    setPending(null)
  }

  function verify(event: FormEvent) {
    event.preventDefault()
    if (!pending) return
    if (entered.trim() !== code) {
      setOtpFailed(true)
      return
    }
    if (login(pending.username, pending.password)) navigate('/app')
  }

  return (
    <div className="relative h-dvh overflow-hidden">
      <img src={publicUrl('/login-bg.svg')} alt="" className="pointer-events-none absolute inset-0 h-full w-full object-cover" />
      <div className="relative flex h-full flex-col px-3 py-3 sm:px-5">
        <header className="flex items-center gap-3">
          <BrandLogo className="h-10 shrink-0" />
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-slate-600">{t('app.gov')}</p>
            <p className="truncate text-sm font-bold leading-tight sm:text-base">{t('app.name')}</p>
          </div>
          <Link to="/" className="ml-auto shrink-0 rounded-full bg-white/80 px-3 py-1 text-sm font-semibold text-ink">
            {t('nav.public')}
          </Link>
          <div className="flex shrink-0 rounded-full border border-slate-300 bg-white p-0.5" role="group" aria-label={t('common.language')}>
            <button type="button" className={`min-h-8 cursor-pointer rounded-full px-3 text-sm font-semibold ${locale === 'hi' ? 'bg-ink text-white' : ''}`} onClick={() => setLocale('hi')}>
              हिन्दी
            </button>
            <button type="button" className={`min-h-8 cursor-pointer rounded-full px-3 text-sm font-semibold ${locale === 'en' ? 'bg-ink text-white' : ''}`} onClick={() => setLocale('en')}>
              English
            </button>
          </div>
        </header>
        <div className="flex min-h-0 flex-1 items-center justify-center overflow-hidden px-1 py-3">
        <section className="flex max-h-full w-full max-w-md flex-col overflow-hidden rounded-3xl border border-white/80 bg-white/95 p-5 shadow-xl">
          <div className="min-h-0 overflow-y-auto">
          {pending ? (
            <>
              <h1 className="flex items-center gap-2 text-2xl font-bold">
                <ShieldCheck aria-hidden size={28} />
                {t('otp.title')}
              </h1>
              <p className="mt-2">
                {t('otp.lede', { name: pickText(locale, pending.name, pending.nameHi), phone: maskPhone(pending.phone) })}
              </p>
              <Notice tone="info">
                {t('otp.demo')} <span className="font-mono text-lg font-bold tracking-widest">{code}</span>
              </Notice>
              <form className="mt-4 grid gap-4" onSubmit={verify}>
                <Field label={t('otp.label')} hint={t('otp.hint')}>
                  <TextInput
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    pattern="[0-9]{6}"
                    autoFocus
                    className="font-mono text-xl tracking-[0.4em]"
                    value={entered}
                    onChange={(event) => {
                      setEntered(event.target.value.replace(/\D/g, '').slice(0, 6))
                      setOtpFailed(false)
                    }}
                  />
                </Field>
                {otpFailed ? <Notice tone="danger">{t('otp.failed')}</Notice> : null}
                <Button type="submit" className="w-full" disabled={entered.length !== 6}>
                  {t('otp.verify')}
                </Button>
                <div className="flex flex-wrap gap-3">
                  <Button variant="ghost" onClick={() => setEntered(code)}>
                    {t('otp.useDemo')}
                  </Button>
                  <Button variant="ghost" disabled={resendIn > 0} onClick={() => startOtp(pending)}>
                    {resendIn > 0 ? t('otp.resendIn', { seconds: resendIn }) : t('otp.resend')}
                  </Button>
                  <Button variant="ghost" onClick={() => setPending(null)}>
                    {t('otp.back')}
                  </Button>
                </div>
                <p className="text-slate-700">{t('otp.production')}</p>
              </form>
            </>
          ) : (
            <>
              <h1 className="text-2xl font-bold">{t('login.title')}</h1>
              <p className="mt-1 text-sm text-slate-700">{t('login.lede')}</p>
              {timedOut && !user ? <Notice tone="warn">{t('session.ended')}</Notice> : null}
              {user ? (
                <Notice tone="ok">
                  {t('login.already')}{' '}
                  <Link className="font-semibold text-brand-800" to="/app">
                    {t('common.continue')}
                  </Link>
                </Notice>
              ) : null}
              <form className="mt-3 grid gap-3" onSubmit={submit}>
                <Field label={t('login.username')}>
                  <TextInput value={username} onChange={(event) => setUsername(event.target.value)} autoComplete="username" />
                </Field>
                <Field label={t('login.password')} hint={t('login.hint')}>
                  <TextInput
                    type="password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    autoComplete="current-password"
                  />
                </Field>
                {failed ? <Notice tone="danger">{t('login.failed')}</Notice> : null}
                <Button type="submit" className="w-full">
                  {t('login.submit')}
                </Button>
              </form>
            </>
          )}
          </div>
          <div className="mt-4 shrink-0 border-t border-slate-200 pt-3">
            <button
              type="button"
              className="flex min-h-10 w-full cursor-pointer items-center justify-between gap-2 text-left text-sm font-semibold text-ink"
              aria-expanded={accountsOpen}
              onClick={() => setAccountsOpen((open) => !open)}
            >
              {t('login.accounts')}
              <ChevronDown aria-hidden size={18} className={accountsOpen ? 'rotate-180' : ''} />
            </button>
            {accountsOpen ? (
              <>
                <p className="mt-1 text-xs text-slate-600">{t('login.pick')}</p>
                <div className="mt-2 grid max-h-36 content-start gap-2 overflow-y-auto pr-1">
            {groups.map((group) => (
              <div key={group.key}>
                <h3 className="text-xs font-semibold tracking-wide text-brand-800">{t(group.key)}</h3>
                <ul className="mt-1 grid grid-cols-2 gap-1.5">
                  {users
                    .filter((item) => group.roles.includes(item.role))
                    .map((item) => {
                      const name = pickText(locale, item.name, item.nameHi)
                      const on = picked === item.id
                      return (
                        <li key={item.id}>
                          <button
                            type="button"
                            className={`flex min-h-9 w-full cursor-pointer items-center gap-2 rounded-xl border px-2 py-1 text-left ${on ? 'border-brand-700 bg-brand-50' : 'border-slate-200 bg-white hover:border-brand-700'}`}
                            onClick={() => enter(item)}
                          >
                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ink text-xs font-bold text-white">
                              {name.slice(0, 1)}
                            </span>
                            <span className="min-w-0">
                              <span className="block truncate text-sm font-semibold leading-tight">{name}</span>
                              <span className="block truncate text-xs text-slate-600">{t(`roles.${item.role}`)}</span>
                            </span>
                          </button>
                        </li>
                      )
                    })}
                </ul>
              </div>
            ))}
                </div>
              </>
            ) : null}
          </div>
        </section>
        </div>
      </div>
    </div>
  )
}
