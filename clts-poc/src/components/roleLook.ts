// One colour for each office, the same wherever the page says who does what. The name is always written beside it.

import type { RoleId } from '../store/types.ts'

export interface RoleLook {
  /** Label with the name of the office. */
  chip: string
  /** Edge of a card. */
  edge: string
}

const OTHER: RoleLook = { chip: 'bg-slate-200 text-slate-900', edge: 'border-l-slate-500' }

const LOOKS: Partial<Record<RoleId, RoleLook>> = {
  leo: { chip: 'bg-sky-100 text-sky-950', edge: 'border-l-sky-600' },
  cwc: { chip: 'bg-brand-100 text-brand-800', edge: 'border-l-brand-700' },
  cci: { chip: 'bg-orange-100 text-orange-950', edge: 'border-l-orange-500' },
  dcpu: { chip: 'bg-violet-100 text-violet-950', edge: 'border-l-violet-600' },
  ls: { chip: 'bg-rose-100 text-rose-950', edge: 'border-l-rose-600' },
  cid: { chip: 'bg-rose-100 text-rose-950', edge: 'border-l-rose-600' },
  nodal_education: { chip: 'bg-amber-100 text-amber-950', edge: 'border-l-amber-500' },
  nodal_health: { chip: 'bg-amber-100 text-amber-950', edge: 'border-l-amber-500' },
  nodal_social: { chip: 'bg-amber-100 text-amber-950', edge: 'border-l-amber-500' },
}

export const roleLook = (role: RoleId) => LOOKS[role] ?? OTHER
