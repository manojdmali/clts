// Who sees which screen, report and data. One place, read by the menu, the route guard,
// the reports catalogue, the activity log and the "Who sees what" page.

import type { AuditEntry, RoleId } from '../store/types.ts'
import { STATE_ROLES } from '../store/types.ts'

export const SCREENS = ['home', 'field', 'cases', 'register', 'search', 'reports', 'registers', 'alerts', 'audit', 'masters', 'access', 'profile'] as const
export type Screen = (typeof SCREENS)[number]

/** Screens each role can open. The super administrator sees every screen, for showcasing. */
export const SCREEN_ACCESS: Record<RoleId, Screen[]> = {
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
  admin: [...SCREENS],
}

export function canOpen(role: RoleId, screen: Screen) {
  return SCREEN_ACCESS[role].includes(screen)
}

/** State roles see every district; everyone else sees only the district they are posted to. */
export function dataScope(role: RoleId): 'state' | 'district' {
  return STATE_ROLES.includes(role) ? 'state' : 'district'
}

/** Reports that need a screen of their own: the audit report follows the activity log, the agents report follows the registers. */
export function canSeeReport(role: RoleId, reportId: string) {
  if (reportId === 'audit') return canOpen(role, 'audit')
  if (reportId === 'middlemen') return canOpen(role, 'registers')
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
    if (screen === 'masters' || screen === 'access') return 'admin'
    return (LOG_SECTIONS as readonly string[]).includes(screen) ? (screen as LogSection) : 'home'
  }
  if (entry.action === 'login' || entry.action === 'logout' || entry.action === 'timeout') return 'session'
  if (entry.action === 'export') return 'reports'
  if (entry.action === 'sync' || entry.channel === 'mobile') return 'field'
  if (entry.action === 'reset' || entry.action === 'master') return 'admin'
  return 'cases'
}
