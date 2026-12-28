import { Fragment, startTransition, useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  Bell,
  ChevronDown,
  BarChart3,
  BookOpen,
  ClipboardList,
  Database,
  FolderOpen,
  LayoutDashboard,
  LogOut,
  MapPinned,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  ScrollText,
  Search,
  Settings,
  Smartphone,
  UserRound,
  Users,
  X,
} from 'lucide-react'
import { useStore } from '../store/Store.tsx'
import { ADMIN_MENU, canOpen, canSeeReport, homeLabel, menuFor, screenForPath } from './access.ts'
import { REPORT_GROUPS } from '../features/reports/ReportsPage.tsx'
import type { RoleId } from '../store/types.ts'
import { alertsFor } from '../store/alerts.ts'
import { canViewCase, isLate } from '../store/workflow.ts'
import { DEMO_MODE, takeNextPath } from '../lib/demo.ts'
import { pickText } from '../lib/format.ts'
import { Button } from '../components/ui.tsx'
import { OfficerOptions } from '../components/OfficerOptions.tsx'
import { FontSize } from '../components/PublicBar.tsx'
import { SessionTimeout } from '../components/SessionTimeout.tsx'
import { BrandLogo, LOGO_SRC } from '../components/Brand.tsx'

const href: Record<string, string> = {
  home: '/app',
  tracking: '/app/tracking',
  officers: '/app/officers',
  cases: '/app/cases',
  alerts: '/app/alerts',
  registers: '/app/registers',
  reports: '/app/reports',
  audit: '/app/audit',
  masters: '/app/masters',
  users: '/app/users',
  settings: '/app/settings',
}

const navIcon = {
  home: LayoutDashboard,
  tracking: MapPinned,
  officers: ClipboardList,
  cases: FolderOpen,
  alerts: Bell,
  registers: BookOpen,
  reports: BarChart3,
  audit: ScrollText,
  masters: Database,
  users: Users,
  settings: Settings,
} as const

/** Report groups shown under Reports. */
function subnavFor(key: string, role: RoleId): Array<{ id: string; to: string; label: string }> {
  if (key === 'reports')
    return REPORT_GROUPS.filter((group) => group.ids.some((id) => canSeeReport(role, id))).map((group) => ({
      id: group.key,
      to: `/app/reports?group=${group.key}`,
      label: `reports.groups.${group.key}`,
    }))
  return []
}

const COLLAPSE_KEY = 'clts-sidebar-collapsed'

export function Shell() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const { user, locale, setLocale, loginAs, logout, resetDemo, flash, cases, settings, seenAlerts, logSection } = useStore()
  const [query, setQuery] = useState('')
  const [confirmReset, setConfirmReset] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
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
    setProfileOpen(false)
  }, [location.pathname])

  // The phone app opens in a tab of its own; this name lets it lead back to this tab.
  useEffect(() => {
    window.name = 'clts-portal'
  }, [])

  // When the officer changes, here or in another tab, the new one starts on their own first screen.
  // Until that screen is ready nothing of the officer before is shown.
  const userId = user?.id
  const [seat, setSeat] = useState(userId)
  useEffect(() => {
    if (!userId || userId === seat) return
    const path = takeNextPath()
    startTransition(() => {
      navigate(path, { replace: true })
      setSeat(userId)
    })
  }, [navigate, seat, userId])

  // Activity log: one line each time an officer opens a section.
  const section = screenForPath(location.pathname)
  useEffect(() => {
    if (userId && userId === seat && section && !document.hidden) logSection(section)
    // logSection changes identity with every store update; the visit is what matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section, seat, userId])

  if (!user) return null

  const alerts = alertsFor(user, cases, settings)
  const unseen = alerts.filter((item) => !seenAlerts.includes(item.id)).length
  // Those who watch over the work see in the menu how many cases are past their limit.
  const lateCases = ['admin', 'dm', 'lc', 'scps'].includes(user.role) ? cases.filter((item) => canViewCase(user, item) && isLate(item, settings)).length : 0
  const name = pickText(locale, user.name, user.nameHi)

  const initials = name
    .split(/\s+/)
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
  // On a phone the drawer always shows full labels; the icon rail is a desktop choice.
  const rail = collapsed && !menuOpen
  const menu = menuFor(user.role)
  // Screens without a menu link of their own light up the link they are reached from.
  const screen = screenForPath(location.pathname)
  const activeKey = screen === 'register' ? 'cases' : (screen === 'registers' && !menu.includes('registers')) || (screen === 'audit' && !menu.includes('audit')) ? 'reports' : screen === 'district' ? 'home' : screen

  const side = (
    <div className="flex h-full flex-col border-r border-slate-200 bg-white text-ink">
      <div className={`flex items-center border-b border-slate-200 ${rail ? 'justify-center px-2 py-4' : 'justify-between gap-2 px-4 py-4'}`}>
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
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100 lg:hidden"
          aria-label={t('common.close')}
          onClick={() => setMenuOpen(false)}
        >
          <X aria-hidden size={18} />
        </button>
      </div>
      {rail ? null : <p className="px-5 pt-3 text-[11px] font-semibold uppercase tracking-[.16em] text-slate-600">{t('app.gov')}</p>}
      <nav className={`grid flex-1 content-start gap-4 overflow-y-auto py-3 ${rail ? 'px-2' : 'px-3'}`} aria-label={t('nav.home')}>
          <div className="grid gap-1">
              {menu.map((key) => {
                // The administrator has many screens, so the menu is divided under short headings.
                const group = user.role === 'admin' ? ADMIN_MENU.find((item) => item.screens[0] === key) : undefined
                const heading = group ? (
                  rail ? (group.key === 'work' ? null : <span className="mx-2 my-1.5 border-t border-slate-200" aria-hidden="true" />)
                  : <p className={`px-3 pb-1 text-xs font-semibold text-slate-600 ${group.key === 'work' ? '' : 'pt-3'}`}>{t(`nav.group_${group.key}`)}</p>
                ) : null
                const Icon = navIcon[key as keyof typeof navIcon] ?? LayoutDashboard
                const label = t(key === 'home' ? homeLabel(user.role) : `nav.${key}`)
                const isActive = activeKey === key
                const sub = rail ? [] : subnavFor(key, user.role)
                const here = isActive
                const expanded = sub.length > 0 && (openSub[key] ?? here)
                const link = (
                  <Link
                    key={key}
                    to={href[key] ?? '/app'}
                    aria-current={isActive ? 'page' : undefined}
                    title={rail ? label : undefined}
                    aria-label={rail ? label : undefined}
                    className={
                      `group relative flex min-h-10 items-center rounded-xl text-sm font-semibold transition ${rail ? 'justify-center' : 'gap-3 px-3'} ${
                        isActive ? 'bg-brand-50 text-brand-800' : 'text-slate-700 hover:bg-slate-100 hover:text-ink'
                      }`
                    }
                  >
                        {isActive ? <span className="absolute -left-3 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-amber-400" aria-hidden="true" /> : null}
                        <Icon aria-hidden size={18} className={isActive ? 'text-brand-700' : 'text-slate-500 group-hover:text-ink'} />
                        {rail ? null : <span className="min-w-0 flex-1 truncate">{label}</span>}
                        {key === 'cases' && lateCases > 0 ? (
                          <span title={t('sla.lateMenu', { count: lateCases })} className={`rounded-full bg-red-700 text-[11px] font-bold leading-5 text-white tabular-nums ${rail ? 'absolute -right-0.5 -top-0.5 px-1' : 'px-2'}`}>
                            {lateCases}<span className="sr-only"> {t('sla.lateMenu', { count: lateCases })}</span>
                          </span>
                        ) : null}
                  </Link>
                )
                if (!sub.length) return heading ? <Fragment key={key}>{heading}{link}</Fragment> : link
                const current = new URLSearchParams(location.search).get(key === 'reports' ? 'group' : 'tab')
                return (
                  <div key={key} className="grid gap-0.5">
                    {heading}
                    <div className="relative">
                      {link}
                      <button
                        type="button"
                        aria-expanded={expanded}
                        aria-label={t(expanded ? 'nav.collapseSub' : 'nav.expandSub', { name: label })}
                        onClick={() => setOpenSub({ ...openSub, [key]: !expanded })}
                        className={`absolute right-1.5 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-200/70`}
                      >
                        <ChevronDown aria-hidden size={15} className={`transition ${expanded ? 'rotate-180' : ''}`} />
                      </button>
                    </div>
                    {expanded ? (
                      <ul className="ml-5 grid gap-0.5 border-l border-slate-200 py-1 pl-3">
                        {sub.map((item) => {
                          const active = here && current === item.id
                          return (
                            <li key={item.id}>
                              <Link
                                to={item.to}
                                className={`relative block truncate rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition ${active ? 'bg-brand-50 text-brand-800' : 'text-slate-600 hover:bg-slate-100 hover:text-ink'}`}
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
      </nav>
      <div className={`border-t border-slate-200 ${rail ? 'px-2 py-3' : 'px-3 py-3'}`}>
        {rail ? null : <div className="mb-3 flex justify-center rounded-xl bg-white px-2 py-1.5 text-ink xl:hidden"><FontSize /></div>}
        <div className={`flex items-center gap-3 rounded-xl ${rail ? 'justify-center' : 'bg-slate-50 p-2.5 ring-1 ring-slate-200'}`} title={rail ? `${name} · ${t(`roles.${user.role}`)}` : undefined}>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-400 text-sm font-bold text-ink">{initials}</span>
          {rail ? null : (
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-sm font-bold">{name}</span>
              <span className="block truncate text-[11px] text-slate-600">{t(`roles.${user.role}`)}</span>
              <span className="block truncate text-[11px] text-slate-600">{pickText(locale, user.posting, user.postingHi)}</span>
            </span>
          )}
        </div>
        <div className={`mt-2 grid gap-1 ${rail ? '' : 'grid-cols-[minmax(0,1fr)_auto]'}`}>
          {DEMO_MODE ? <button
            type="button"
            title={rail ? t('common.reset') : undefined}
            aria-label={rail ? t('common.reset') : undefined}
            className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-100 ${rail ? 'justify-center' : 'px-2'}`}
            onClick={() => setConfirmReset(true)}
          >
            <RotateCcw aria-hidden size={15} />
            {rail ? null : <span className="truncate">{t('common.reset')}</span>}
          </button> : null}
          <button
            type="button"
            title={rail ? t('common.signOut') : undefined}
            aria-label={rail ? t('common.signOut') : undefined}
            className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg text-xs font-semibold text-red-800 hover:bg-red-50 ${rail ? 'justify-center' : 'px-2'}`}
            onClick={() => logout()}
          >
            <LogOut aria-hidden size={15} />
            {rail ? null : <span className="truncate">{t('common.signOut')}</span>}
          </button>
        </div>
        {rail ? null : <p className="mt-2 px-1 text-[10px] leading-snug text-slate-500">{t('banner')}</p>}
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
                navigate(`/app/cases?q=${encodeURIComponent(query.trim())}`)
                setQuery('')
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
                placeholder={t('search.find')}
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
              {DEMO_MODE ? <label className="relative hidden items-center gap-2 rounded-lg border border-slate-200 py-0.5 pl-1 pr-1 md:flex" title={t('nav.demoRole')}>
                <span className="pl-1 text-[11px] font-semibold text-slate-500">{t('nav.demo')}</span>
                <select
                  className="h-8 max-w-44 cursor-pointer border-0 bg-transparent pr-1 text-xs font-semibold text-ink xl:max-w-60"
                  value={user.id}
                  aria-label={t('nav.demoRole')}
                  onChange={(event) => loginAs(event.target.value)}
                >
                  <OfficerOptions />
                </select>
              </label> : null}
              <div
                className="relative"
                onKeyDown={(event) => event.key === 'Escape' && setProfileOpen(false)}
                onBlur={(event) => !event.currentTarget.contains(event.relatedTarget) && setProfileOpen(false)}
              >
                <button
                  type="button"
                  aria-expanded={profileOpen}
                  aria-label={`${name} · ${t('nav.profile')}`}
                  onClick={() => setProfileOpen(!profileOpen)}
                  className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-1 hover:bg-slate-50"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-md bg-amber-400 text-[11px] font-bold text-ink">{initials}</span>
                  <ChevronDown aria-hidden size={14} />
                </button>
                {profileOpen ? (
                  <div className="absolute right-0 top-11 z-40 grid w-60 gap-0.5 rounded-xl border border-slate-200 bg-white p-2 text-sm font-semibold shadow-xl">
                    <p className="border-b border-slate-100 px-2 pb-2">
                      {name}
                      <span className="block text-xs font-normal text-slate-600">{pickText(locale, user.posting, user.postingHi)}</span>
                    </p>
                    <Link to="/app/profile" onClick={() => setProfileOpen(false)} className="flex min-h-10 items-center gap-2 rounded-lg px-2 hover:bg-slate-50">
                      <UserRound aria-hidden size={16} /> {t('nav.profile')}
                    </Link>
                    {canOpen(user.role, 'field') ? (
                      <Link to="/app/field" onClick={() => setProfileOpen(false)} className="flex min-h-10 items-center gap-2 rounded-lg px-2 hover:bg-slate-50">
                        <Smartphone aria-hidden size={16} /> {t('nav.field')}
                      </Link>
                    ) : null}
                    <button type="button" onClick={() => logout()} className="flex min-h-10 cursor-pointer items-center gap-2 rounded-lg px-2 text-left hover:bg-red-50">
                      <LogOut aria-hidden size={16} /> {t('common.signOut')}
                    </button>
                  </div>
                ) : null}
              </div>
            </div>
          </div>
          {DEMO_MODE ? <div className="border-t border-slate-100 px-3 py-1.5 md:hidden">
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-600">
              {t('nav.demoRole')}
              <select className="h-8 min-w-0 flex-1 rounded-md border border-slate-200 bg-white px-1 text-xs" value={user.id} onChange={(event) => loginAs(event.target.value)}>
                <OfficerOptions />
              </select>
            </label>
          </div> : null}
        </header>
        <main id="main" className="mx-auto w-full max-w-[100rem] px-3 py-5 sm:px-4 lg:px-6 lg:py-6">
          {/* The registration form shows "Draft saved" beside its own buttons. */}
          {flash && !(flash.key === 'flash.draft' && /\/cases\/[^/]+\/edit$/.test(location.pathname)) ? (
            <p className={`no-print mb-4 rounded-2xl border px-4 py-3 ${flash.tone === 'ok' ? 'border-brand-100 bg-brand-50' : 'border-amber-300 bg-amber-50'}`}>
              {t(flash.key)}
            </p>
          ) : null}
          {/* A new officer starts with clean screens: no filters, open forms or drafts of the one before. */}
          <Fragment key={user.id}>
            {seat === user.id ? <Outlet /> : null}
          </Fragment>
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
