// Who sees which screen, report and data. One place, read by the menu, the route guard,
// the reports catalogue, the activity log and the "Who sees what" page.

import type { AuditEntry, RoleId } from '../store/types.ts'
import { STATE_ROLES } from '../store/types.ts'

export const SCREENS = ['home', 'tracking', 'officers', 'field', 'cases', 'register', 'reports', 'registers', 'alerts', 'audit', 'users', 'masters', 'cms', 'settings', 'profile'] as const
export type Screen = (typeof SCREENS)[number]

/** Screens each role can open. The super administrator sees every screen, for showcasing. */
export const SCREEN_ACCESS: Record<RoleId, Screen[]> = {
  leo: ['home', 'field', 'cases', 'register', 'reports', 'registers', 'alerts', 'profile'],
  ls: ['home', 'field', 'cases', 'reports', 'registers', 'alerts', 'profile'],
  cwc: ['home', 'field', 'cases', 'reports', 'registers', 'alerts', 'profile'],
  cci: ['home', 'field', 'cases', 'reports', 'alerts', 'profile'],
  dcpu: ['home', 'field', 'cases', 'reports', 'registers', 'alerts', 'profile'],
  nodal_education: ['home', 'cases', 'reports', 'alerts', 'profile'],
  nodal_health: ['home', 'cases', 'reports', 'alerts', 'profile'],
  nodal_social: ['home', 'cases', 'reports', 'alerts', 'profile'],
  dm: ['home', 'officers', 'cases', 'reports', 'registers', 'alerts', 'profile'],
  lc: ['home', 'tracking', 'officers', 'cases', 'reports', 'registers', 'alerts', 'audit', 'profile'],
  scps: ['home', 'officers', 'cases', 'reports', 'registers', 'alerts', 'profile'],
  cid: ['home', 'cases', 'reports', 'registers', 'alerts', 'profile'],
  admin: [...SCREENS],
}

/** The administrator's menu, in groups. It holds every main screen. */
export const ADMIN_MENU: Array<{ key: string; screens: Screen[] }> = [
  { key: 'work', screens: ['home', 'cases', 'alerts', 'officers', 'tracking'] },
  { key: 'insight', screens: ['reports', 'registers'] },
  { key: 'admin', screens: ['users', 'masters', 'cms', 'audit', 'settings'] },
]

/** The menu of the other roles: only daily screens. Everything else a role may open is reached from these, the bell or the profile menu. */
export function menuFor(role: RoleId): Screen[] {
  if (role === 'admin') return ADMIN_MENU.flatMap((group) => group.screens)
  return (['home', 'tracking', 'cases', 'officers', 'reports'] as Screen[]).filter((screen) => canOpen(role, screen))
}

/** Officers who act on cases get "My work"; those who watch or administer get "Overview". */
export function homeLabel(role: RoleId) {
  if (role === 'leo') return 'nav.fieldRescue'
  if (role === 'ls') return 'nav.enforcementQueue'
  if (role === 'cwc') return 'nav.cwcQueue'
  if (role === 'cci') return 'nav.cciDashboard'
  if (role === 'dcpu') return 'nav.sirQueue'
  if (role === 'nodal_education' || role === 'nodal_health' || role === 'nodal_social') return 'nav.schemeQueue'
  if (role === 'dm') return 'nav.longTerm'
  return ['lc', 'scps', 'admin'].includes(role) ? 'nav.overview' : 'nav.myWork'
}

export function canOpen(role: RoleId, screen: Screen) {
  return SCREEN_ACCESS[role].includes(screen)
}

/** State roles see every district; everyone else sees only the district they are posted to. */
export function dataScope(role: RoleId): 'state' | 'district' {
  return STATE_ROLES.includes(role) ? 'state' : 'district'
}

const WATCHERS: RoleId[] = ['dm', 'lc', 'scps', 'admin']
const DAILY: RoleId[] = ['leo', 'ls', 'cwc', 'cci', 'dcpu', 'nodal_education', 'nodal_health', 'nodal_social', ...WATCHERS]
/** Tracking reports, each for the officers who can act on it and for those who watch over the work. */
const TRACKING_ACCESS: Record<string, RoleId[] | undefined> = {
  work: DAILY,
  overdue: DAILY,
  week: DAILY,
  steps: ['leo', 'ls', 'cwc', 'dcpu', ...WATCHERS],
  risk: ['cwc', 'dcpu', ...WATCHERS],
  gaps: ['leo', 'ls', 'cwc', 'dcpu', 'dm', 'lc', 'admin'],
  legalTrack: ['leo', 'ls', 'cwc', 'dcpu', 'cid', 'dm', 'lc', 'admin'],
  officerWork: WATCHERS,
  scorecard: WATCHERS,
  departmentWork: ['ls', 'cwc', 'dcpu', 'nodal_education', 'nodal_health', 'nodal_social', ...WATCHERS],
  institutions: ['cwc', 'cci', 'dcpu', ...WATCHERS],
  monthly: ['ls', 'cwc', 'dcpu', ...WATCHERS],
}

/** Reports that need a screen of their own: the audit report follows the activity log, the agents report follows the registers. */
export function canSeeReport(role: RoleId, reportId: string) {
  if (reportId === 'audit') return canOpen(role, 'audit')
  if (reportId === 'middlemen') return canOpen(role, 'registers')
  if (reportId === 'visits') return ['dcpu', 'cwc', 'dm', 'lc', 'scps', 'admin'].includes(role)
  const allowed = TRACKING_ACCESS[reportId]
  if (allowed) return allowed.includes(role)
  if (reportId === 'recommendations') return ['ls', 'dcpu', 'dm', 'lc', 'scps', 'admin'].includes(role)
  return true
}

/** The screen a path belongs to, used by the route guard and the activity log. */
export function screenForPath(pathname: string): Screen | 'district' | null {
  const parts = pathname.replace(/\/+$/, '').split('/')
  if (parts[1] !== 'app') return null
  const first = parts[2] ?? ''
  if (first === '') return 'home'
  if (first === 'cases') return parts[3] === 'new' ? 'register' : 'cases'
  if (first === 'district') return 'district'
  return (SCREENS as readonly string[]).includes(first) ? (first as Screen) : null
}

/** Section of the system an activity-log line belongs to. */
export const LOG_SECTIONS = ['session', 'home', 'cases', 'field', 'search', 'reports', 'registers', 'alerts', 'audit', 'admin', 'profile'] as const
export type LogSection = (typeof LOG_SECTIONS)[number]

export function sectionOf(entry: Pick<AuditEntry, 'action' | 'summaryParams' | 'channel'>): LogSection {
  if (entry.action === 'navigate') {
    const screen = entry.summaryParams.section ?? ''
    if (screen === 'register' || screen === 'district') return screen === 'register' ? 'cases' : 'home'
    if (['masters', 'users', 'cms', 'settings', 'access'].includes(screen)) return 'admin'
    return (LOG_SECTIONS as readonly string[]).includes(screen) ? (screen as LogSection) : 'home'
  }
  if (entry.action === 'login' || entry.action === 'logout' || entry.action === 'timeout') return 'session'
  if (entry.action === 'export') return 'reports'
  if (entry.action === 'sync' || entry.channel === 'mobile') return 'field'
  if (entry.action === 'reset' || ['master', 'user', 'settings'].includes(entry.action)) return 'admin'
  return 'cases'
}
