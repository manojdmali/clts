import { useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { Phone } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useStore } from '../store/Store.tsx'
import { pickText } from '../lib/format.ts'
import cmsJson from '../data/cms.json'
import type { CmsData } from '../store/types.ts'
import { BrandLogo } from './Brand.tsx'

const cms = cmsJson as CmsData

const links = [
  ['/', 'cms.navHome'],
  ['/about', 'cms.navAbout'],
  ['/resources', 'cms.resources'],
  ['/notices', 'cms.navNotices'],
  ['/tenders', 'cms.tenders'],
  ['/gallery', 'cms.gallery'],
  ['/contact', 'cms.navContact'],
] as const

const fontSteps = [
  { id: 's', size: 15, label: '-A' },
  { id: 'm', size: 16, label: 'A' },
  { id: 'l', size: 18, label: 'A+' },
] as const

export function ContrastToggle() {
  const { t } = useTranslation()
  const [on, setOn] = useState(() => localStorage.getItem('clts-contrast') === '1')
  useEffect(() => {
    document.documentElement.classList.toggle('hc', on)
    localStorage.setItem('clts-contrast', on ? '1' : '0')
  }, [on])
  return (
    <button
      type="button"
      className={`min-h-10 cursor-pointer rounded-lg border border-slate-300 px-3 font-semibold ${on ? 'bg-ink text-white' : 'bg-white'}`}
      aria-pressed={on}
      onClick={() => setOn((value) => !value)}
    >
      {t('cms.contrast')}
    </button>
  )
}

export function FontSize() {
  const { t } = useTranslation()
  const [size, setSize] = useState(() => Number(localStorage.getItem('clts-font') || 16))
  useEffect(() => {
    document.documentElement.style.fontSize = `${size}px`
    localStorage.setItem('clts-font', String(size))
  }, [size])
  return (
    <div className="flex items-center gap-1" role="group" aria-label={t('cms.font')}>
      <span className="mr-1 text-sm font-semibold">{t('cms.font')}</span>
      {fontSteps.map((step) => (
        <button
          key={step.id}
          type="button"
          className={`min-h-10 min-w-10 cursor-pointer rounded-lg border border-slate-300 px-2 font-semibold ${size === step.size ? 'border-brand-700 bg-brand-700 text-white' : 'bg-white'}`}
          onClick={() => setSize(step.size)}
        >
          {step.label}
        </button>
      ))}
    </div>
  )
}

function HeaderHelpline() {
  const { t } = useTranslation()
  return (
    <div className="flex items-center gap-1" role="group" aria-label={t('cms.helpline')}>
      <a href="tel:1098" aria-label={`1098 · ${t('cms.childline')}`} className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-red-700 px-2.5 text-xs font-semibold text-white sm:px-3 sm:text-sm">
        <Phone aria-hidden size={14} />
        1098
        <span className="hidden md:inline">· {t('cms.childline')}</span>
      </a>
      <a href="tel:112" aria-label={`112 · ${t('cms.emergency')}`} className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-ink px-2.5 text-xs font-semibold text-white sm:px-3 sm:text-sm">
        <Phone aria-hidden size={14} />
        112
        <span className="hidden md:inline">· {t('cms.emergency')}</span>
      </a>
    </div>
  )
}

export function PublicShell({ children, showEnter = true, bleed = false }: { children: ReactNode; showEnter?: boolean; bleed?: boolean }) {
  const { t } = useTranslation()
  const { locale, setLocale, user } = useStore()
  const enter = user ? (
    <Link className="inline-flex min-h-11 items-center rounded-full bg-brand-700 px-4 font-semibold text-white" to="/app">
      {t('common.continue')}
    </Link>
  ) : showEnter ? (
    <Link className="inline-flex min-h-11 items-center rounded-full bg-brand-700 px-4 font-semibold text-white" to="/login">
      {t('cms.enter')}
    </Link>
  ) : null
  return (
    <div className="flex min-h-screen flex-col">
      <a className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-3" href="#main">
        {t('cms.navHome')}
      </a>
      <div className="no-print h-1 bg-gradient-to-r from-orange-500 via-white to-green-700" />
      <header className="no-print sticky top-0 z-40 border-b border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 bg-slate-50">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-1.5">
            <p className="flex gap-4 text-sm">
              <a className="font-semibold text-brand-800" href="https://www.uidai.gov.in/" target="_blank" rel="noreferrer">
                {t('cms.aadhaar')}
              </a>
              <a className="font-semibold text-brand-800" href="http://gov.bih.nic.in/Profile/Districts.htm" target="_blank" rel="noreferrer">
                {t('cms.districts')}
              </a>
            </p>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <HeaderHelpline />
              <FontSize />
              <ContrastToggle />
            </div>
          </div>
        </div>
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3">
          <Link to="/" className="flex min-w-0 items-center gap-3" aria-label={t('app.name')}>
            <BrandLogo className="h-14 sm:h-16" />
            <span className="hidden border-l border-slate-200 pl-3 sm:block">
              <span className="block text-sm font-bold leading-tight text-ink">{t('app.gov')}</span>
              <span className="mt-0.5 block max-w-xs text-xs font-medium leading-snug text-slate-600">{t('app.dept')}</span>
            </span>
          </Link>
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <div className="flex rounded-full border border-slate-300 p-0.5" role="group" aria-label={t('common.language')}>
              <button type="button" className={`min-h-9 cursor-pointer rounded-full px-3 text-sm font-semibold ${locale === 'hi' ? 'bg-ink text-white' : ''}`} onClick={() => setLocale('hi')}>
                हिन्दी
              </button>
              <button type="button" className={`min-h-9 cursor-pointer rounded-full px-3 text-sm font-semibold ${locale === 'en' ? 'bg-ink text-white' : ''}`} onClick={() => setLocale('en')}>
                English
              </button>
            </div>
            {enter}
          </div>
        </div>
        <nav className="bg-ink text-white" aria-label={t('cms.menu')}>
          <div className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-2 py-1.5">
            {links.map(([to, key]) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                className={({ isActive }) =>
                  `inline-flex min-h-11 shrink-0 items-center rounded-lg px-3 text-sm font-semibold whitespace-nowrap ${isActive ? 'bg-white text-ink' : 'text-white/90 hover:bg-white/10'}`
                }
              >
                {t(key)}
              </NavLink>
            ))}
          </div>
        </nav>
      </header>
      <main id="main" className={bleed ? 'w-full flex-1' : 'mx-auto w-full max-w-6xl flex-1 px-4 py-6'}>
        {children}
      </main>
      <footer className="no-print mt-auto border-t border-slate-200 bg-ink text-white">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <BrandLogo chip className="h-10" />
            <p className="mt-3 font-bold">{t('app.gov')}</p>
            <p className="mt-1">{t('app.dept')}</p>
            <p className="mt-2 text-slate-200">{pickText(locale, cms.contact.address, cms.contact.addressHi)}</p>
          </div>
          <div>
            <p className="font-bold">{t('cms.helpline')}</p>
            <p className="mt-2">
              <a className="font-semibold underline" href="tel:1098">
                1098 · {t('cms.childline')}
              </a>
            </p>
            <p>
              <a className="font-semibold underline" href="tel:112">
                112 · {t('cms.emergency')}
              </a>
            </p>
            <p className="mt-2">{cms.contact.phone}</p>
            <p>{cms.contact.email}</p>
          </div>
          <div>
            <p className="font-bold">{t('cms.quick')}</p>
            <ul className="mt-2 grid gap-1">
              <li>
                <Link className="underline" to="/resources">
                  {t('cms.resources')}
                </Link>
              </li>
              <li>
                <Link className="underline" to="/faq">
                  {t('cms.faq')}
                </Link>
              </li>
              <li>
                <Link className="underline" to="/track">
                  {t('cms.track')}
                </Link>
              </li>
              <li>
                <Link className="underline" to="/accessibility">
                  {t('cms.accessibility')}
                </Link>
              </li>
              <li>
                <Link className="underline" to="/terms">
                  {t('cms.terms')}
                </Link>
              </li>
              <li>
                <Link className="underline" to="/privacy">
                  {t('cms.privacy')}
                </Link>
              </li>
              <li>
                <Link className="underline" to="/disclaimer">
                  {t('cms.disclaimer')}
                </Link>
              </li>
              <li>
                <Link className="underline" to="/architecture">
                  {t('arch.nav')}
                </Link>
              </li>
              <li>
                <Link className="underline" to="/sitemap">
                  {t('cms.sitemap')}
                </Link>
              </li>
            </ul>
          </div>
        </div>
        <p className="border-t border-white/20 px-4 py-3 text-center text-sm text-slate-200">{t('cms.footerNote')}</p>
      </footer>
    </div>
  )
}
