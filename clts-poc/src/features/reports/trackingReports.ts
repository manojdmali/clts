// Tracking reports: who must act now, what is late, which officer and district fall behind, and what is missing.
// Every one reads the same rules as the case page and the alerts, so a report never disagrees with a screen.

import type { TFunction } from 'i18next'
import { departmentLabel, districts, institutions } from '../../data/masters.ts'
import { BANK_ACCOUNT } from '../../data/memoScan.ts'
import type { Cell, Report } from '../../lib/export.ts'
import { addDays, daysBetween, pickText, todayISO } from '../../lib/format.ts'
import { schemeById } from '../../lib/schemes.ts'
import { DOERS, officerLoads } from '../../store/alerts.ts'
import { PHASE_KEYS, casePhases } from '../../store/phases.ts'
import { finalOrderFor, sirFiled } from '../../store/records.ts'
import { SOON_DAYS, slaOf } from '../../store/sla.ts'
import { jobDone, stepNumber, STEP_OF_DUTY, turnsNow, type Turn } from '../../store/turns.ts'
import type { ChildCase, Locale, RoleId, Settings, User } from '../../store/types.ts'
import {
  DEPARTMENTS,
  DEPARTMENT_OF,
  awaitsProduction,
  careNoteDue,
  committeeDates,
  droppedOut,
  failureOpen,
  isPastDay,
  isReRescue,
  livesIn,
  needsAdmission,
  nextVisitOn,
  visitDue,
} from '../../store/workflow.ts'

export const TRACKING_IDS = ['work', 'overdue', 'week', 'steps', 'risk', 'gaps', 'legalTrack', 'officerWork', 'scorecard', 'departmentWork', 'institutions', 'monthly'] as const
export type TrackingId = (typeof TRACKING_IDS)[number]
export const isTracking = (id: string): id is TrackingId => (TRACKING_IDS as readonly string[]).includes(id)

export type Tone = 'late' | 'soon' | 'good'
export type ReportStat = { label: string; value: number; tone?: Tone }

/** A report with what the screen needs beyond the plain table. */
export interface RichReport extends Report {
  /** The child of each row, for the link to the case page. */
  caseIds?: string[]
  /** Columns that get a filter above the table. */
  pickOn?: number[]
  /** The filter an officer starts with: their own office. */
  preset?: Record<number, string>
  /** Colour of a cell, by its text. */
  tones?: Record<string, Tone>
  /** Figures above the table, counted from the rows that are shown. */
  stats?: (rows: Cell[][]) => ReportStat[]
}

/** Keeps the rows that match every chosen filter. */
export function applyPicks(report: RichReport, picks: Record<number, string>): RichReport {
  const chosen = Object.entries(picks).filter(([, value]) => value)
  if (chosen.length === 0) return report
  const keep = report.rows.map((row) => chosen.every(([column, value]) => String(row[Number(column)]) === value))
  return { ...report, rows: report.rows.filter((_, index) => keep[index]), caseIds: report.caseIds?.filter((_, index) => keep[index]) }
}

export interface TrackingInput {
  id: TrackingId
  viewer: User
  /** Children this officer may report on, after the district and period filters. */
  rows: ChildCase[]
  /** Every child, only to count beds. */
  allCases: ChildCase[]
  districtId: string
  users: User[]
  settings: Settings
  t: TFunction
  locale: Locale
}

const RECENT_DAYS = 30

export function buildTracking({ id, viewer, rows, allCases, districtId, users, settings, t, locale }: TrackingInput): RichReport {
  const today = todayISO()
  const title = t(`reports.${id}.title`)
  const col = (key: string) => t(`watch.${key}`)
  const name = (item: ChildCase) => pickText(locale, item.name, item.nameHi)
  const districtName = (key: string) => {
    const found = districts.find((item) => item.id === key)
    return found ? pickText(locale, found.name, found.nameHi) : key
  }
  const child = (item: ChildCase): Cell[] => [item.childId, name(item), districtName(item.districtId)]
  const childHead = [t('case.id'), t('case.name'), t('case.district')]
  const role = (key: RoleId) => t(`roles.${key}`)
  const people = (list: User[]) => list.map((item) => pickText(locale, item.name, item.nameHi)).join(', ') || t('sla.noOfficer')
  const officersFor = (key: RoleId, item: ChildCase) =>
    people(users.filter((user) => user.active && user.role === key && (key === 'cci' ? user.institutionId === livesIn(item) : user.districtId === item.districtId)))
  const distinct = (list: Cell[][], column: number) => new Set(list.map((row) => row[column])).size
  const count = (list: Cell[][], column: number, value: string) => list.filter((row) => row[column] === value).length
  const sum = (list: Cell[][], column: number) => list.reduce((total, row) => total + (Number(row[column]) || 0), 0)
  const isDoer = DOERS.includes(viewer.role) && viewer.role !== 'cid'

  switch (id) {
    case 'work':
    case 'overdue':
    case 'week': {
      const text = { late: col('late'), soon: t('watch.soon', { count: SOON_DAYS }), ok: col('inTime'), none: col('noLimit') }
      const stateOf = (left: number | null) => (left === null ? text.none : left < 0 ? text.late : left <= SOON_DAYS ? text.soon : text.ok)
      const keep = ({ left }: Turn) => (id === 'work' ? true : left !== null && (id === 'overdue' ? left < 0 : left >= 0 && left <= 7))
      const list = rows
        .flatMap((item) => turnsNow(item, users, settings).filter(keep).map((turn) => ({ item, turn })))
        .sort((a, b) => (a.turn.left ?? 9999) - (b.turn.left ?? 9999))
      const late = id === 'overdue'
      return {
        title,
        header: [...childHead, col('office'), col('officer'), col('job'), col('step'), col('lastDay'), late ? col('daysLate') : col('daysLeft'), ...(late ? [] : [col('state')])],
        rows: list.map(({ item, turn }) => {
          const step = STEP_OF_DUTY[turn.kind]
          return [
            ...child(item),
            role(turn.role),
            people(turn.officers),
            t(`step.do.${turn.kind}`),
            step ? stepNumber(step) : '—',
            turn.dueOn || '—',
            turn.left === null ? '—' : late ? -turn.left : turn.left,
            ...(late ? [] : [stateOf(turn.left)]),
          ]
        }),
        caseIds: list.map(({ item }) => item.id),
        pickOn: late ? [3] : [3, 9],
        preset: isDoer ? { 3: role(viewer.role) } : undefined,
        tones: { [text.late]: 'late', [text.soon]: 'soon', [text.ok]: 'good', [t('sla.noOfficer')]: 'late' },
        stats: (shown) =>
          late
            ? [
                { label: col('lateJobs'), value: shown.length, tone: 'late' },
                { label: t('reports.children'), value: distinct(shown, 0) },
                { label: col('longLate'), value: shown.filter((row) => Number(row[8]) > 30).length, tone: 'late' },
                { label: col('noOfficer'), value: count(shown, 4, t('sla.noOfficer')) },
              ]
            : [
                { label: col('jobs'), value: shown.length },
                { label: t('reports.children'), value: distinct(shown, 0) },
                ...(id === 'work' ? [{ label: text.late, value: count(shown, 9, text.late), tone: 'late' as const }] : [{ label: col('noOfficer'), value: count(shown, 4, t('sla.noOfficer')) }]),
                { label: text.soon, value: count(shown, 9, text.soon), tone: 'soon' },
              ],
      }
    }

    case 'steps': {
      const words = { done: t('phases.state.done'), now: t('phases.state.now'), later: t('phases.state.later'), none: t('phases.state.none') }
      const list = rows
        .filter((item) => item.status !== 'closed')
        .map((item) => {
          const phases = casePhases(item, settings)
          // The same late jobs as in the late work report, each under its step.
          const lateKeys = new Set(turnsNow(item, users, settings).filter((turn) => turn.left !== null && turn.left < 0).map((turn) => STEP_OF_DUTY[turn.kind]))
          const isLatePhase = (phase: (typeof phases)[number]) => lateKeys.has(phase.key)
          // The legal work runs beside the rest, so it does not say how far the child has come.
          const at = phases.find((phase) => phase.state === 'now' && phase.key !== 'legal')
          return { item, phases, at, late: phases.filter(isLatePhase).length, isLatePhase }
        })
        .sort((a, b) => b.late - a.late || a.item.rescueDate.localeCompare(b.item.rescueDate))
      const label = (key: Parameters<typeof stepNumber>[0]) => `${stepNumber(key)}. ${t(`phases.short.${key}`)}`
      return {
        title,
        header: [...childHead, col('nowAt'), ...PHASE_KEYS.map(label), col('lateSteps')],
        rows: list.map(({ item, phases, at, late, isLatePhase }) => [
          ...child(item),
          at ? label(at.key) : '—',
          ...phases.map((phase) => (isLatePhase(phase) ? col('late') : words[phase.state])),
          late,
        ]),
        caseIds: list.map(({ item }) => item.id),
        pickOn: [3],
        tones: { [col('late')]: 'late', [words.now]: 'soon', [words.done]: 'good' },
        stats: (shown) => [
          { label: col('openChildren'), value: shown.length },
          { label: col('withLateStep'), value: shown.filter((row) => Number(row.at(-1)) > 0).length, tone: 'late' },
          { label: col('beforeOrder'), value: shown.filter((row) => row[10] !== words.done).length },
          { label: t('phases.short.longterm'), value: count(shown, 3, label('longterm')), tone: 'good' },
        ],
      }
    }

    case 'risk': {
      const list = rows
        .filter((item) => item.status !== 'closed')
        .flatMap((item) => {
          const last = item.followUps[0]
          const next = nextVisitOn(item, settings)
          const lastNote = [...item.cciNotes].sort((a, b) => b.date.localeCompare(a.date))[0]
          const found: Array<{ reason: string; since: string; office: RoleId }> = []
          if (last?.livingWith === 'not_found') found.push({ reason: 'notFound', since: last.date, office: 'dcpu' })
          if (isPastDay(item)) found.push({ reason: 'notProduced', since: item.rescueDate, office: ['draft', 'registered'].includes(item.status) ? 'leo' : 'cwc' })
          if (isReRescue(item)) found.push({ reason: failureOpen(item) ? 'againOpen' : 'again', since: item.rescueDate, office: 'dcpu' })
          if (droppedOut(item)) found.push({ reason: 'dropout', since: last?.date ?? '', office: 'dcpu' })
          if (livesIn(item) && lastNote?.attendance === 'absent') found.push({ reason: 'absent', since: lastNote.date, office: 'cci' })
          if (visitDue(item, settings) && next && next < today) found.push({ reason: 'visitMissed', since: next, office: 'dcpu' })
          if (careNoteDue(item, settings)) found.push({ reason: 'noCare', since: lastNote?.date || item.admission?.date || item.cwc?.orderDate || item.producedOn, office: 'cci' })
          return found.map((entry) => ({ item, ...entry }))
        })
        .sort((a, b) => (a.since || '9999').localeCompare(b.since || '9999'))
      return {
        title,
        header: [...childHead, col('reason'), col('since'), t('reports.days'), col('office'), col('officer'), t('table.stage')],
        rows: list.map(({ item, reason, since, office }) => [
          ...child(item),
          col(`risk.${reason}`),
          since || '—',
          since ? Math.max(0, daysBetween(since, today)) : '—',
          role(office),
          officersFor(office, item),
          t(`status.${item.status}`),
        ]),
        caseIds: list.map(({ item }) => item.id),
        pickOn: [3, 6],
        tones: { [col('risk.notFound')]: 'late', [col('risk.notProduced')]: 'late', [col('risk.dropout')]: 'late', [col('risk.againOpen')]: 'late', [t('sla.noOfficer')]: 'late' },
        stats: (shown) => [
          { label: col('needAttention'), value: distinct(shown, 0), tone: 'late' },
          { label: col('risk.notProduced'), value: count(shown, 3, col('risk.notProduced')) },
          { label: col('risk.dropout'), value: count(shown, 3, col('risk.dropout')) },
          { label: col('risk.visitMissed'), value: count(shown, 3, col('risk.visitMissed')) },
        ],
      }
    }

    case 'gaps': {
      const sent = (item: ChildCase) => !['draft', 'registered'].includes(item.status)
      const checks: Array<[string, (item: ChildCase) => boolean]> = [
        ['photo', (item) => !item.photoDataUrl && !item.photoFileName && item.profile.photoReason !== 'refused'],
        ['birth', (item) => !item.dob],
        ['aadhaar', (item) => !item.aadhaarLast4],
        ['category', (item) => !item.caste || item.caste === 'unknown'],
        ['education', (item) => item.profile.education === 'not_specified'],
        ['guardian', (item) => !item.guardianName.trim()],
        ['phone', (item) => !item.guardianPhone && !item.profile.noPhone],
        ...(BANK_ACCOUNT ? ([['bank', (item) => !item.bankAccount]] as Array<[string, (item: ChildCase) => boolean]>) : []),
        ['address', (item) => !item.profile.village.trim()],
        ['employer', (item) => !item.employerName.trim()],
        ['fir', (item) => sent(item) && !item.firNo],
      ]
      const list = rows
        .filter((item) => item.status !== 'closed')
        .map((item) => ({ item, missing: checks.filter(([, test]) => test(item)).map(([key]) => key) }))
        .filter((entry) => entry.missing.length > 0)
        .sort((a, b) => b.missing.length - a.missing.length || b.item.rescueDate.localeCompare(a.item.rescueDate))
      const state = (item: ChildCase) => (item.locked ? col('locked') : col('open'))
      return {
        title,
        header: [...childHead, t('case.rescueDate'), col('missingCount'), col('missing'), col('complete'), col('record')],
        rows: list.map(({ item, missing }) => [
          ...child(item),
          item.rescueDate || '—',
          missing.length,
          missing.map((key) => col(`gap.${key}`)).join(', '),
          `${Math.round(((checks.length - missing.length) / checks.length) * 100)}%`,
          state(item),
        ]),
        caseIds: list.map(({ item }) => item.id),
        pickOn: [7],
        stats: (shown) => {
          const without = (key: string) => shown.filter((row) => String(row[5]).split(', ').includes(col(`gap.${key}`))).length
          return [
            { label: col('incomplete'), value: shown.length },
            { label: col('noPhoto'), value: without('photo') },
            ...(BANK_ACCOUNT ? [{ label: col('noBank'), value: without('bank'), tone: 'soon' as const }] : []),
            { label: col('noFir'), value: without('fir'), tone: 'late' },
          ]
        },
      }
    }

    case 'legalTrack': {
      const jobs = ['fir', 'legal', 'compensation', 'relief'] as const
      const list = rows
        .filter((item) => !['draft', 'registered'].includes(item.status))
        .map((item) => ({ item, open: jobs.filter((job) => !jobDone(item, job)) }))
        .filter((entry) => entry.open.length > 0)
        .sort((a, b) => Number(Boolean(a.item.firNo)) - Number(Boolean(b.item.firNo)) || a.item.rescueDate.localeCompare(b.item.rescueDate))
      const notFiled = col('firNone')
      return {
        title,
        header: [...childHead, t('case.employer'), t('case.fir'), t('reports.daysOpen'), t('prosecution.title'), t('compStatus.title'), col('wagesDue'), col('package'), col('openLegal'), t('table.stage')],
        rows: list.map(({ item, open }) => [
          ...child(item),
          item.employerName || '—',
          item.firNo || notFiled,
          Math.max(0, daysBetween(item.rescueDate, today)),
          t(`prosecution.${item.prosecutionStage}`),
          t(`compStatus.${item.compensationStatus}`),
          Math.max(0, item.relief.wagesClaimed - item.relief.wagesCollected),
          t(item.relief.packageProvided ? 'common.yes' : 'common.no'),
          open.length,
          t(`status.${item.status}`),
        ]),
        caseIds: list.map(({ item }) => item.id),
        pickOn: [6, 7],
        tones: { [notFiled]: 'late' },
        stats: (shown) => [
          { label: col('legalOpen'), value: shown.length },
          { label: col('noFir'), value: count(shown, 4, notFiled), tone: 'late' },
          { label: col('compOpen'), value: shown.filter((row) => row[7] !== t('compStatus.paid')).length, tone: 'soon' },
          { label: col('wagesDue'), value: sum(shown, 8) },
        ],
      }
    }

    case 'officerWork': {
      const from = addDays(today, -RECENT_DAYS)
      const lines = rows.flatMap((item) => item.workLog)
      const list = officerLoads(viewer, users, rows, settings)
        .filter(({ officer }) => !districtId || officer.districtId === districtId || !officer.districtId)
        .map((load) => {
          const own = lines.filter((line) => line.userId === load.officer.id).map((line) => line.at.slice(0, 10))
          return { ...load, recent: own.filter((day) => day >= from).length, last: own.sort().at(-1) ?? '' }
        })
      const words = { late: col('hasLate'), work: col('hasWork'), free: col('noWork') }
      return {
        title,
        header: [col('officer'), col('office'), t('case.district'), col('waiting'), col('lateChildren'), t('watch.entries', { count: RECENT_DAYS }), col('lastEntry'), col('state')],
        rows: list.map(({ officer, work, late, recent, last }) => [
          pickText(locale, officer.name, officer.nameHi),
          role(officer.role),
          officer.districtId ? districtName(officer.districtId) : t('access.scope_state'),
          work,
          late,
          recent,
          last || '—',
          late ? words.late : work ? words.work : words.free,
        ]),
        pickOn: [1, 7],
        tones: { [words.late]: 'late', [words.work]: 'soon', [words.free]: 'good' },
        stats: (shown) => [
          { label: t('reports.officers'), value: shown.length },
          { label: words.late, value: count(shown, 7, words.late), tone: 'late' },
          { label: col('waitingNoEntry'), value: shown.filter((row) => Number(row[3]) > 0 && Number(row[5]) === 0).length, tone: 'soon' },
          { label: words.free, value: count(shown, 7, words.free) },
        ],
      }
    }

    case 'scorecard': {
      const percent = (good: number, all: number) => (all ? `${Math.round((good / all) * 100)}%` : '—')
      const list = [...new Set(rows.map((item) => item.districtId))]
        .map((key) => {
          const mine = rows.filter((item) => item.districtId === key)
          const open = mine.filter((item) => item.status !== 'closed')
          // Only children whose day has come count, so a rescue of this morning does not lower the figure.
          const produced = mine.filter((item) => item.producedOn || isPastDay(item))
          const ordered = mine.filter((item) => {
            const last = committeeDates(item, settings)?.order
            return last && (item.cwc?.orderDate || last < today)
          })
          return {
            key,
            children: mine.length,
            open: open.length,
            late: open.filter((item) => slaOf(item, settings).state === 'late').length,
            produced: percent(produced.filter((item) => item.producedOn && daysBetween(item.rescueDate, item.producedOn) <= 1).length, produced.length),
            sir: open.filter((item) => item.status === 'ls_verified' && !sirFiled(item.sir) && (committeeDates(item, settings)?.report ?? '9999') < today).length,
            ordered: percent(ordered.filter((item) => item.cwc?.orderDate && item.cwc.orderDate <= (committeeDates(item, settings)?.order ?? '')).length, ordered.length),
            visits: open.filter((item) => visitDue(item, settings)).length,
            noFir: open.filter((item) => !['draft', 'registered'].includes(item.status) && !item.firNo).length,
            closed: mine.length - open.length,
          }
        })
        .sort((a, b) => b.late - a.late || b.open - a.open || districtName(a.key).localeCompare(districtName(b.key)))
      const words = { late: col('needsPush'), ok: col('onTrack') }
      return {
        title,
        header: [t('case.district'), t('reports.children'), col('openChildren'), col('pastLimit'), col('produced24'), col('sirLate'), t('watch.orderMonths', { count: settings.orderMonths }), col('visitsDue'), col('noFir'), t('status.closed'), col('state')],
        rows: list.map((item) => [districtName(item.key), item.children, item.open, item.late, item.produced, item.sir, item.ordered, item.visits, item.noFir, item.closed, item.late ? words.late : words.ok]),
        pickOn: [10],
        tones: { [words.late]: 'late', [words.ok]: 'good' },
        stats: (shown) => [
          { label: col('districts'), value: shown.length },
          { label: col('openChildren'), value: sum(shown, 2) },
          { label: col('pastLimit'), value: sum(shown, 3), tone: 'late' },
          { label: words.late, value: count(shown, 10, words.late), tone: 'soon' },
        ],
      }
    }

    case 'departmentWork': {
      const own = DEPARTMENT_OF[viewer.role]
      const list = [...new Set(rows.map((item) => item.districtId))]
        .flatMap((key) =>
          (own ? [own] : DEPARTMENTS).map((department) => {
            const mine = rows
              .filter((item) => item.districtId === key && item.cwc && item.status !== 'closed')
              .flatMap((item) => item.rehab.filter((entry) => entry.recommended && schemeById(entry.schemeId)?.department === department).map((entry) => ({ item, entry })))
            const waiting = mine.filter(({ entry }) => !entry.enrolled && !entry.completed)
            const post = (Object.keys(DEPARTMENT_OF) as RoleId[]).find((item) => DEPARTMENT_OF[item] === department)
            return {
              key,
              department,
              officers: people(users.filter((user) => user.active && user.role === post && user.districtId === key)),
              total: mine.length,
              waiting: waiting.length,
              underway: mine.filter(({ entry }) => entry.enrolled && !entry.completed).length,
              given: mine.filter(({ entry }) => entry.completed).length,
              longest: Math.max(0, ...waiting.map(({ item }) => (item.cwc?.orderDate ? daysBetween(item.cwc.orderDate, today) : 0))),
            }
          }),
        )
        .filter((item) => item.total > 0)
        .sort((a, b) => b.waiting - a.waiting || b.longest - a.longest)
      return {
        title,
        header: [t('case.district'), t('reports.department'), col('officer'), col('suggested'), col('notStarted'), col('underWay'), col('given'), col('longestWait')],
        rows: list.map((item) => [districtName(item.key), departmentLabel(item.department, locale), item.officers, item.total, item.waiting, item.underway, item.given, item.waiting ? item.longest : '—']),
        pickOn: own ? undefined : [1],
        tones: { [t('sla.noOfficer')]: 'late' },
        stats: (shown) => [
          { label: col('suggested'), value: sum(shown, 3) },
          { label: col('notStarted'), value: sum(shown, 4), tone: 'late' },
          { label: col('underWay'), value: sum(shown, 5), tone: 'soon' },
          { label: col('given'), value: sum(shown, 6), tone: 'good' },
        ],
      }
    }

    case 'institutions': {
      const list = institutions
        .filter((home) => (viewer.role === 'cci' ? home.id === viewer.institutionId : !districtId || home.districtId === districtId))
        .map((home) => {
          // Beds are counted for every child living there, also those of another district.
          const living = allCases.filter((item) => item.status !== 'closed' && livesIn(item) === home.id)
          return {
            home,
            living: living.length,
            arriving: living.filter(needsAdmission).length,
            care: living.filter((item) => careNoteDue(item, settings)).length,
          }
        })
        .sort((a, b) => b.living / (b.home.capacity || 1) - a.living / (a.home.capacity || 1) || b.living - a.living || a.home.name.localeCompare(b.home.name))
      const words = { full: col('full'), action: col('careNeeded'), ok: col('inOrder'), empty: col('emptyHome') }
      return {
        title,
        header: [t('cwc.institution'), t('case.district'), col('beds'), col('living'), col('freeBeds'), col('used'), col('notAdmitted'), col('careDue'), col('state')],
        rows: list.map(({ home, living, arriving, care }) => [
          pickText(locale, home.name, home.nameHi),
          districtName(home.districtId),
          home.capacity,
          living,
          Math.max(0, home.capacity - living),
          home.capacity ? `${Math.round((living / home.capacity) * 100)}%` : '—',
          arriving,
          care,
          living > 0 && living >= home.capacity ? words.full : arriving + care > 0 ? words.action : living ? words.ok : words.empty,
        ]),
        pickOn: viewer.role === 'cci' ? undefined : [8],
        tones: { [words.full]: 'late', [words.action]: 'soon', [words.ok]: 'good' },
        stats: (shown) => [
          { label: col('homes'), value: shown.length },
          { label: col('living'), value: sum(shown, 3) },
          { label: col('freeBeds'), value: sum(shown, 4), tone: 'good' },
          { label: col('careDue'), value: sum(shown, 7), tone: 'soon' },
        ],
      }
    }

    case 'monthly': {
      const month = (date: string | undefined) => (date ?? '').slice(0, 7)
      const dates = {
        rescued: (item: ChildCase) => month(item.rescueDate),
        produced: (item: ChildCase) => month(item.producedOn),
        ordered: (item: ChildCase) => month(item.cwc?.orderDate),
        card: (item: ChildCase) => (item.cwc?.cardApproved ? month(item.cwc.cardDate) : ''),
        closed: (item: ChildCase) => month(item.closure?.date),
      }
      const months = [...new Set(rows.flatMap((item) => Object.values(dates).map((read) => read(item))))].filter(Boolean).sort().reverse()
      const home = (item: ChildCase) => (item.cwc?.finalOrderType ?? (item.cwc ? finalOrderFor(item.cwc.placement) : '')) === 'restored_family'
      return {
        title,
        header: [col('month'), t('reports.rescued'), col('producedCount'), col('orderCount'), col('homeCount'), t('dash.cards'), t('status.closed'), col('stillOpen'), col('neverProduced')],
        rows: months.map((key) => {
          const during = (read: (item: ChildCase) => string) => rows.filter((item) => read(item) === key)
          const rescued = during(dates.rescued)
          return [
            key,
            rescued.length,
            during(dates.produced).length,
            during(dates.ordered).length,
            during(dates.ordered).filter(home).length,
            during(dates.card).length,
            during(dates.closed).length,
            rescued.filter((item) => item.status !== 'closed').length,
            rescued.filter(awaitsProduction).length,
          ]
        }),
        stats: (shown) => [
          { label: t('reports.rescued'), value: sum(shown, 1) },
          { label: col('orderCount'), value: sum(shown, 3) },
          { label: t('dash.cards'), value: sum(shown, 5), tone: 'good' },
          { label: t('status.closed'), value: sum(shown, 6) },
        ],
      }
    }
  }
}
