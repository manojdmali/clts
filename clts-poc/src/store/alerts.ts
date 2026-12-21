import type { ChildCase } from './types.ts'
import { hoursSince } from '../lib/format.ts'

export type AlertKind = 'cwc_overdue' | 'cwc_due' | 'inquiry_pending' | 'rehab_pending' | 'dbt_pending'

export interface AlertItem {
  id: string
  caseId: string
  childId: string
  kind: AlertKind
  tone: 'danger' | 'warn' | 'info'
  at: string
}

export function deriveAlerts(cases: ChildCase[], now = new Date()): AlertItem[] {
  const alerts: AlertItem[] = []
  for (const childCase of cases) {
    const hours = hoursSince(childCase.rescueDate, now)
    if (childCase.status === 'registered' || childCase.status === 'forwarded_locked') {
      const overdue = hours >= 24
      alerts.push({
        id: `${childCase.id}:${overdue ? 'cwc_overdue' : 'cwc_due'}`,
        caseId: childCase.id,
        childId: childCase.childId,
        kind: overdue ? 'cwc_overdue' : 'cwc_due',
        tone: overdue ? 'danger' : 'warn',
        at: childCase.rescueDate,
      })
    }
    if (childCase.status === 'ls_verified') {
      alerts.push({
        id: `${childCase.id}:inquiry_pending`,
        caseId: childCase.id,
        childId: childCase.childId,
        kind: 'inquiry_pending',
        tone: 'warn',
        at: childCase.producedOn || childCase.rescueDate,
      })
    }
    const rehabOpen = ['cwc_ordered', 'rehab_in_progress'].includes(childCase.status)
    if (rehabOpen && childCase.rehab.some((entry) => entry.recommended && !entry.enrolled)) {
      alerts.push({
        id: `${childCase.id}:rehab_pending`,
        caseId: childCase.id,
        childId: childCase.childId,
        kind: 'rehab_pending',
        tone: 'info',
        at: childCase.cwc?.orderDate || childCase.rescueDate,
      })
    }
    const dbtOpen = ['rehab_in_progress', 'card_issued', 'monitoring'].includes(childCase.status)
    if (dbtOpen && childCase.rehab.some((entry) => entry.enrolled && entry.dbtStatus === 'pending')) {
      alerts.push({
        id: `${childCase.id}:dbt_pending`,
        caseId: childCase.id,
        childId: childCase.childId,
        kind: 'dbt_pending',
        tone: 'warn',
        at: childCase.updatedAt,
      })
    }
  }
  return alerts.sort((a, b) => (a.tone === 'danger' ? -1 : 1) - (b.tone === 'danger' ? -1 : 1))
}
