import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  Bell,
  ChevronDown,
  BarChart3,
  BookUser,
  Database,
  FolderOpen,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  ScrollText,
  Search,
  Shield,
  Smartphone,
  UserPlus,
  UserRound,
  X,
} from 'lucide-react'
import { useStore } from '../store/Store.tsx'
import { SCREEN_ACCESS, canSeeReport, screenForPath } from './access.ts'
import { REPORT_GROUPS } from '../features/reports/ReportsPage.tsx'
import type { RoleId } from '../store/types.ts'
import { deriveAlerts } from '../store/alerts.ts'
import { canViewCase } from '../store/workflow.ts'
import { pickText } from '../lib/format.ts'
import { Button } from '../components/ui.tsx'
import { FontSize } from '../components/PublicBar.tsx'
import { SessionTimeout } from '../components/SessionTimeout.tsx'
import { BrandLogo, LOGO_SRC } from '../components/Brand.tsx'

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
  field: Smartphone,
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

/** Menu groups, in order; each role sees only the links it has. */
const navGroups: Array<{ key: string; items: string[] }> = [
  { key: 'work', items: ['home', 'field', 'cases', 'register', 'search'] },
  { key: 'insight', items: ['reports', 'registers', 'alerts'] },
  { key: 'admin', items: ['audit', 'masters', 'access'] },
  { key: 'account', items: ['profile'] },
]

/** Sub-menus shown under a menu link: report groups and the three registers. */
function subnavFor(key: string, role: RoleId): Array<{ id: string; to: string; label: string }> {
  if (key === 'reports')
    return REPORT_GROUPS.filter((group) => group.ids.some((id) => canSeeReport(role, id))).map((group) => ({
      id: group.key,
      to: `/app/reports?group=${group.key}`,
      label: `reports.groups.${group.key}`,
    }))
  if (key === 'registers') return ['middlemen', 'ngos', 'mukhias'].map((tab) => ({ id: tab, to: `/app/registers?tab=${tab}`, label: `registers.tabs.${tab}` }))
  return []
}

const COLLAPSE_KEY = 'clts-sidebar-collapsed'

export function Shell() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const { user, users, locale, setLocale, loginAs, logout, resetDemo, flash, cases, seenAlerts, logSection } = useStore()
  const [query, setQuery] = useState('')
  const [confirmReset, setConfirmReset] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [openSub, setOpenSub] = useState<Record<string, boolean>>({})
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(COLLAPSE_KEY) === '1'
    } catch {
      return false
    }
  })
  const toggleCollapsed = () =>
    setCollapsed((value) => {
      try {
        localStorage.setItem(COLLAPSE_KEY, value ? '0' : '1')
      } catch {
        /* storage may be blocked; the toggle still works for this visit */
      }
      return !value
    })

  useEffect(() => {
    window.scrollTo(0, 0)
    setMenuOpen(false)
  }, [location.pathname])

  // Activity log: one line each time an officer opens a section.
  const section = screenForPath(location.pathname)
  const userId = user?.id
  useEffect(() => {
    if (userId && section) logSection(section)
    // logSection changes identity with every store update; the visit is what matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section, userId])

  if (!user) return null

  const alerts = deriveAlerts(cases).filter((item) => {
    const childCase = cases.find((row) => row.id === item.caseId)
    return childCase ? canViewCase(user, childCase) : false
  })
  const unseen = alerts.filter((item) => !seenAlerts.includes(item.id)).length
  const name = pickText(locale, user.name, user.nameHi)

  const initials = name
    .split(/\s+/)
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
  // On a phone the drawer always shows full labels; the icon rail is a desktop choice.
  const rail = collapsed && !menuOpen
  const mine: string[] = SCREEN_ACCESS[user.role]

  const side = (
    <div className="flex h-full flex-col bg-gradient-to-b from-[#0e2340] via-ink to-[#0a1a30] text-white">
      <div className={`flex items-center border-b border-white/10 ${rail ? 'justify-center px-2 py-4' : 'justify-between gap-2 px-4 py-4'}`}>
        <NavLink to="/app" end aria-label={t('nav.home')} className="inline-flex min-w-0">
          {rail ? (
            <span className="flex h-11 w-11 overflow-hidden rounded-xl bg-white p-1 shadow-sm">
              <img src={LOGO_SRC} alt={t('app.logoAlt')} className="h-full max-w-none object-cover object-left" />
            </span>
          ) : (
            <BrandLogo chip className="h-10" />
          )}
        </NavLink>
        <button
          type="button"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white/80 hover:bg-white/10 lg:hidden"
          aria-label={t('common.close')}
          onClick={() => setMenuOpen(false)}
        >
          <X aria-hidden size={18} />
        </button>
      </div>
      {rail ? null : <p className="px-5 pt-3 text-[11px] font-semibold uppercase tracking-[.16em] text-amber-300/90">{t('app.gov')}</p>}
      <nav className={`grid flex-1 content-start gap-4 overflow-y-auto py-3 ${rail ? 'px-2' : 'px-3'}`} aria-label={t('nav.home')}>
        {navGroups.map((group) => {
          const items = group.items.filter((key) => mine.includes(key))
          if (items.length === 0) return null
          return (
            <div key={group.key} className="grid gap-1">
              {rail ? (
                <span className="mx-auto mb-1 h-px w-8 bg-white/15" aria-hidden="true" />
              ) : (
                <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-[.18em] text-white/45">{t(`nav.group_${group.key}`)}</p>
              )}
              {items.map((key) => {
                const Icon = navIcon[key as keyof typeof navIcon] ?? LayoutDashboard
                const label = t(`nav.${key}`)
                const badge = key === 'alerts' && unseen > 0 ? unseen : 0
                const sub = rail ? [] : subnavFor(key, user.role)
                const here = location.pathname.startsWith(href[key] ?? '/app')
                const expanded = sub.length > 0 && (openSub[key] ?? here)
                const link = (
                  <NavLink
                    key={key}
                    to={href[key] ?? '/app'}
                    end={key === 'home' || key === 'cases'}
                    title={rail ? label : undefined}
                    aria-label={rail ? label : undefined}
                    className={({ isActive }) =>
                      `group relative flex min-h-10 items-center rounded-xl text-sm font-semibold transition ${rail ? 'justify-center' : 'gap-3 px-3'} ${
                        isActive ? 'bg-white text-ink shadow-sm' : 'text-white/80 hover:bg-white/10 hover:text-white'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {isActive ? <span className="absolute -left-3 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-amber-400" aria-hidden="true" /> : null}
                        <Icon aria-hidden size={18} className={isActive ? 'text-brand-700' : 'text-white/70 group-hover:text-white'} />
                        {rail ? null : <span className="min-w-0 flex-1 truncate">{label}</span>}
                        {badge ? (
                          <span className={`rounded-full bg-red-600 text-[10px] font-bold text-white ${rail ? 'absolute right-1 top-1 h-4 min-w-4 px-1 leading-4' : 'px-1.5 py-0.5'}`}>{badge}</span>
                        ) : null}
                      </>
                    )}
                  </NavLink>
                )
                if (!sub.length) return link
                const current = new URLSearchParams(location.search).get(key === 'reports' ? 'group' : 'tab')
                return (
                  <div key={key} className="grid gap-0.5">
                    <div className="relative">
                      {link}
                      <button
                        type="button"
                        aria-expanded={expanded}
                        aria-label={t(expanded ? 'nav.collapseSub' : 'nav.expandSub', { name: label })}
                        onClick={() => setOpenSub({ ...openSub, [key]: !expanded })}
                        className={`absolute right-1.5 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg ${here ? 'text-slate-500 hover:bg-slate-100' : 'text-white/60 hover:bg-white/10'}`}
                      >
                        <ChevronDown aria-hidden size={15} className={`transition ${expanded ? 'rotate-180' : ''}`} />
                      </button>
                    </div>
                    {expanded ? (
                      <ul className="ml-5 grid gap-0.5 border-l border-white/15 py-1 pl-3">
                        {sub.map((item) => {
                          const active = here && current === item.id
                          return (
                            <li key={item.id}>
                              <Link
                                to={item.to}
                                className={`relative block truncate rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition ${active ? 'bg-white/15 text-white' : 'text-white/65 hover:bg-white/10 hover:text-white'}`}
                              >
                                {active ? <span className="absolute -left-[13px] top-1/2 h-4 w-0.5 -translate-y-1/2 rounded-full bg-amber-400" aria-hidden="true" /> : null}
                                {t(item.label)}
                              </Link>
                            </li>
                          )
                        })}
                      </ul>
                    ) : null}
                  </div>
                )
              })}
            </div>
          )
        })}
      </nav>
      <div className={`border-t border-white/10 ${rail ? 'px-2 py-3' : 'px-3 py-3'}`}>
        {rail ? null : <div className="mb-3 flex justify-center rounded-xl bg-white px-2 py-1.5 text-ink xl:hidden"><FontSize /></div>}
        <div className={`flex items-center gap-3 rounded-xl ${rail ? 'justify-center' : 'bg-white/5 p-2.5 ring-1 ring-white/10'}`} title={rail ? `${name} · ${t(`roles.${user.role}`)}` : undefined}>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-400 text-sm font-bold text-ink">{initials}</span>
          {rail ? null : (
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-sm font-bold">{name}</span>
              <span className="block truncate text-[11px] text-white/70">{t(`roles.${user.role}`)}</span>
              <span className="block truncate text-[11px] text-white/50">{pickText(locale, user.posting, user.postingHi)}</span>
            </span>
          )}
        </div>
        <div className={`mt-2 grid gap-1 ${rail ? '' : 'grid-cols-[minmax(0,1fr)_auto]'}`}>
          <button
            type="button"
            title={rail ? t('common.reset') : undefined}
            aria-label={rail ? t('common.reset') : undefined}
            className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg text-xs font-semibold text-white/75 hover:bg-white/10 ${rail ? 'justify-center' : 'px-2'}`}
            onClick={() => setConfirmReset(true)}
          >
            <RotateCcw aria-hidden size={15} />
            {rail ? null : <span className="truncate">{t('common.reset')}</span>}
          </button>
          <button
            type="button"
            title={rail ? t('common.signOut') : undefined}
            aria-label={rail ? t('common.signOut') : undefined}
            className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg text-xs font-semibold text-white hover:bg-red-500/20 ${rail ? 'justify-center' : 'px-2'}`}
            onClick={() => logout()}
          >
            <LogOut aria-hidden size={15} />
            {rail ? null : <span className="truncate">{t('common.signOut')}</span>}
          </button>
        </div>
        {rail ? null : <p className="mt-2 px-1 text-[10px] leading-snug text-white/40">{t('banner')}</p>}
      </div>
    </div>
  )

  return (
    <div className={`app-frame min-h-screen bg-[#eef1f5] lg:grid lg:transition-[grid-template-columns] lg:duration-200 ${collapsed ? 'lg:grid-cols-[4.75rem_minmax(0,1fr)]' : 'lg:grid-cols-[16.5rem_minmax(0,1fr)]'}`}>
      {menuOpen ? (
        <button type="button" className="no-print fixed inset-0 z-30 bg-ink/50 lg:hidden" aria-label={t('common.close')} onClick={() => setMenuOpen(false)} />
      ) : null}
      <aside className={`no-print fixed inset-y-0 left-0 z-40 h-dvh w-72 max-w-[85vw] shadow-2xl transition-transform lg:sticky lg:top-0 lg:z-auto lg:h-screen lg:w-auto lg:max-w-none lg:translate-x-0 lg:shadow-none ${menuOpen ? 'translate-x-0' : 'invisible -translate-x-full lg:visible'}`}>
        {side}
      </aside>
        <div className={`min-w-0 ${location.pathname.startsWith('/app/field') ? '' : 'gov'}`}>
        <a className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-3" href="#main">
          {t('nav.home')}
        </a>
        <header className="no-print sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur">
          <div className="flex h-14 items-center gap-2 px-3 sm:px-4">
            <button
              type="button"
              className="hidden h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 lg:inline-flex"
              aria-pressed={!collapsed}
              aria-label={collapsed ? t('nav.showSidebar') : t('nav.hideSidebar')}
              title={collapsed ? t('nav.showSidebar') : t('nav.hideSidebar')}
              onClick={toggleCollapsed}
            >
              {collapsed ? <PanelLeftOpen aria-hidden size={17} /> : <PanelLeftClose aria-hidden size={17} />}
            </button>
            <button
              type="button"
              className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-slate-200 lg:hidden"
              aria-expanded={menuOpen}
              aria-label={t('cms.menu')}
              onClick={() => setMenuOpen(true)}
            >
              <Menu aria-hidden size={18} />
            </button>
            <NavLink to="/app" end aria-label={t('app.name')} className="hidden shrink-0 sm:block lg:hidden">
              <BrandLogo className="h-8" />
            </NavLink>
            <form
              className="relative min-w-0 flex-1 md:max-w-md"
              role="search"
              onSubmit={(event) => {
                event.preventDefault()
                navigate(`/app/search?q=${encodeURIComponent(query)}`)
              }}
            >
              <label className="sr-only" htmlFor="global-search">
                {t('common.search')}
              </label>
              <Search aria-hidden size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                id="global-search"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t('search.query')}
                className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm focus:bg-white"
              />
            </form>
            <div className="ml-auto flex shrink-0 items-center gap-1.5">
              <div className="hidden items-center xl:flex">
                <FontSize />
              </div>
              <div className="flex rounded-lg border border-slate-200 p-0.5" role="group" aria-label={t('common.language')}>
                <button type="button" className={`h-8 cursor-pointer rounded-md px-2 text-xs font-semibold ${locale === 'hi' ? 'bg-ink text-white' : 'text-slate-700'}`} onClick={() => setLocale('hi')}>
                  हिन्दी
                </button>
                <button type="button" className={`h-8 cursor-pointer rounded-md px-2 text-xs font-semibold ${locale === 'en' ? 'bg-ink text-white' : 'text-slate-700'}`} onClick={() => setLocale('en')}>
                  EN
                </button>
              </div>
              <NavLink to="/app/alerts" className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 hover:bg-slate-50" aria-label={t('nav.alerts')}>
                <Bell aria-hidden size={17} />
                {unseen > 0 ? <span className="absolute -right-1.5 -top-1.5 rounded-full bg-red-600 px-1.5 text-[10px] font-bold leading-4 text-white">{unseen}</span> : null}
              </NavLink>
              <label className="relative hidden items-center gap-2 rounded-lg border border-slate-200 py-0.5 pl-1 pr-1 md:flex" title={t('nav.demoRole')}>
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-amber-400 text-[11px] font-bold text-ink">{initials}</span>
                <span className="sr-only">{t('nav.demoRole')}</span>
                <select
                  className="h-8 max-w-44 cursor-pointer border-0 bg-transparent pr-1 text-xs font-semibold text-ink xl:max-w-60"
                  value={user.id}
                  aria-label={t('nav.demoRole')}
                  onChange={(event) => loginAs(event.target.value)}
                >
                  {users.map((item) => (
                    <option key={item.id} value={item.id}>
                      {pickText(locale, item.name, item.nameHi)} · {t(`roles.${item.role}`)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>
          <div className="border-t border-slate-100 px-3 py-1.5 md:hidden">
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-600">
              {t('nav.demoRole')}
              <select className="h-8 min-w-0 flex-1 rounded-md border border-slate-200 bg-white px-1 text-xs" value={user.id} onChange={(event) => loginAs(event.target.value)}>
                {users.map((item) => (
                  <option key={item.id} value={item.id}>
                    {pickText(locale, item.name, item.nameHi)} · {t(`roles.${item.role}`)}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </header>
        <main id="main" className="mx-auto w-full max-w-[100rem] px-3 py-5 sm:px-4 lg:px-6 lg:py-6">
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
