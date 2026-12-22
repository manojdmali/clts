// One colour and icon for each time-limit group. Soft backgrounds with dark text: the group heading carries the
// colour, so a long list of late cases stays easy to read. Strong red is not used inside lists.

import { AlertTriangle, CalendarClock, CheckCircle2, Clock3, Hourglass, ListChecks } from 'lucide-react'
import type { AlertGroup } from '../store/alerts.ts'
import type { SlaGroup } from '../store/sla.ts'

export interface GroupLook {
  icon: typeof Clock3
  /** Label on one case. */
  pill: string
  /** Heading of a group, and the box on the case page. */
  head: string
  /** Left edge of a tile. */
  edge: string
  text: string
}

const RED = { pill: 'bg-red-50 text-red-800', head: 'border-red-200 bg-red-50', edge: 'border-l-red-500', text: 'text-red-800' }
const ORANGE = { pill: 'bg-orange-50 text-orange-900', head: 'border-orange-200 bg-orange-50', edge: 'border-l-orange-400', text: 'text-orange-900' }
const AMBER = { pill: 'bg-amber-50 text-amber-900', head: 'border-amber-200 bg-amber-50', edge: 'border-l-amber-300', text: 'text-amber-900' }
const BLUE = { pill: 'bg-sky-50 text-sky-900', head: 'border-sky-200 bg-sky-50', edge: 'border-l-sky-400', text: 'text-sky-900' }
const GREEN = { pill: 'bg-brand-50 text-brand-800', head: 'border-brand-100 bg-brand-50', edge: 'border-l-brand-600', text: 'text-brand-800' }
const GREY = { pill: 'bg-slate-100 text-slate-700', head: 'border-slate-200 bg-slate-100', edge: 'border-l-slate-400', text: 'text-slate-700' }

export const SLA_LOOK: Record<SlaGroup, GroupLook> = {
  long: { icon: AlertTriangle, ...RED },
  recent: { icon: Hourglass, ...ORANGE },
  soon: { icon: Clock3, ...AMBER },
  visit: { icon: CalendarClock, ...BLUE },
  ok: { icon: CheckCircle2, ...GREEN },
  closed: { icon: CheckCircle2, ...GREY },
}

export const ALERT_LOOK: Record<AlertGroup, GroupLook> = {
  long: SLA_LOOK.long,
  recent: SLA_LOOK.recent,
  now: { icon: CalendarClock, ...BLUE },
  track: { icon: ListChecks, ...GREY },
}
