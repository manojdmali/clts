import type { Settings } from './types.ts'

/**
 * Starting values. The two one-day limits follow the 24-hour production rule. The investigation report (15 days) and
 * the final order (4 months) follow section 36 of the Juvenile Justice Act and can only be made stricter.
 * The others, with the follow-up schedule, are for the department to confirm.
 */
export const DEFAULT_SETTINGS: Settings = {
  idleMinutes: 30,
  stepDays: { leo: 1, cwc: 15, departments: 30 },
  orderMonths: 4,
  visitDays: 30,
  visitDaysLater: 90,
  careNoteDays: 1,
  lastBackupAt: '',
}

export const SETTING_RANGE = {
  idleMinutes: [5, 120],
  stepDays: [1, 365],
  reportDays: [1, 15],
  orderMonths: [1, 4],
  visitDays: [1, 365],
  visitDaysLater: [1, 365],
  careNoteDays: [1, 365],
} as const

function whole(value: unknown, fallback: number, [min, max]: readonly [number, number]) {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max ? value : fallback
}

/** Reads saved settings; anything missing or out of range falls back to the starting value. */
export function readSettings(raw: unknown): Settings {
  const input = (raw && typeof raw === 'object' ? raw : {}) as Partial<Settings>
  const base = DEFAULT_SETTINGS
  const steps = (input.stepDays ?? {}) as Partial<Settings['stepDays']>
  return {
    idleMinutes: whole(input.idleMinutes, base.idleMinutes, SETTING_RANGE.idleMinutes),
    stepDays: {
      leo: whole(steps.leo, base.stepDays.leo, SETTING_RANGE.stepDays),
      cwc: whole(steps.cwc, base.stepDays.cwc, SETTING_RANGE.reportDays),
      departments: whole(steps.departments, base.stepDays.departments, SETTING_RANGE.stepDays),
    },
    orderMonths: whole(input.orderMonths, base.orderMonths, SETTING_RANGE.orderMonths),
    visitDays: whole(input.visitDays, base.visitDays, SETTING_RANGE.visitDays),
    visitDaysLater: whole(input.visitDaysLater, base.visitDaysLater, SETTING_RANGE.visitDaysLater),
    // 30 was the earlier demo default. Daily attendance is the starting rule now.
    careNoteDays: input.careNoteDays === 30 ? 1 : whole(input.careNoteDays, base.careNoteDays, SETTING_RANGE.careNoteDays),
    lastBackupAt: typeof input.lastBackupAt === 'string' ? input.lastBackupAt : '',
  }
}
