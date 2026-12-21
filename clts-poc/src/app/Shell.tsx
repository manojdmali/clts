import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  Bell,
  BarChart3,
  BookUser,
  Database,
  FolderOpen,
  LayoutDashboard,
  LogOut,
  Menu,
  ScrollText,
  Search,
  Shield,
  UserPlus,
  UserRound,
  X,
} from 'lucide-react'
import { useStore } from '../store/Store.tsx'
import type { RoleId } from '../store/types.ts'
import { deriveAlerts } from '../store/alerts.ts'
import { canViewCase } from '../store/workflow.ts'
import { pickText } from '../lib/format.ts'
import { Button } from '../components/ui.tsx'
import { ContrastToggle, FontSize } from '../components/PublicBar.tsx'
import { SessionTimeout } from '../components/SessionTimeout.tsx'
import { BrandLogo } from '../components/Brand.tsx'

const links: Record<RoleId, string[]> = {
  leo: ['home', 'field', 'cases', 'register', 'search', 'reports', 'registers', 'alerts', 'profile'],
  ls: ['home', 'field', 'cases', 'search', 'reports', 'registers', 'alerts', 'profile'],
  cwc: ['home', 'field', 'cases', 'search', 'reports', 'registers', 'alerts', 'profile'],
  cci: ['home', 'field', 'cases', 'search', 'reports', 'alerts', 'profile'],
  dcpu: ['home', 'field', 'cases', 'search', 'reports', 'registers', 'alerts', 'profile'],
  nodal_education: ['home', 'cases', 'search', 'reports', 'alerts', 'profile'],
  nodal_health: ['home', 'cases', 'search', 'reports', 'alerts', 'profile'],
  nodal_social: ['home', 'cases', 'search', 'reports', 'alerts', 'profile'],
  dm: ['home', 'cases', 'search', 'reports', 'registers', 'alerts', 'profile'],
  lc: ['home', 'cases', 'search', 'reports', 'registers', 'alerts', 'audit', 'profile'],
  scps: ['home', 'cases', 'search', 'reports', 'registers', 'alerts', 'profile'],
  cid: ['home', 'cases', 'search', 'reports', 'registers', 'alerts', 'profile'],
  admin: ['home', 'cases', 'search', 'reports', 'registers', 'alerts', 'audit', 'masters', 'access', 'profile'],
}

const href: Record<string, string> = {
  home: '/app',
  cases: '/app/cases',
  register: '/app/cases/new',
  field: '/app/field',
  search: '/app/search',
  reports: '/app/reports',
  alerts: '/app/alerts',
  audit: '/app/audit',
  registers: '/app/registers',
  masters: '/app/masters',
  access: '/app/access',
  profile: '/app/profile',
}

const navIcon = {
  home: LayoutDashboard,
  cases: FolderOpen,
  register: UserPlus,
  search: Search,
  reports: BarChart3,
  alerts: Bell,
  audit: ScrollText,
  registers: BookUser,
  masters: Database,
  access: Shield,
  profile: UserRound,
} as const

export function Shell() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const { user, users, locale, setLocale, loginAs, logout, resetDemo, flash, cases, seenAlerts } = useStore()
  const [query, setQuery] = useState('')
  const [confirmReset, setConfirmReset] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    window.scrollTo(0, 0)
    setMenuOpen(false)
  }, [location.pathname])

  if (!user) return null

  const alerts = deriveAlerts(cases).filter((item) => {
    const childCase = cases.find((row) => row.id === item.caseId)
    return childCase ? canViewCase(user, childCase) : false
  })
  const unseen = alerts.filter((item) => !seenAlerts.includes(item.id)).length
  const name = pickText(locale, user.name, user.nameHi)

  const side = (
    <div className="flex h-full min-h-screen flex-col bg-ink text-white lg:min-h-0">
      <div className="border-b border-white/10 px-5 py-5">
        <NavLink to="/app" end aria-label={t('nav.home')} className="inline-flex">
          <BrandLogo chip className="h-11" />
        </NavLink>
        <p className="mt-2 text-sm text-white/70">{t('app.gov')}</p>
      </div>
      <nav className="grid flex-1 content-start gap-1 overflow-auto px-3 py-4" aria-label={t('nav.home')}>
        {links[user.role].map((key) => {
          const Icon = navIcon[key as keyof typeof navIcon] ?? LayoutDashboard
          return (
            <NavLink
              key={key}
              to={href[key] ?? '/app'}
              end={key === 'home'}
              className={({ isActive }) =>
                `flex min-h-11 items-center gap-3 rounded-xl px-3 font-semibold ${isActive ? 'bg-white text-ink' : 'text-white/85 hover:bg-white/10'}`
              }
            >
              <Icon aria-hidden size={18} />
              {t(`nav.${key}`)}
            </NavLink>
          )
        })}
      </nav>
      <div className="border-t border-white/10 px-4 py-4">
        <div className="mb-3 grid gap-2 xl:hidden">
          <FontSize />
          <ContrastToggle />
        </div>
        <p className="text-xs text-white/60">{t('banner')}</p>
        <p className="mt-3 font-semibold">{user.username}</p>
        <p className="text-sm text-white/90">{t(`roles.${user.role}`)}</p>
        <p className="mt-1 text-sm text-white/70">{name}</p>
        <p className="text-xs text-white/60">{pickText(locale, user.posting, user.postingHi)}</p>
        <div className="mt-3 grid gap-2">
          <button type="button" className="min-h-10 cursor-pointer rounded-xl px-3 text-left text-sm font-semibold text-white/80 hover:bg-white/10" onClick={() => setConfirmReset(true)}>
            {t('common.reset')}
          </button>
          <button type="button" className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl px-3 text-left text-sm font-semibold text-white hover:bg-white/10" onClick={() => logout()}>
            <LogOut aria-hidden size={16} />
            {t('common.signOut')}
          </button>
        </div>
      </div>
    </div>
  )

  return (
    <div className="app-frame min-h-screen bg-[#e6e8eb] lg:grid lg:grid-cols-[17rem_1fr]">
      {menuOpen ? (
        <button type="button" className="no-print fixed inset-0 z-30 bg-ink/50 lg:hidden" aria-label={t('common.close')} onClick={() => setMenuOpen(false)} />
      ) : null}
      <aside className={`no-print fixed inset-y-0 left-0 z-40 w-72 max-w-[85vw] shadow-2xl transition-transform lg:sticky lg:top-0 lg:z-auto lg:w-auto lg:max-w-none lg:translate-x-0 lg:shadow-none ${menuOpen ? 'translate-x-0' : 'invisible -translate-x-full lg:visible'}`}>
        {side}
      </aside>
        <div className={`min-w-0 ${location.pathname.startsWith('/app/field') ? '' : 'gov'}`}>
        <a className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-3" href="#main">
          {t('nav.home')}
        </a>
        <header className="no-print sticky top-0 z-30 border-b border-slate-200/80 bg-white">
          <div className="flex items-center gap-3 px-3 py-2 sm:px-4">
            <button
              type="button"
              className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-slate-300 px-3 lg:hidden"
              aria-expanded={menuOpen}
              aria-label={t('cms.menu')}
              onClick={() => setMenuOpen(true)}
            >
              {menuOpen ? <X aria-hidden size={18} /> : <Menu aria-hidden size={18} />}
              <span className="text-sm font-semibold">{t('cms.menu')}</span>
            </button>
            <NavLink to="/app" end aria-label={t('app.name')} className="min-w-0 lg:hidden">
              <BrandLogo className="h-11" />
            </NavLink>
            <div className="ml-auto flex items-center gap-2">
              <div className="hidden items-center gap-2 xl:flex">
                <FontSize />
                <ContrastToggle />
              </div>
              <div className="flex rounded-full border border-slate-300 p-0.5" role="group" aria-label={t('common.language')}>
                <button type="button" className={`min-h-9 cursor-pointer rounded-full px-3 text-sm font-semibold ${locale === 'hi' ? 'bg-ink text-white' : ''}`} onClick={() => setLocale('hi')}>
                  हिन्दी
                </button>
                <button type="button" className={`min-h-9 cursor-pointer rounded-full px-3 text-sm font-semibold ${locale === 'en' ? 'bg-ink text-white' : ''}`} onClick={() => setLocale('en')}>
                  English
                </button>
              </div>
              <NavLink to="/app/alerts" className="relative inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-slate-300" aria-label={t('nav.alerts')}>
                <Bell aria-hidden size={18} />
                {unseen > 0 ? <span className="absolute -top-1 -right-1 rounded-full bg-red-700 px-1.5 text-xs font-bold text-white">{unseen}</span> : null}
              </NavLink>
            </div>
          </div>
          <div className="flex items-center gap-2 border-t border-slate-100 px-3 py-2 sm:px-4">
            <form
              className="flex min-w-0 flex-1 gap-2"
              onSubmit={(event) => {
                event.preventDefault()
                navigate(`/app/search?q=${encodeURIComponent(query)}`)
              }}
            >
              <label className="sr-only" htmlFor="global-search">
                {t('common.search')}
              </label>
              <input
                id="global-search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t('search.query')}
                className="min-h-11 w-full rounded-full border border-slate-300 bg-slate-50 px-4"
              />
              <Button type="submit" className="rounded-full">
                {t('common.search')}
              </Button>
            </form>
            <div className="flex min-w-0 shrink-0 items-center gap-2">
              <p className="hidden max-w-56 text-right leading-tight lg:block">
                <span className="block truncate text-sm font-bold">{user.username} · {t(`roles.${user.role}`)}</span>
                <span className="block truncate text-xs text-slate-600">{name}</span>
              </p>
              <label className="min-w-0">
                <span className="sr-only">{t('nav.demoRole')}</span>
                <select
                  className="min-h-10 max-w-40 border border-ink/30 bg-white px-2 text-sm sm:max-w-64"
                  value={user.id}
                  aria-label={t('nav.demoRole')}
                  onChange={(event) => loginAs(event.target.value)}
                >
                  {users.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.username} · {t(`roles.${item.role}`)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>
        </header>
        <main id="main" className="px-4 py-6 lg:px-8 lg:py-8">
          {flash ? (
            <p className={`no-print mb-4 rounded-2xl border px-4 py-3 ${flash.tone === 'ok' ? 'border-brand-100 bg-brand-50' : 'border-amber-300 bg-amber-50'}`}>
              {t(flash.key)}
            </p>
          ) : null}
          {user.role === 'leo' && location.pathname !== '/app/field' ? (
          <p className="no-print mb-5 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3">
            {t('offline')}{' '}
            <NavLink className="font-semibold text-brand-800 underline" to="/app/field">
              {t('field.openApp')}
            </NavLink>
          </p>
        ) : null}
          <Outlet />
        </main>
      </div>
      <SessionTimeout />
      {confirmReset ? (
        <div className="no-print fixed inset-0 z-50 grid place-items-center bg-slate-900/40 p-4">
          <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-xl" role="dialog" aria-modal="true">
            <h2 className="text-xl font-bold">{t('common.resetTitle')}</h2>
            <p className="mt-2">{t('common.resetBody')}</p>
            <div className="mt-4 flex gap-3">
              <Button
                onClick={() => {
                  resetDemo()
                  setConfirmReset(false)
                }}
              >
                {t('common.reset')}
              </Button>
              <Button variant="secondary" onClick={() => setConfirmReset(false)}>
                {t('common.cancel')}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
