import type { Settings } from './types.ts'

/** Starting values. The two one-day limits follow the 24-hour production rule; the others are for the department to confirm. */
export const DEFAULT_SETTINGS: Settings = {
  idleMinutes: 30,
  stepDays: { leo: 1, ls: 1, cwc: 15, departments: 30 },
  visitDays: 30,
  careNoteDays: 30,
  lastBackupAt: '',
}

export const SETTING_RANGE = {
  idleMinutes: [5, 120],
  stepDays: [1, 365],
  visitDays: [1, 365],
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
      ls: whole(steps.ls, base.stepDays.ls, SETTING_RANGE.stepDays),
      cwc: whole(steps.cwc, base.stepDays.cwc, SETTING_RANGE.stepDays),
      departments: whole(steps.departments, base.stepDays.departments, SETTING_RANGE.stepDays),
    },
    visitDays: whole(input.visitDays, base.visitDays, SETTING_RANGE.visitDays),
    careNoteDays: whole(input.careNoteDays, base.careNoteDays, SETTING_RANGE.careNoteDays),
    lastBackupAt: typeof input.lastBackupAt === 'string' ? input.lastBackupAt : '',
  }
}
