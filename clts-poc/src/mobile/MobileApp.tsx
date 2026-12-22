import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, CircleCheck, ExternalLink, LogOut, RotateCcw, TriangleAlert, X } from 'lucide-react'
import mobileConfig from '../data/mobile-app.json'
import { districtLabel } from '../components/caseUi.tsx'
import { DEMO_MODE, switchAccounts } from '../lib/demo.ts'
import { pickText } from '../lib/format.ts'
import { useStore } from '../store/Store.tsx'
import { FieldPhone, mobileFeatures } from '../features/field/FieldPhone.tsx'
import { MobileLinkCard } from '../features/field/MobileLink.tsx'
import { NotificationCard } from '../features/field/notifications.tsx'
import { LanguageSwitch, MobileLogin } from './MobileLogin.tsx'
import { BrandLogo } from '../components/Brand.tsx'
import { publicUrl } from '../lib/publicUrl.ts'

/** Case pages belong to the web portal; they open in the portal's own tab. */
function openInPortal(caseId: string) {
  window.open(publicUrl(`/app/cases/${caseId}`), 'clts-portal')
}

export function MobileApp() {
  const { t } = useTranslation()
  const { user, flash, clearFlash } = useStore()
  const [sheet, setSheet] = useState(false)
  const enabled = user ? mobileFeatures(user.role).length > 0 : false

  useEffect(() => {
    document.title = `${t('mobile.appName')} — ${t('app.short')}`
  }, [t])

  useEffect(() => {
    if (!user) setSheet(false)
  }, [user])

  return (
    <div className="min-h-[100dvh] lg:grid lg:grid-cols-[minmax(360px,420px)_minmax(0,520px)] lg:items-start lg:justify-center lg:gap-10 lg:p-8">
      <div className="relative flex h-[100dvh] flex-col overflow-hidden bg-slate-50 lg:sticky lg:top-8 lg:h-[min(860px,calc(100dvh-4rem))] lg:rounded-[2.4rem] lg:border-[10px] lg:border-slate-900 lg:shadow-2xl">
        {!user ? (
          <MobileLogin />
        ) : !enabled ? (
          <NotOnMobile />
        ) : (
          <FieldPhone key={user.id} framed={false} onOpenFull={openInPortal} onAccount={() => setSheet(true)} />
        )}

        {flash ? (
          <div className="pointer-events-none absolute inset-x-3 bottom-20 z-30 flex justify-center" role="status" aria-live="polite">
            <button
              type="button"
              onClick={clearFlash}
              className={`pointer-events-auto flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold text-white shadow-lg ${
                flash.tone === 'ok' ? 'bg-ink' : 'bg-amber-700'
              }`}
            >
              {flash.tone === 'ok' ? <CircleCheck aria-hidden size={16} /> : <TriangleAlert aria-hidden size={16} />}
              {t(flash.key)}
            </button>
          </div>
        ) : null}

        {sheet && user ? <AccountSheet onClose={() => setSheet(false)} /> : null}
      </div>

      <DesktopPanel />
    </div>
  )
}

function AccountSheet({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation()
  const { user, users, locale, loginAs, logout, resetDemo } = useStore()
  // Demo only: change officer without signing out and in again.
  const short = switchAccounts(users, user)
  const others = DEMO_MODE ? [...short.journey, ...short.others].filter((item) => mobileFeatures(item.role).length > 0) : []
  const [confirmReset, setConfirmReset] = useState(false)
  if (!user) return null
  return (
    <div className="absolute inset-0 z-40 flex flex-col justify-end bg-ink/40" role="dialog" aria-modal="true" aria-labelledby="account-title">
      <button type="button" className="flex-1 cursor-default" aria-label={t('common.close')} onClick={onClose} />
      <div className="field-tabbar grid max-h-[85%] gap-3 overflow-y-auto rounded-t-3xl bg-white p-4 shadow-2xl">
        <div className="flex items-start gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-ink text-lg font-bold text-white">
            {pickText(locale, user.name, user.nameHi).slice(0, 1)}
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="account-title" className="truncate text-lg font-bold">
              {pickText(locale, user.name, user.nameHi)}
            </h2>
            <p className="text-sm text-slate-700">{pickText(locale, user.posting, user.postingHi)}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full hover:bg-slate-100"
            aria-label={t('common.close')}
          >
            <X aria-hidden size={20} />
          </button>
        </div>

        <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 p-3">
          <span className="font-semibold">{t('common.language')}</span>
          <LanguageSwitch />
        </div>

        {others.length > 1 ? (
          <section aria-labelledby="switch-title">
            <h3 id="switch-title" className="mb-1 font-semibold">{t('mobile.switchTitle')}</h3>
            <ul className="max-h-60 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200">
              {others.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    aria-current={item.id === user.id ? 'true' : undefined}
                    onClick={() => {
                      if (item.id !== user.id) loginAs(item.id)
                      onClose()
                    }}
                    className={`flex min-h-14 w-full cursor-pointer items-center gap-3 px-3 py-2 text-left ${item.id === user.id ? 'bg-brand-50' : 'active:bg-slate-100'}`}
                  >
                    <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-100 font-bold text-brand-800">{pickText(locale, item.name, item.nameHi).slice(0, 1)}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold leading-tight">{pickText(locale, item.name, item.nameHi)}</span>
                      <span className="block truncate text-sm text-slate-600">{t(`roles.${item.role}`)}{item.districtId ? ` · ${districtLabel(item.districtId, locale)}` : ''}</span>
                    </span>
                    {item.id === user.id ? <Check aria-hidden size={18} className="shrink-0 text-brand-700" /> : null}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <NotificationCard />

        <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-700">{t('mobile.sharedData')}</p>

        <a href={publicUrl(mobileConfig.app.portalPath)} target="clts-portal" className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-slate-300 px-4 font-semibold text-brand-800">
          <ExternalLink aria-hidden size={18} />
          {t('mobile.openPortal')}
        </a>

        {confirmReset ? (
          <div className="grid gap-2 rounded-xl bg-amber-50 p-3 ring-1 ring-amber-300">
            <p className="text-sm">{t('mobile.resetConfirm')}</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                className="min-h-11 cursor-pointer rounded-xl bg-amber-700 font-semibold text-white"
                onClick={() => {
                  resetDemo()
                  setConfirmReset(false)
                  onClose()
                }}
              >
                {t('mobile.resetYes')}
              </button>
              <button type="button" className="min-h-11 cursor-pointer rounded-xl border border-slate-300 bg-white font-semibold" onClick={() => setConfirmReset(false)}>
                {t('common.cancel')}
              </button>
            </div>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirmReset(true)} className="inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-xl border border-slate-300 px-4 font-semibold">
            <RotateCcw aria-hidden size={18} />
            {t('mobile.reset')}
          </button>
        )}

        <button
          type="button"
          onClick={() => logout()}
          className="inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl bg-ink px-4 font-semibold text-white"
        >
          <LogOut aria-hidden size={18} />
          {t('mobile.signOut')}
        </button>
        <p className="text-center text-xs text-slate-500">{t('mobile.version', { v: mobileConfig.app.version })}</p>
      </div>
    </div>
  )
}

function NotOnMobile() {
  const { t } = useTranslation()
  const { user, locale, logout } = useStore()
  if (!user) return null
  return (
    <div className="field-appbar grid h-full content-center gap-4 overflow-y-auto p-6 text-center">
      <TriangleAlert aria-hidden size={40} className="mx-auto text-amber-700" />
      <h1 className="text-xl font-bold">{t('mobile.notOnMobileTitle')}</h1>
      <p className="text-slate-700">
        {t('mobile.notOnMobile', { name: pickText(locale, user.name, user.nameHi), role: t(`roles.${user.role}`) })}
      </p>
      <a href={publicUrl(mobileConfig.app.portalPath)} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-brand-700 px-4 font-semibold text-white">
        <ExternalLink aria-hidden size={18} />
        {t('mobile.openPortal')}
      </a>
      <button type="button" onClick={() => logout()} className="min-h-12 cursor-pointer rounded-xl border border-slate-300 bg-white font-semibold">
        {t('mobile.signOut')}
      </button>
    </div>
  )
}

/** Shown beside the app on a wide screen only: how to open it on a phone and what to try. */
function DesktopPanel() {
  const { t } = useTranslation()
  return (
    <aside className="hidden content-start gap-4 lg:grid">
      <div className="grid gap-2">
        <BrandLogo className="h-12" />
        <h1 className="text-3xl font-bold leading-tight">{t('mobile.desktopTitle')}</h1>
        <p className="text-slate-700">{t('mobile.desktopLede')}</p>
      </div>
      <MobileLinkCard compact />
      <section className="grid gap-2 rounded-2xl border border-slate-200 bg-white p-4">
        <h2 className="font-bold">{t('mobile.tryTitle')}</h2>
        <ol className="grid list-decimal gap-1 pl-5 text-slate-800">
          {['try1', 'try2', 'try3', 'try4'].map((key) => (
            <li key={key}>{t(`mobile.${key}`)}</li>
          ))}
        </ol>
        <p className="text-sm text-slate-700">{t('mobile.install')}</p>
      </section>
    </aside>
  )
}
