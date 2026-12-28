import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { BadgeCheck, ChevronDown, Eye, EyeOff, ShieldCheck } from 'lucide-react'
import { DEMO_MODE, demoAccounts } from '../../lib/demo.ts'
import { districtLabel } from '../../components/caseUi.tsx'
import type { RoleId, User } from '../../store/types.ts'
import { useStore } from '../../store/Store.tsx'
import { pickText } from '../../lib/format.ts'
import { clearTimeoutFlag, readTimeoutFlag } from '../../components/SessionTimeout.tsx'
import { BrandLogo } from '../../components/Brand.tsx'
import { TopStrip } from '../../components/TopStrip.tsx'
import { BusyForm, useBusySubmit } from '../../components/BusyForm.tsx'
import { ToastHost } from '../../components/Toast.tsx'
import { publicUrl } from '../../lib/publicUrl.ts'

const groups: { key: string; roles: RoleId[] }[] = [
  { key: 'login.groupField', roles: ['leo', 'cci'] },
  { key: 'login.groupDistrict', roles: ['ls', 'cwc', 'dcpu', 'nodal_education', 'nodal_health', 'nodal_social', 'dm'] },
  { key: 'login.groupState', roles: ['lc', 'scps', 'cid'] },
  { key: 'login.groupAdmin', roles: ['admin'] },
]

const RESEND_SECONDS = 30
const fieldClass =
  'min-h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-[#0B1F3A] outline-none transition focus:border-[#0B1F3A] focus:ring-2 focus:ring-[#0B1F3A]/15'

function newCode() {
  const values = new Uint32Array(1)
  crypto.getRandomValues(values)
  return String(100000 + (values[0]! % 900000))
}

function maskPhone(phone: string) {
  return phone ? `XXXXXX${phone.slice(-4)}` : 'XXXXXXXXXX'
}

export function LoginPage() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const { user, locale, login, logout, checkCredentials, users, notify } = useStore()
  const { busy, run } = useBusySubmit()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [picked, setPicked] = useState('')
  const [accountsOpen, setAccountsOpen] = useState(false)
  const [failed, setFailed] = useState<'' | 'wrong' | 'off'>('')
  const [pending, setPending] = useState<User | null>(null)
  const [code, setCode] = useState('')
  const [entered, setEntered] = useState('')
  const [otpFailed, setOtpFailed] = useState(false)
  const [resendIn, setResendIn] = useState(0)
  const [timedOut] = useState(() => readTimeoutFlag() || params.get('timeout') === '1')
  const hindi = locale === 'hi' || i18n.language === 'hi'

  useEffect(() => {
    clearTimeoutFlag()
  }, [])

  useEffect(() => {
    if (resendIn <= 0) return
    const timer = window.setTimeout(() => setResendIn((value) => value - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [resendIn])

  const listed = demoAccounts(users)

  function startOtp(account: User) {
    setPending(account)
    setCode(newCode())
    setEntered('')
    setOtpFailed(false)
    setResendIn(RESEND_SECONDS)
    setAccountsOpen(false)
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    void run(() => {
      const found = checkCredentials(username, password)
      const next = !found ? 'wrong' : found.active ? '' : 'off'
      setFailed(next)
      if (next) notify(next === 'off' ? 'login.off' : 'login.failed', 'danger')
      if (found?.active) startOtp(found)
    })
  }

  function enter(account: User) {
    setUsername(account.username)
    setPassword(account.password)
    setPicked(account.id)
    setFailed('')
    setPending(null)
    setAccountsOpen(false)
  }

  function verify(event: FormEvent) {
    event.preventDefault()
    if (!pending) return
    if (entered.trim() !== code) {
      setOtpFailed(true)
      notify('otp.failed', 'danger')
      return
    }
    void run(() => {
      if (login(pending.username, pending.password)) navigate('/app')
    })
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[#f4f6fb] text-[#0B1F3A]">
      <TopStrip skipTo="#sign-in" />
      <div className="grid min-h-0 flex-1 lg:grid-cols-[minmax(20rem,0.9fr)_minmax(28rem,1.1fr)]">
        <aside className="relative hidden overflow-hidden bg-[#0B1F3A] px-10 py-10 text-white lg:flex lg:flex-col">
          <img src={publicUrl('/child/login-side.jpg')} alt="" className="absolute inset-0 h-full w-full object-cover" />
          <div className="absolute inset-0 bg-[#0B1F3A]/82" />
          <div className="relative">
            <BrandLogo chip className="h-14" />
            <p className="mt-8 text-xs font-bold uppercase tracking-[.2em] text-[#F59E0B]">{t('login.sideKicker')}</p>
            <h1 className={`mt-3 max-w-md text-4xl font-bold leading-tight ${hindi ? 'font-[Noto_Serif_Devanagari]' : 'font-[Fraunces]'}`}>{t('login.sideTitle')}</h1>
            <p className="mt-4 max-w-md text-base leading-relaxed text-slate-200">{t('login.sideLede')}</p>
          </div>
          <div className="relative mt-auto pt-10 text-sm text-slate-200">
            <p>{t('login.help')}</p>
          </div>
        </aside>

        <div className="flex min-h-0 flex-col">
          <header className="flex shrink-0 flex-wrap items-center gap-2 border-b border-slate-200 bg-white px-3 py-2.5 sm:gap-3 sm:px-6 sm:py-3">
            <BrandLogo className="h-9 shrink-0 lg:hidden" />
            <div className="hidden min-w-0 sm:block lg:hidden">
              <p className="truncate text-xs font-semibold text-slate-600">{t('app.gov')}</p>
              <p className="truncate text-sm font-bold leading-tight">{t('app.name')}</p>
            </div>
            <div className="hidden min-w-0 lg:block">
              <p className="truncate text-xs font-semibold text-slate-600">{t('app.gov')}</p>
              <p className="truncate text-sm font-bold leading-tight">{t('app.name')}</p>
            </div>
            <Link to="/" className="ml-auto shrink-0 rounded-full border border-slate-300 px-2 py-1.5 text-sm font-semibold text-[#0B1F3A] hover:border-[#0B1F3A] sm:px-3">
              {t('nav.public')}
            </Link>
          </header>

          <main id="sign-in" tabIndex={-1} className="flex min-h-0 flex-1 flex-col overflow-hidden outline-none">
            <div className="login-pane min-h-0 flex-1 overflow-y-auto px-3 py-3 sm:px-6 sm:py-4">
            <div className="login-stage flex min-h-full flex-col items-center justify-center">
            <section className="login-card w-full max-w-md rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
              {pending ? (
                <>
                  <p className="text-[11px] font-bold uppercase tracking-[.18em] text-[#B45309]">{t('app.gov')}</p>
                  <h2 className="mt-1 flex items-center gap-2 text-xl font-bold">
                    <ShieldCheck aria-hidden size={22} />
                    {t('otp.title')}
                  </h2>
                  <p className="mt-1 text-sm text-slate-700">
                    {t('otp.lede', { name: pickText(locale, pending.name, pending.nameHi), phone: maskPhone(pending.phone) })}
                  </p>
                  <p className="mt-3 rounded-lg bg-[#fffbeb] px-3 py-2 text-[#0B1F3A] ring-1 ring-[#fcd34d]">
                    {t('otp.demo')} <span className="font-mono text-lg font-bold tracking-widest">{code}</span>
                  </p>
                  <BusyForm busy={busy} label={t('common.loading')}>
                  <form className="mt-3 grid gap-3" onSubmit={verify}>
                    <label className="block">
                      <span className="mb-1 block text-sm font-semibold">{t('otp.label')}</span>
                      <input
                        className={`${fieldClass} font-mono text-lg tracking-[0.3em]`}
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                        pattern="[0-9]{6}"
                        autoFocus
                        value={entered}
                        onChange={(event) => {
                          setEntered(event.target.value.replace(/\D/g, '').slice(0, 6))
                          setOtpFailed(false)
                        }}
                      />
                      <span className="mt-1 block text-xs text-slate-600">{t('otp.hint')}</span>
                    </label>
                    {otpFailed ? <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-900 ring-1 ring-red-200">{t('otp.failed')}</p> : null}
                    <button type="submit" className="min-h-10 cursor-pointer rounded-lg bg-[#F59E0B] text-sm font-bold text-[#0B1F3A] hover:bg-[#D97706] disabled:cursor-not-allowed disabled:opacity-50" disabled={busy || entered.length !== 6}>
                      {t('otp.verify')}
                    </button>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" className="min-h-9 cursor-pointer rounded-lg border border-slate-300 px-3 text-sm font-semibold hover:border-[#0B1F3A]" onClick={() => setEntered(code)}>
                        {t('otp.useDemo')}
                      </button>
                      <button type="button" className="min-h-9 cursor-pointer rounded-lg border border-slate-300 px-3 text-sm font-semibold hover:border-[#0B1F3A] disabled:text-slate-500" disabled={resendIn > 0} onClick={() => startOtp(pending)}>
                        {resendIn > 0 ? t('otp.resendIn', { seconds: resendIn }) : t('otp.resend')}
                      </button>
                      <button type="button" className="min-h-9 cursor-pointer px-2 text-sm font-semibold text-[#0B1F3A] underline-offset-2 hover:underline" onClick={() => setPending(null)}>
                        {t('otp.back')}
                      </button>
                    </div>
                    <p className="text-xs text-slate-600">{t('otp.production')}</p>
                  </form>
                  </BusyForm>
                </>
              ) : (
                <>
                  <p className="text-[11px] font-bold uppercase tracking-[.18em] text-[#B45309]">{t('login.sideKicker')}</p>
                  <h2 className={`mt-1 text-2xl font-bold ${hindi ? 'font-[Noto_Serif_Devanagari]' : 'font-[Fraunces]'}`}>{t('login.title')}</h2>
                  <p className="mt-1 text-sm text-slate-700">{t('login.lede')}</p>
                  {timedOut && !user ? <p className="mt-2 rounded-lg bg-amber-50 px-3 py-1.5 text-sm text-amber-950 ring-1 ring-amber-200">{t('session.ended')}</p> : null}
                  {user ? (
                    <p className="mt-1.5 rounded-lg bg-emerald-50 px-3 py-1 text-xs text-emerald-950 ring-1 ring-emerald-200">
                      {t('login.already', { name: pickText(locale, user.name, user.nameHi) })}{' '}
                      <Link className="font-semibold underline" to="/app">
                        {t('common.continue')}
                      </Link>
                      {' · '}
                      <button type="button" className="cursor-pointer font-semibold underline" onClick={() => logout()}>
                        {t('common.signOut')}
                      </button>
                    </p>
                  ) : null}
                  <BusyForm busy={busy} label={t('common.loading')}>
                  <form className="mt-3 grid gap-3" onSubmit={submit}>
                    <label className="block">
                      <span className="mb-1 block text-sm font-semibold">{t('login.username')}</span>
                      <input className={fieldClass} value={username} onChange={(event) => setUsername(event.target.value)} autoComplete="username" autoCapitalize="none" />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-sm font-semibold">{t('login.password')}</span>
                      <span className="relative block">
                        <input
                          className={`${fieldClass} pr-20`}
                          type={showPassword ? 'text' : 'password'}
                          value={password}
                          onChange={(event) => setPassword(event.target.value)}
                          autoComplete="current-password"
                        />
                        <button
                          type="button"
                          className="absolute inset-y-0 right-2 my-auto inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg px-2 text-sm font-semibold text-[#0B1F3A]"
                          onClick={() => setShowPassword((value) => !value)}
                          aria-pressed={showPassword}
                        >
                          {showPassword ? <EyeOff aria-hidden size={16} /> : <Eye aria-hidden size={16} />}
                          {showPassword ? t('login.hide') : t('login.show')}
                        </button>
                      </span>
                      <span className="mt-1 block text-xs text-slate-600">{t('login.hint')}</span>
                    </label>
                    {failed ? <p className="rounded-lg bg-red-50 px-3 py-1.5 text-sm text-red-900 ring-1 ring-red-200">{t(failed === 'off' ? 'login.off' : 'login.failed')}</p> : null}
                    <button type="submit" className="min-h-10 cursor-pointer rounded-lg bg-[#F59E0B] text-sm font-bold text-[#0B1F3A] hover:bg-[#D97706]" disabled={busy}>
                      {t('login.submit')}
                    </button>
                  </form>
                  </BusyForm>
                </>
              )}

              {pending || !DEMO_MODE ? null : (
                <div className="mt-3 rounded-lg border border-slate-200 bg-[#f7f9fc] px-3 py-1">
                  <button
                    type="button"
                    className="flex min-h-9 w-full cursor-pointer items-center justify-between gap-2 px-1 text-left text-sm font-semibold"
                    aria-expanded={accountsOpen}
                    onClick={() => setAccountsOpen((open) => !open)}
                  >
                    {t('login.accounts')}
                    <ChevronDown aria-hidden size={18} className={accountsOpen ? 'rotate-180' : ''} />
                  </button>
                  {accountsOpen ? (
                    <>
                      <p className="mt-1 text-sm text-slate-600">{t('login.pick')}</p>
                      <div className="mt-3 grid content-start gap-3">
                        {groups.filter((group) => listed.some((item) => group.roles.includes(item.role))).map((group) => (
                          <div key={group.key}>
                            <h3 className="text-xs font-bold uppercase tracking-wide text-[#0B1F3A]">{t(group.key)}</h3>
                            <ul className="mt-1.5 grid gap-1.5 sm:grid-cols-2">
                              {listed
                                .filter((item) => group.roles.includes(item.role))
                                .map((item) => {
                                  const name = pickText(locale, item.name, item.nameHi)
                                  const on = picked === item.id
                                  return (
                                    <li key={item.id}>
                                      <button
                                        type="button"
                                        className={`flex min-h-10 w-full cursor-pointer items-center gap-2 rounded-lg border px-2 py-1 text-left ${on ? 'border-[#0B1F3A] bg-[#eef2f9]' : 'border-slate-200 bg-white hover:border-[#0B1F3A]'}`}
                                        onClick={() => enter(item)}
                                      >
                                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0B1F3A] text-xs font-bold text-white">
                                          {name.slice(0, 1)}
                                        </span>
                                        <span className="min-w-0">
                                          <span className="block truncate text-sm font-semibold leading-tight">{name}</span>
                                          <span className="block truncate text-xs text-slate-600">{item.districtId ? `${districtLabel(item.districtId, locale)} · ` : ''}{t(`roles.${item.role}`)}</span>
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
              )}
            </section>
            </div>
            </div>
            <p className="mb-2 inline-flex shrink-0 items-center justify-center gap-1.5 self-center rounded-full border border-emerald-600/40 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-900 lg:hidden">
              <BadgeCheck aria-hidden size={14} /> {t('login.gigw')}
            </p>
          </main>
        </div>
      </div>
      <ToastHost />
    </div>
  )
}
