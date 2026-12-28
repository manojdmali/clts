import { useEffect, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Eye, EyeOff, ShieldCheck, Smartphone } from 'lucide-react'
import mobileConfig from '../data/mobile-app.json'
import { DEMO_MODE, demoAccounts } from '../lib/demo.ts'
import { districtLabel } from '../components/caseUi.tsx'
import { pickText } from '../lib/format.ts'
import { useStore } from '../store/Store.tsx'
import type { User } from '../store/types.ts'
import { BrandLogo } from '../components/Brand.tsx'
import { BusyForm, useBusySubmit } from '../components/BusyForm.tsx'
import { publicUrl } from '../lib/publicUrl.ts'

const RESEND_SECONDS = 30
const input =
  'min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-[#0B1F3A] outline-none focus:border-[#0B1F3A] focus:ring-2 focus:ring-[#0B1F3A]/15'

function newCode() {
  const values = new Uint32Array(1)
  crypto.getRandomValues(values)
  return String(100000 + (values[0]! % 900000))
}

function maskPhone(phone: string) {
  return phone ? `XXXXXX${phone.slice(-4)}` : 'XXXXXXXXXX'
}

export function LanguageSwitch({ dark = false }: { dark?: boolean }) {
  const { t } = useTranslation()
  const { locale, setLocale } = useStore()
  const on = dark ? 'bg-white text-ink' : 'bg-ink text-white'
  return (
    <div className={`flex rounded-full p-0.5 ring-1 ${dark ? 'ring-white/60' : 'ring-slate-300'}`} role="group" aria-label={t('common.language')}>
      <button type="button" className={`min-h-9 cursor-pointer rounded-full px-3 text-sm font-semibold ${locale === 'hi' ? on : ''}`} onClick={() => setLocale('hi')}>
        हिन्दी
      </button>
      <button type="button" className={`min-h-9 cursor-pointer rounded-full px-3 text-sm font-semibold ${locale === 'en' ? on : ''}`} onClick={() => setLocale('en')}>
        English
      </button>
    </div>
  )
}

export function MobileLogin() {
  const { t } = useTranslation()
  const { locale, login, checkCredentials, users, notify } = useStore()
  const { busy, run } = useBusySubmit()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [failed, setFailed] = useState<'' | 'wrong' | 'off'>('')
  const [pending, setPending] = useState<User | null>(null)
  const [code, setCode] = useState('')
  const [entered, setEntered] = useState('')
  const [otpFailed, setOtpFailed] = useState(false)
  const [resendIn, setResendIn] = useState(0)
  const accounts = demoAccounts(users).filter((item) => mobileConfig.demoAccounts.includes(item.id))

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
    void run(() => {
      const found = checkCredentials(username, password)
      const next = !found ? 'wrong' : found.active ? '' : 'off'
      setFailed(next)
      if (next) notify(next === 'off' ? 'login.off' : 'login.failed', 'danger')
      if (found?.active) startOtp(found)
    })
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
      login(pending.username, pending.password)
    })
  }

  return (
    <div className="flex h-full flex-col overflow-y-auto bg-[#f4f6fb] text-[#0B1F3A]">
      <header className="relative h-52 shrink-0">
        <img src={publicUrl('/child/child-path.jpg')} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-[#0B1F3A]/78" />
        <div className="field-appbar relative flex h-full flex-col justify-between p-5 text-white">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-sm font-semibold">
              <BrandLogo chip className="h-8" />
              <span className="sr-only">{pickText(locale, mobileConfig.app.name, mobileConfig.app.nameHi)}</span>
            </span>
            <LanguageSwitch dark />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-[.16em] text-[#F59E0B]">{t('app.gov')}</p>
            <p className="mt-1 text-2xl font-bold leading-tight">{t('app.name')}</p>
          </div>
        </div>
      </header>

      <main className="-mt-5 grid gap-4 rounded-t-3xl bg-[#f4f6fb] px-4 pb-8 pt-5">
        {pending ? (
          <section className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h1 className="flex items-center gap-2 text-2xl font-bold">
              <ShieldCheck aria-hidden size={24} />
              {t('otp.title')}
            </h1>
            <p className="text-slate-700">{t('otp.lede', { name: pickText(locale, pending.name, pending.nameHi), phone: maskPhone(pending.phone) })}</p>
            <p className="rounded-xl bg-[#fffbeb] p-3 text-[#0B1F3A] ring-1 ring-[#fcd34d]">
              {t('otp.demo')} <span className="font-mono text-lg font-bold tracking-widest">{code}</span>
            </p>
            <BusyForm busy={busy} label={t('common.loading')}>
            <form className="grid gap-3" onSubmit={verify}>
              <label className="block">
                <span className="mb-1.5 block text-sm font-semibold">{t('otp.label')}</span>
                <input
                  className={`${input} font-mono text-xl tracking-[0.35em]`}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  autoFocus
                  value={entered}
                  onChange={(event) => {
                    setEntered(event.target.value.replace(/\D/g, '').slice(0, 6))
                    setOtpFailed(false)
                  }}
                />
                <span className="mt-1.5 block text-sm text-slate-600">{t('otp.hint')}</span>
              </label>
              {otpFailed ? <p className="rounded-xl bg-red-50 p-3 text-red-900 ring-1 ring-red-200">{t('otp.failed')}</p> : null}
              <button
                type="submit"
                disabled={busy || entered.length !== 6}
                className="min-h-14 cursor-pointer rounded-xl bg-[#F59E0B] text-lg font-bold text-[#0B1F3A] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {t('otp.verify')}
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" className="min-h-12 cursor-pointer rounded-xl border border-slate-300 bg-white font-semibold" onClick={() => setEntered(code)}>
                  {t('otp.useDemo')}
                </button>
                <button
                  type="button"
                  disabled={resendIn > 0}
                  className="min-h-12 cursor-pointer rounded-xl border border-slate-300 bg-white font-semibold disabled:text-slate-500"
                  onClick={() => startOtp(pending)}
                >
                  {resendIn > 0 ? t('otp.resendIn', { seconds: resendIn }) : t('otp.resend')}
                </button>
              </div>
              <button type="button" className="min-h-11 cursor-pointer font-semibold text-[#0B1F3A]" onClick={() => setPending(null)}>
                {t('otp.back')}
              </button>
            </form>
            </BusyForm>
          </section>
        ) : (
          <section className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-bold uppercase tracking-[.16em] text-[#B45309]">{t('login.sideKicker')}</p>
            <h1 className="text-2xl font-bold">{t('mobile.loginTitle')}</h1>
            <p className="text-slate-700">{t('mobile.loginLede')}</p>
            <BusyForm busy={busy} label={t('common.loading')}>
            <form className="grid gap-3" onSubmit={submit}>
              <label className="block">
                <span className="mb-1.5 block text-sm font-semibold">{t('login.username')}</span>
                <input className={input} value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" autoCapitalize="none" />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm font-semibold">{t('login.password')}</span>
                <span className="relative block">
                  <input className={`${input} pr-24`} type={showPassword ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
                  <button
                    type="button"
                    className="absolute inset-y-0 right-2 my-auto inline-flex h-9 cursor-pointer items-center gap-1 rounded-lg px-2 text-sm font-semibold"
                    onClick={() => setShowPassword((value) => !value)}
                    aria-pressed={showPassword}
                  >
                    {showPassword ? <EyeOff aria-hidden size={16} /> : <Eye aria-hidden size={16} />}
                    {showPassword ? t('login.hide') : t('login.show')}
                  </button>
                </span>
                <span className="mt-1.5 block text-sm text-slate-600">{t('login.hint')}</span>
              </label>
              {failed ? <p className="rounded-xl bg-red-50 p-3 text-red-900 ring-1 ring-red-200">{t(failed === 'off' ? 'login.off' : 'login.failed')}</p> : null}
              <button type="submit" disabled={busy} className="min-h-14 cursor-pointer rounded-xl bg-[#F59E0B] text-lg font-bold text-[#0B1F3A] disabled:opacity-50">
                {t('login.submit')}
              </button>
            </form>
            </BusyForm>
          </section>
        )}

        {!pending && DEMO_MODE ? (
          <section className="grid gap-2">
            <h2 className="font-bold">{t('mobile.quickAccounts')}</h2>
            <p className="text-sm text-slate-700">{t('mobile.quickHint')}</p>
            <ul className="grid gap-2">
              {accounts.map((item) => {
                const name = pickText(locale, item.name, item.nameHi)
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setUsername(item.username)
                        setPassword(item.password)
                        setFailed('')
                        startOtp(item)
                      }}
                      className="flex min-h-16 w-full cursor-pointer items-center gap-3 rounded-2xl border border-slate-200 bg-white px-3 py-2 text-left active:bg-[#eef2f9]"
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0B1F3A] font-bold text-white">{name.slice(0, 1)}</span>
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">{name}</span>
                        <span className="block truncate text-sm text-slate-700">{item.districtId ? `${districtLabel(item.districtId, locale)} · ` : ''}{t(`roles.${item.role}`)}</span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        ) : null}

        <footer className="grid gap-2 border-t border-slate-200 pt-4 text-sm text-slate-700">
          <p className="flex items-start gap-2">
            <Smartphone aria-hidden size={16} className="mt-0.5 shrink-0" />
            {t('mobile.sharedData')}
          </p>
          <a className="min-h-11 font-semibold text-[#0B1F3A]" href={publicUrl(mobileConfig.app.portalPath)}>
            {t('mobile.openPortal')}
          </a>
          <p className="text-xs text-slate-500">{t('mobile.version', { v: mobileConfig.app.version })}</p>
        </footer>
      </main>
    </div>
  )
}
