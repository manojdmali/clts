import { seedUsers } from '../data/masters.ts'
import type { RoleId, User } from '../store/types.ts'

/** Demo tools (the account switcher and "Restore records"). Build with VITE_DEMO_MODE=off to hide them. */
export const DEMO_MODE = import.meta.env.VITE_DEMO_MODE !== 'off'

let nextPath = ''

/** In the demo, the next officer opens this page instead of their own first screen. */
export const stayOnPage = (path: string) => {
  nextPath = path
}

export function takeNextPath() {
  const path = nextPath
  nextPath = ''
  return path || '/app'
}

/** Sample accounts offered on the sign-in pages: active, and still on the password they were shipped with. Sample officers and accounts added later are never listed. */
export function demoAccounts(users: User[]) {
  return users.filter((user) => user.active && !user.sample && seedUsers.some((seed) => seed.id === user.id && seed.username === user.username && seed.password === user.password))
}

/** The officers who handle one child, in the order they act: from registration to the ID card and follow-up. */
const JOURNEY_ROLES: RoleId[] = ['leo', 'ls', 'cwc', 'nodal_education', 'nodal_health', 'nodal_social', 'cci', 'dcpu']
const JOURNEY_DISTRICT = 'gaya'

/** The short lists for switching officer. The many sample officers stay under Users; one is listed only while signed in. */
export function switchAccounts(users: User[], current?: User | null) {
  const listed = users.filter((item) => item.active && (!item.sample || item.id === current?.id))
  const onJourney = (item: User) => item.districtId === JOURNEY_DISTRICT && JOURNEY_ROLES.includes(item.role)
  return {
    journey: listed.filter(onJourney).sort((a, b) => JOURNEY_ROLES.indexOf(a.role) - JOURNEY_ROLES.indexOf(b.role)),
    others: listed.filter((item) => !onJourney(item)),
  }
}
