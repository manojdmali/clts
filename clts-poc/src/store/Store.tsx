import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import i18n from '../i18n/index.ts'
import { STORAGE_KEY, freshState, loadState, parsePersisted, readRaw, readSession, saveSession, saveState, sessionKeyOf } from './storage.ts'
import { hydrateCase } from './hydrate.ts'
import { DEMO_MODE } from '../lib/demo.ts'
import { mergeRehab, nextChildId, patchCase, requireUser, withAudit } from './caseMutations.ts'
import type {
  AuditAction,
  Channel,
  ChildCase,
  ClosureReason,
  CompensationStatus,
  ProsecutionStage,
  CciNote,
  CaseTransfer,
  CwcOrder,
  LegalEvent,
  Locale,
  Persisted,
  QueuedRescue,
  RehabEntry,
  FollowUpVisit,
  RecommendTo,
  Settings,
  User,
} from './types.ts'
import { dataScope } from '../app/access.ts'
import { districtById } from '../data/masters.ts'
import { readSettings } from './settings.ts'
import { todayISO } from '../lib/format.ts'
import { canAnswer, canCwc, canForward, canRecommend, canReintegration, canAddCciNote, registrationReady } from './workflow.ts'
import { COMPENSATION_SCHEME, blankProduction, blankProfile, blankRelief, blankSir } from './records.ts'

export interface Flash {
  key: string
  tone: 'ok' | 'warn'
}

interface NewCaseInput {
  draft: boolean
  /** Also send the finished registration to the labour superintendent. */
  send?: boolean
  fields: Omit<
    ChildCase,
    | 'id'
    | 'childId'
    | 'status'
    | 'locked'
    | 'returnReason'
    | 'capturedAt'
    | 'prosecutionStage'
    | 'compensationStatus'
    | 'closure'
    | 'legalEvents'
    | 'cwc'
    | 'rehab'
    | 'cciNotes'
    | 'followUps'
    | 'recommendations'
    | 'demoLead'
    | 'createdBy'
    | 'updatedAt'
    | 'statusSince'
    | 'compensationNotice'
    | 'relief'
    | 'production'
    | 'sir'
  >
}

/** Case records added from the earlier CLTS that are saved as one block from their own panel. */
export type RecordSection = 'relief' | 'production' | 'sir'

interface StoreValue {
  /** Which front end this provider serves: the web portal or the CLTS Field mobile app. */
  channel: Channel
  locale: Locale
  user: User | null
  cases: ChildCase[]
  audit: Persisted['audit']
  seenAlerts: string[]
  fieldQueue: QueuedRescue[]
  flash: Flash | null
  users: User[]
  settings: Settings
  setLocale: (locale: Locale) => void
  login: (username: string, password: string) => boolean
  loginAs: (userId: string) => void
  /** The account, active or not. Null when the name or password does not match. */
  checkCredentials: (username: string, password: string) => User | null
  /** Adds an account, or saves changes to one. Returns the reason when it is refused. */
  saveUser: (account: User) => UserProblem | null
  setUserActive: (userId: string, active: boolean) => UserProblem | null
  /** The administrator gives a temporary password; the officer is asked to change it. */
  resetPassword: (userId: string, password: string) => boolean
  /** An officer changes their own phone number. */
  savePhone: (phone: string) => boolean
  /** An officer changes their own password; false when the present one is wrong. */
  changePassword: (current: string, next: string) => boolean
  saveSettings: (settings: Settings) => void
  /** Notes when a backup file was made. */
  logBackup: () => void
  /** Replaces the records with those of a backup file. The person who restores it stays signed in. */
  restoreBackup: (backup: Persisted) => boolean
  logout: (reason?: 'timeout') => void
  resetDemo: () => void
  clearFlash: () => void
  saveCase: (input: NewCaseInput, existingId?: string) => ChildCase | null
  forwardCase: (id: string) => boolean
  returnCase: (id: string, reason: string) => boolean
  verifyCase: (id: string) => boolean
  passCwcOrder: (id: string, order: Omit<CwcOrder, 'cardApproved'>) => boolean
  /** Hands the case to another district's committee, which then makes its own inquiry and order. */
  transferCase: (id: string, transfer: Omit<CaseTransfer, 'fromDistrictId' | 'byUserId'>) => boolean
  approveCard: (id: string) => boolean
  saveRehab: (id: string, rehab: RehabEntry[]) => boolean
  addCciNote: (id: string, note: Omit<CciNote, 'id'>) => boolean
  addLegalEvent: (id: string, event: Omit<LegalEvent, 'id'>) => boolean
  /** Adds one follow-up visit. Earlier visits are never changed. */
  addVisit: (id: string, visit: Omit<FollowUpVisit, 'id' | 'byUserId'>) => boolean
  recommend: (id: string, to: RecommendTo, text: string) => boolean
  answerRecommendation: (id: string, recommendationId: string, text: string) => boolean
  closeCase: (id: string, reason: ClosureReason, note: string) => boolean
  setProsecution: (id: string, stage: ProsecutionStage) => boolean
  /** The one compensation record: status, amount and notice. The labour scheme and the relief reports follow it. */
  setCompensation: (id: string, status: CompensationStatus, amount: number, notice: ChildCase['compensationNotice']) => boolean
  /** Saves the relief (labour department), production (committee) or SIR block of a case. */
  saveRecord: <K extends RecordSection>(id: string, section: K, value: ChildCase[K], producedOn?: string) => boolean
  /** Sections and other laws applied, updated as the police add them. */
  saveLaw: (id: string, lawSections: string, otherLaws: string) => boolean
  queueRescue: (item: Omit<QueuedRescue, 'id' | 'capturedAt'>) => void
  discardQueued: (id: string) => void
  /** Turns every queued capture into a draft case. Returns the new Child IDs. */
  syncQueue: () => string[]
  markAlertSeen: (id: string) => void
  logView: (id: string) => void
  logExport: (what: string) => void
  /** The administrator opens the phone app as this officer. Written to the activity log under the administrator's name. */
  openPhoneAs: (userId: string) => void
  /** Records that the signed-in officer opened a section (screen) of the system. */
  logSection: (section: string) => void
  /** Records an add, edit, delete or restore on master data. */
  logMaster: (op: 'add' | 'edit' | 'delete' | 'restore', table: string, name: string) => void
}

export type UserProblem = 'username' | 'taken' | 'own' | 'lastAdmin' | 'district' | 'institution' | 'notAllowed'

const StoreContext = createContext<StoreValue | null>(null)

/** At least one administrator must always be able to sign in. */
function losesLastAdmin(users: User[], next: User) {
  const others = users.some((item) => item.id !== next.id && item.role === 'admin' && item.active)
  return !others && !(next.role === 'admin' && next.active)
}

function boot(channel: Channel): Persisted {
  const loaded = loadState(channel)
  return { ...loaded, cases: loaded.cases.map((item) => hydrateCase(item)) }
}

const FIR_TITLE = 'FIR registered'

/** Keeps the FIR entry in the legal record in step with the FIR number on the registration. */
function firRecord(
  before: Pick<ChildCase, 'firNo' | 'prosecutionStage' | 'legalEvents'>,
  fields: NewCaseInput['fields'],
): Pick<ChildCase, 'prosecutionStage' | 'legalEvents'> {
  const { firNo } = fields
  const entry = before.legalEvents.find((event) => event.title === FIR_TITLE)
  if (firNo === before.firNo && (entry || !firNo)) {
    return {
      prosecutionStage: before.prosecutionStage,
      legalEvents: before.legalEvents.map((event) => (event === entry ? { ...event, fileName: fields.firFileName } : event)),
    }
  }
  if (!firNo) {
    return {
      prosecutionStage: before.prosecutionStage === 'fir' ? 'not_started' : before.prosecutionStage,
      legalEvents: before.legalEvents.filter((event) => event !== entry),
    }
  }
  const next: LegalEvent = {
    id: entry?.id ?? `le-${crypto.randomUUID()}`,
    date: entry?.date ?? (fields.rescueDate || todayISO()),
    title: FIR_TITLE,
    titleHi: 'प्राथमिकी दर्ज',
    detail: firNo,
    detailHi: firNo,
    actId: fields.acts[0] ?? 'clpra',
    fileName: fields.firFileName,
  }
  return {
    prosecutionStage: before.prosecutionStage === 'not_started' ? 'fir' : before.prosecutionStage,
    legalEvents: entry ? before.legalEvents.map((event) => (event === entry ? next : event)) : [next, ...before.legalEvents],
  }
}

export function StoreProvider({ children, channel = 'web' }: { children: ReactNode; channel?: Channel }) {
  const [state, setState] = useState<Persisted>(() => boot(channel))
  const [flash, setFlash] = useState<Flash | null>(null)

  // The newest state of this tab, and the text of the records it last read or saved.
  const live = useRef(state)
  const lastRaw = useRef<string | null>(null)

  const show = useCallback((next: Persisted) => {
    live.current = next
    setState(next)
  }, [])

  /** Takes over what another tab has saved since, if anything. The sign-in is not part of the records. */
  const newest = useCallback((): Persisted => {
    const raw = readRaw()
    if (raw === null || raw === lastRaw.current) return live.current
    const incoming = parsePersisted(raw)
    if (!incoming) return live.current
    lastRaw.current = raw
    return { ...incoming, session: live.current.session }
  }, [])

  /** Every change starts from the newest records and is saved at once, so open tabs cannot undo each other. */
  const apply = useCallback(
    (recipe: (current: Persisted) => Persisted) => {
      const before = newest()
      const next = recipe(before)
      if (next.session !== before.session) saveSession(channel, next.session)
      const raw = saveState(next)
      if (raw !== null) lastRaw.current = raw
      show(next)
      return raw !== null
    },
    [channel, newest, show],
  )

  // The starting records, or records brought up to date on opening, are saved once.
  useEffect(() => {
    if (lastRaw.current === null) lastRaw.current = saveState(live.current)
  }, [])

  useEffect(() => {
    void i18n.changeLanguage(state.locale)
    document.documentElement.lang = state.locale === 'hi' ? 'hi' : 'en'
  }, [state.locale])

  // Live sync: a change saved by the portal or the mobile app in another tab arrives here at once.
  // Always read what is saved now, not what the event carries: by the time it arrives it may be out of date.
  useEffect(() => {
    const catchUp = () => {
      const records = newest()
      const session = readSession(channel)
      const same = session?.userId === records.session?.userId && session?.startedAt === records.session?.startedAt
      if (records !== live.current || !same) show(same ? records : { ...records, session })
    }
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === STORAGE_KEY || event.key === sessionKeyOf(channel)) catchUp()
    }
    // A page brought back by the Back button, or a tab the browser had put to sleep, may have missed changes.
    const onVisible = () => {
      if (!document.hidden) catchUp()
    }
    window.addEventListener('storage', onStorage)
    window.addEventListener('pageshow', catchUp)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.removeEventListener('storage', onStorage)
      window.removeEventListener('pageshow', catchUp)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [channel, newest, show])

  useEffect(() => {
    if (!flash) return
    const timer = window.setTimeout(() => setFlash(null), 4000)
    return () => window.clearTimeout(timer)
  }, [flash])

  const api = useMemo<StoreValue>(() => {
    const user = requireUser(state)

    const commit = (recipe: (current: Persisted) => Persisted, notice?: Flash) => {
      const saved = apply(recipe)
      if (!saved) setFlash({ key: 'flash.notSaved', tone: 'warn' })
      else if (notice) setFlash(notice)
    }

    /** One person, one browser: in the demo the phone app follows a change of officer made in the portal. */
    const phoneFollows = (userId: string) => {
      if (DEMO_MODE && channel === 'web') saveSession('mobile', newSession(userId))
    }

    const audit = (
      current: Persisted,
      actor: User,
      action: AuditAction,
      summaryKey: string,
      params: Record<string, string>,
      entityId = '',
    ) => withAudit(current, actor, action, summaryKey, params, entityId, channel)

    const users = state.users
    const isAdmin = user?.role === 'admin'
    const putUser = (current: Persisted, account: User): Persisted => ({
      ...current,
      users: current.users.some((item) => item.id === account.id) ? current.users.map((item) => (item.id === account.id ? account : item)) : [...current.users, account],
    })
    const match = (username: string, password: string) =>
      users.find((item) => item.username.toLowerCase() === username.trim().toLowerCase() && Boolean(item.password) && item.password === password) ?? null

    return {
      channel,
      locale: state.locale,
      user,
      cases: state.cases,
      audit: state.audit,
      seenAlerts: state.seenAlerts,
      fieldQueue: state.fieldQueue,
      flash,
      users,
      settings: state.settings,
      setLocale: (locale) => commit((current) => ({ ...current, locale })),
      clearFlash: () => setFlash(null),
      checkCredentials: match,
      saveUser: (account) => {
        if (!user || !isAdmin) return 'notAllowed'
        const before = users.find((item) => item.id === account.id)
        const username = account.username.trim().toLowerCase()
        if (!/^[a-z0-9][a-z0-9._-]{2,29}$/.test(username)) return 'username'
        if (users.some((item) => item.id !== account.id && item.username.toLowerCase() === username)) return 'taken'
        if (account.id === user.id && (account.role !== user.role || !account.active)) return 'own'
        if (before?.role === 'admin' && before.active && losesLastAdmin(users, account)) return 'lastAdmin'
        const local = dataScope(account.role) === 'district'
        if (local && !account.districtId) return 'district'
        if (account.role === 'cci' && !account.institutionId) return 'institution'
        const clean: User = {
          ...account,
          username,
          districtId: local ? account.districtId : null,
          institutionId: account.role === 'cci' ? account.institutionId : undefined,
        }
        commit(
          (current) => audit(putUser(current, clean), user, 'user', before ? 'audit.user_edit' : 'audit.user_add', { name: clean.name, username }, ''),
          { key: before ? 'flash.userSaved' : 'flash.userAdded', tone: 'ok' },
        )
        return null
      },
      setUserActive: (userId, active) => {
        const account = users.find((item) => item.id === userId)
        if (!user || !isAdmin || !account) return 'notAllowed'
        if (account.id === user.id) return 'own'
        const next = { ...account, active }
        if (account.role === 'admin' && losesLastAdmin(users, next)) return 'lastAdmin'
        commit(
          (current) => audit(putUser(current, next), user, 'user', active ? 'audit.user_on' : 'audit.user_off', { name: account.name, username: account.username }, ''),
          { key: active ? 'flash.userOn' : 'flash.userOff', tone: 'ok' },
        )
        return null
      },
      resetPassword: (userId, password) => {
        const account = users.find((item) => item.id === userId)
        if (!user || !isAdmin || !account || !password) return false
        commit(
          (current) =>
            audit(putUser(current, { ...account, password, tempPassword: true }), user, 'user', 'audit.user_password', { name: account.name, username: account.username }, ''),
          { key: 'flash.passwordReset', tone: 'ok' },
        )
        return true
      },
      savePhone: (phone) => {
        if (!user || !/^[6-9]\d{9}$/.test(phone)) return false
        commit((current) => audit(putUser(current, { ...user, phone }), user, 'user', 'audit.own_phone', {}, ''), { key: 'flash.phoneSaved', tone: 'ok' })
        return true
      },
      changePassword: (present, next) => {
        if (!user || user.password !== present || next.length < 8 || next === present) return false
        commit((current) => audit(putUser(current, { ...user, password: next, tempPassword: false }), user, 'user', 'audit.own_password', {}, ''), {
          key: 'flash.passwordChanged',
          tone: 'ok',
        })
        return true
      },
      saveSettings: (settings) => {
        if (!user || !isAdmin) return
        commit((current) => audit({ ...current, settings: readSettings({ ...settings, lastBackupAt: current.settings.lastBackupAt }) }, user, 'settings', 'audit.settings', {}, ''), {
          key: 'flash.settings',
          tone: 'ok',
        })
      },
      logBackup: () => {
        if (!user || !isAdmin) return
        commit((current) => audit({ ...current, settings: { ...current.settings, lastBackupAt: new Date().toISOString() } }, user, 'settings', 'audit.backup', {}, ''))
      },
      restoreBackup: (backup) => {
        if (!user || !isAdmin) return false
        commit((current) => {
          // The file holds no passwords. Accounts that exist here keep theirs; others need a new one from the administrator.
          const merged = backup.users.map((item) => ({ ...item, password: current.users.find((known) => known.id === item.id)?.password ?? '' }))
          const me = current.users.find((item) => item.id === user.id) ?? user
          const accounts = merged.some((item) => item.id === me.id) ? merged.map((item) => (item.id === me.id ? me : item)) : [...merged, me]
          const next: Persisted = { ...backup, cases: backup.cases.map((item) => hydrateCase(item)), users: accounts, locale: current.locale, session: current.session }
          return audit(next, user, 'settings', 'audit.restored', {}, '')
        }, { key: 'flash.restored', tone: 'ok' })
        return true
      },
      login: (username, password) => {
        const found = match(username, password)
        if (!found?.active) return false
        phoneFollows(found.id)
        commit((current) =>
          audit(
            {
              ...current,
              session: newSession(found.id),
            },
            found,
            'login',
            'audit.loginOtp',
            { name: found.name },
          ),
        )
        return true
      },
      loginAs: (userId) => {
        const found = users.find((item) => item.id === userId && item.active)
        if (!found) return
        // A message meant for the officer before this one is not shown to the next.
        setFlash(null)
        phoneFollows(found.id)
        commit((current) =>
          audit(
            { ...current, session: newSession(found.id) },
            found,
            'login',
            'audit.login',
            { name: found.name },
          ),
        )
      },
      logout: (reason) => {
        // Signing out of the portal signs out the phone app too. An idle portal does not: the phone may be in use.
        if (channel === 'web' && reason !== 'timeout') saveSession('mobile', null)
        if (!user) {
          commit((current) => ({ ...current, session: null }))
          return
        }
        commit((current) =>
          reason === 'timeout'
            ? audit({ ...current, session: null }, user, 'timeout', 'audit.timeout', { name: user.name })
            : audit({ ...current, session: null }, user, 'logout', 'audit.logout', { name: user.name }),
        )
      },
      resetDemo: () => {
        const locale = state.locale
        const actor = user
        commit((current) => {
          // Only the records go back to the start. Accounts, settings and the sign-in stay as they are.
          const next: Persisted = { ...freshState(locale), users: current.users, settings: current.settings, session: current.session }
          if (!actor) return next
          return audit(next, actor, 'reset', 'audit.reset', {})
        }, { key: 'flash.reset', tone: 'ok' })
      },
      saveCase: (input, existingId) => {
        if (!user) return null
        const now = new Date().toISOString()
        if (existingId) {
          const existing = state.cases.find((item) => item.id === existingId)
          if (!existing) return null
          const next: ChildCase = hydrateCase({
            ...existing,
            ...input.fields,
            ...firRecord(existing, input.fields),
            status: input.draft ? 'draft' : 'registered',
            locked: false,
            updatedAt: now,
          })
          const sent = Boolean(input.send) && canForward(user, next)
          commit(
            (current) => {
              const saved = audit(
                patchCase(current, existingId, () => next),
                user,
                'edit',
                input.draft ? 'audit.draft' : existing.status === 'draft' ? 'audit.created' : 'audit.edited',
                { childId: existing.childId },
                existingId,
              )
              if (!sent) return saved
              return audit(
                patchCase(saved, existingId, (item) => ({ ...item, status: 'forwarded_locked', locked: true })),
                user,
                'lock',
                'audit.locked',
                { childId: existing.childId },
                existingId,
              )
            },
            {
              key: input.draft ? 'flash.draft' : sent ? 'flash.forwarded' : existing.status === 'draft' ? 'flash.registered' : 'flash.saved',
              tone: 'ok',
            },
          )
          return next
        }
        const childId = nextChildId(state.cases)
        const created: ChildCase = hydrateCase({
          ...input.fields,
          id: `case-${crypto.randomUUID()}`,
          childId,
          status: input.draft ? 'draft' : 'registered',
          locked: false,
          returnReason: '',
          photoDataUrl: input.fields.photoDataUrl || '',
          capturedAt: '',
          ...firRecord({ firNo: '', prosecutionStage: 'not_started', legalEvents: [] }, input.fields),
          compensationStatus: 'not_due',
          compensationNotice: { no: '', date: '' },
          closure: null,
          cwc: null,
          rehab: [],
          cciNotes: [],
          followUps: [],
          recommendations: [],
          demoLead: false,
          createdBy: user.id,
          updatedAt: now,
          statusSince: now,
          relief: blankRelief(),
          production: blankProduction(),
          sir: blankSir(),
        })
        commit(
          (current) =>
            audit(
              { ...current, cases: [created, ...current.cases] },
              user,
              'create',
              input.draft ? 'audit.draft' : 'audit.created',
              { childId },
              created.id,
            ),
          { key: input.draft ? 'flash.draft' : 'flash.registered', tone: 'ok' },
        )
        return created
      },
      forwardCase: (id) => {
        if (!user) return false
        const childCase = state.cases.find((item) => item.id === id)
        if (!childCase || childCase.status !== 'registered' || !registrationReady(childCase)) return false
        commit(
          (current) =>
            audit(
              patchCase(current, id, (item) => ({
                ...item,
                status: 'forwarded_locked',
                locked: true,
                updatedAt: new Date().toISOString(),
              })),
              user,
              'lock',
              'audit.locked',
              { childId: childCase.childId },
              id,
            ),
          { key: 'flash.forwarded', tone: 'ok' },
        )
        return true
      },
      returnCase: (id, reason) => {
        if (!user || !reason.trim()) return false
        const childCase = state.cases.find((item) => item.id === id)
        if (!childCase || childCase.status !== 'forwarded_locked') return false
        commit(
          (current) =>
            audit(
              patchCase(current, id, (item) => ({
                ...item,
                status: 'registered',
                locked: false,
                returnReason: reason.trim(),
                updatedAt: new Date().toISOString(),
              })),
              user,
              'return',
              'audit.returned',
              { childId: childCase.childId },
              id,
            ),
          { key: 'flash.returned', tone: 'warn' },
        )
        return true
      },
      verifyCase: (id) => {
        if (!user) return false
        const childCase = state.cases.find((item) => item.id === id)
        if (!childCase || childCase.status !== 'forwarded_locked') return false
        commit(
          (current) =>
            audit(
              patchCase(current, id, (item) => ({
                ...item,
                status: 'ls_verified',
                locked: true,
                returnReason: '',
                updatedAt: new Date().toISOString(),
              })),
              user,
              'verify',
              'audit.verified',
              { childId: childCase.childId },
              id,
            ),
          { key: 'flash.verified', tone: 'ok' },
        )
        return true
      },
      passCwcOrder: (id, order) => {
        if (!user || !order.inquiryNote.trim() || !order.orderDate) return false
        const childCase = state.cases.find((item) => item.id === id)
        if (!childCase || childCase.status !== 'ls_verified') return false
        // A transfer is a handover, not a placement: see transferCase.
        if (order.placement === 'transfer') return false
        commit(
          (current) =>
            audit(
              patchCase(current, id, (item) => ({
                ...item,
                status: 'cwc_ordered',
                locked: true,
                cwc: { ...order, cardApproved: false },
                updatedAt: new Date().toISOString(),
              })),
              user,
              'cwc',
              'audit.cwc',
              { childId: childCase.childId },
              id,
            ),
          { key: 'flash.ordered', tone: 'ok' },
        )
        return true
      },
      transferCase: (id, transfer) => {
        if (!user || !transfer.note.trim() || !transfer.date) return false
        const childCase = state.cases.find((item) => item.id === id)
        if (!childCase || !canCwc(user, childCase)) return false
        const to = districtById(transfer.toDistrictId)
        if (!to || to.id === childCase.districtId) return false
        commit(
          (current) =>
            audit(
              patchCase(current, id, (item) => ({
                ...item,
                // The status stays "ready for inquiry", now for the receiving committee.
                districtId: to.id,
                transfers: [...(item.transfers ?? []), { ...transfer, fromDistrictId: item.districtId, byUserId: user.id }],
                updatedAt: new Date().toISOString(),
              })),
              user,
              'transfer',
              'audit.transfer',
              { childId: childCase.childId, from: districtById(childCase.districtId)?.name ?? childCase.districtId, to: to.name },
              id,
            ),
          { key: 'flash.transferred', tone: 'ok' },
        )
        return true
      },
      approveCard: (id) => {
        if (!user) return false
        const childCase = state.cases.find((item) => item.id === id)
        if (!childCase?.cwc || childCase.cwc.cardApproved) return false
        commit(
          (current) =>
            audit(
              patchCase(current, id, (item) => ({
                ...item,
                status: 'card_issued',
                cwc: item.cwc ? { ...item.cwc, cardApproved: true, cardDate: todayISO() } : item.cwc,
                updatedAt: new Date().toISOString(),
              })),
              user,
              'card',
              'audit.card',
              { childId: childCase.childId },
              id,
            ),
          { key: 'flash.card', tone: 'ok' },
        )
        return true
      },
      saveRehab: (id, rehab) => {
        if (!user) return false
        const childCase = state.cases.find((item) => item.id === id)
        if (!childCase) return false
        commit((current) =>
          audit(
            patchCase(current, id, (item) => {
              const merged = mergeRehab(item.rehab, rehab)
              let status = item.status
              if (item.status === 'cwc_ordered' && merged.some((entry) => entry.recommended && entry.enrolled && entry.schemeId !== COMPENSATION_SCHEME)) {
                status = 'rehab_in_progress'
              }
              return { ...item, rehab: merged, status, updatedAt: new Date().toISOString() }
            }),
            user,
            'rehab',
            'audit.rehab',
            { childId: childCase.childId },
            id,
          ),
        { key: 'flash.rehab', tone: 'ok' })
        return true
      },
      addCciNote: (id, note) => {
        if (!user) return false
        const childCase = state.cases.find((item) => item.id === id)
        if (!childCase || !canAddCciNote(user, childCase)) return false
        commit(
          (current) =>
            audit(
              patchCase(current, id, (item) => ({
                ...item,
                status: item.status === 'card_issued' ? 'monitoring' : item.status,
                cciNotes: [{ ...note, id: `cci-${crypto.randomUUID()}` }, ...item.cciNotes],
                updatedAt: new Date().toISOString(),
              })),
              user,
              'cci',
              'audit.cci',
              { childId: childCase.childId },
              id,
            ),
          { key: 'flash.cci', tone: 'ok' },
        )
        return true
      },
      addLegalEvent: (id, event) => {
        if (!user || !event.title.trim()) return false
        const childCase = state.cases.find((item) => item.id === id)
        if (!childCase) return false
        commit(
          (current) =>
            audit(
              patchCase(current, id, (item) => ({
                ...item,
                legalEvents: [{ ...event, id: `le-${crypto.randomUUID()}` }, ...item.legalEvents],
                updatedAt: new Date().toISOString(),
              })),
              user,
              'legal',
              'audit.legal',
              { childId: childCase.childId },
              id,
            ),
          { key: 'flash.legal', tone: 'ok' },
        )
        return true
      },
      addVisit: (id, visit) => {
        if (!user || !visit.note.trim() || !visit.date) return false
        const childCase = state.cases.find((item) => item.id === id)
        if (!childCase || !canReintegration(user, childCase)) return false
        commit(
          (current) =>
            audit(
              patchCase(current, id, (item) => ({
                ...item,
                // The first visit after the card starts the follow-up stage, wherever the child lives.
                status: item.status === 'card_issued' ? 'monitoring' : item.status,
                followUps: [{ ...visit, id: `visit-${crypto.randomUUID()}`, byUserId: user.id }, ...item.followUps].sort((a, b) => b.date.localeCompare(a.date)),
                updatedAt: new Date().toISOString(),
              })),
              user,
              'reintegration',
              'audit.visit',
              { childId: childCase.childId },
              id,
            ),
          { key: 'flash.visit', tone: 'ok' },
        )
        return true
      },
      recommend: (id, to, text) => {
        const childCase = state.cases.find((item) => item.id === id)
        if (!user || !text.trim() || !childCase || !canRecommend(user, childCase)) return false
        commit(
          (current) =>
            audit(
              patchCase(current, id, (item) => ({
                ...item,
                recommendations: [{ id: `rec-${crypto.randomUUID()}`, date: todayISO(), to, text: text.trim(), byUserId: user.id, answer: null }, ...item.recommendations],
              })),
              user,
              'recommend',
              `audit.recommend_${to}`,
              { childId: childCase.childId },
              id,
            ),
          { key: 'flash.recommended', tone: 'ok' },
        )
        return true
      },
      answerRecommendation: (id, recommendationId, text) => {
        const childCase = state.cases.find((item) => item.id === id)
        const target = childCase?.recommendations.find((item) => item.id === recommendationId)
        if (!user || !text.trim() || !childCase || !target || !canAnswer(user, childCase, target)) return false
        commit(
          (current) =>
            audit(
              patchCase(current, id, (item) => ({
                ...item,
                recommendations: item.recommendations.map((entry) =>
                  entry.id === recommendationId ? { ...entry, answer: { date: todayISO(), text: text.trim(), byUserId: user.id } } : entry,
                ),
              })),
              user,
              'recommend',
              'audit.recommendAnswered',
              { childId: childCase.childId },
              id,
            ),
          { key: 'flash.answered', tone: 'ok' },
        )
        return true
      },
      closeCase: (id, reason, note) => {
        if (!user) return false
        const childCase = state.cases.find((item) => item.id === id)
        if (childCase?.status !== 'monitoring') return false
        commit(
          (current) =>
            audit(
              patchCase(current, id, (item) => ({
                ...item,
                status: 'closed',
                locked: true,
                closure: { reason, note: note.trim(), date: todayISO(), byUserId: user.id },
                updatedAt: new Date().toISOString(),
              })),
              user,
              'close',
              'audit.closed',
              { childId: childCase.childId },
              id,
            ),
          { key: 'flash.closed', tone: 'ok' },
        )
        return true
      },
      setProsecution: (id, stage) => {
        if (!user) return false
        const childCase = state.cases.find((item) => item.id === id)
        if (!childCase || childCase.prosecutionStage === stage) return false
        commit(
          (current) =>
            audit(
              patchCase(current, id, (item) => ({ ...item, prosecutionStage: stage, updatedAt: new Date().toISOString() })),
              user,
              'prosecution',
              'audit.prosecution',
              { childId: childCase.childId, stage },
              id,
            ),
          { key: 'flash.prosecution', tone: 'ok' },
        )
        return true
      },
      setCompensation: (id, status, amount, notice) => {
        if (!user) return false
        const childCase = state.cases.find((item) => item.id === id)
        if (!childCase || (childCase.compensationStatus === status && childCase.compensation === amount && childCase.compensationNotice.no === notice.no && childCase.compensationNotice.date === notice.date)) return false
        if (!Number.isFinite(amount) || amount < 0 || (status !== 'not_due' && amount === 0)) return false
        commit(
          (current) =>
            audit(
              patchCase(current, id, (item) => ({ ...item, compensationStatus: status, compensation: amount, compensationNotice: notice, updatedAt: new Date().toISOString() })),
              user,
              'compensation',
              'audit.compensation',
              { childId: childCase.childId, stage: status },
              id,
            ),
          { key: 'flash.compensation', tone: 'ok' },
        )
        return true
      },
      saveLaw: (id, lawSections, otherLaws) => {
        if (!user) return false
        const childCase = state.cases.find((item) => item.id === id)
        if (!childCase) return false
        commit(
          (current) =>
            audit(
              patchCase(current, id, (item) => ({ ...item, lawSections, otherLaws, updatedAt: new Date().toISOString() })),
              user,
              'legal',
              'audit.law',
              { childId: childCase.childId },
              id,
            ),
          { key: 'flash.legal', tone: 'ok' },
        )
        return true
      },
      saveRecord: (id, section, value, producedOn) => {
        if (!user) return false
        const childCase = state.cases.find((item) => item.id === id)
        if (!childCase) return false
        commit(
          (current) =>
            audit(
              patchCase(current, id, (item) => ({ ...item, [section]: value, producedOn: producedOn ?? item.producedOn, updatedAt: new Date().toISOString() })),
              user,
              'edit',
              `audit.record_${section}`,
              { childId: childCase.childId },
              id,
            ),
          { key: 'flash.recordSaved', tone: 'ok' },
        )
        return true
      },
      queueRescue: (item) => {
        commit(
          (current) => ({
            ...current,
            fieldQueue: [
              ...current.fieldQueue,
              { ...item, id: `q-${crypto.randomUUID()}`, capturedAt: new Date().toISOString() },
            ],
          }),
          { key: 'flash.queued', tone: 'ok' },
        )
      },
      discardQueued: (id) => {
        commit((current) => ({ ...current, fieldQueue: current.fieldQueue.filter((item) => item.id !== id) }))
      },
      syncQueue: () => {
        if (!user || state.fieldQueue.length === 0) return []
        const created: ChildCase[] = []
        let pool = state.cases
        for (const item of state.fieldQueue) {
          const childId = nextChildId(pool)
          const districtId = user.districtId ?? 'gaya'
          const next = hydrateCase({
            id: `case-${crypto.randomUUID()}`,
            childId,
            name: item.name,
            nameHi: '',
            dob: item.dob ?? '',
            age: item.age,
            gender: item.gender,
            // Not asked on the phone: the officer answers these when finishing the draft.
            religion: 'unknown',
            caste: 'unknown',
            aadhaarLast4: '',
            rescueDate: item.capturedAt.slice(0, 10),
            rescuePlace: item.rescuePlace,
            rescuePlaceHi: '',
            districtId,
            blockId: '',
            stationId: '',
            employerName: item.employerName,
            natureOfWork: item.natureOfWork,
            natureOfWorkHi: '',
            rescueAgency: item.rescueAgency,
            guardianName: item.guardianName,
            guardianRelation: 'unknown',
            guardianPhone: item.guardianPhone,
            familyIncome: null,
            bankAccount: '',
            ifsc: '',
            status: 'draft',
            locked: false,
            returnReason: '',
            firNo: '',
            prosecutionStage: 'not_started',
            compensationStatus: 'not_due',
          compensationNotice: { no: '', date: '' },
            closure: null,
            acts: ['clpra'],
            lawSections: '',
            otherLaws: '',
            legalEvents: [],
            referral: { districtId, date: '' },
            producedOn: '',
            cwc: null,
            rehab: [],
            cciNotes: [],
            followUps: [],
            recommendations: [],
            geoLabel: `${item.rescuePlace} (${item.gpsSource === 'device' ? 'GPS' : 'sample GPS'})`,
            geoLabelHi: `${item.rescuePlace} (${item.gpsSource === 'device' ? 'जीपीएस' : 'नमूना जीपीएस'})`,
            lat: item.lat,
            lng: item.lng,
            compensation: 0,
            photoFileName: item.photoDataUrl ? `field-photo-${childId}.jpg` : '',
            photoDataUrl: item.photoDataUrl,
            memoFileName: '',
            firFileName: '',
            source: 'field_app',
            capturedAt: item.capturedAt,
            demoLead: false,
            createdBy: user.id,
            updatedAt: new Date().toISOString(),
            statusSince: new Date().toISOString(),
            profile: { ...blankProfile(), maritalStatus: 'not_specified', dobAvailable: Boolean(item.dob), rescueTime: new Date(item.capturedAt).toTimeString().slice(0, 5) },
            relief: blankRelief(),
            production: blankProduction(),
            sir: blankSir(),
          })
          next.legalEvents = item.note
            ? [
                {
                  id: `le-${crypto.randomUUID()}`,
                  date: next.rescueDate,
                  title: 'Field note',
                  titleHi: 'मैदानी टिप्पणी',
                  detail: item.note,
                  detailHi: item.note,
                  actId: 'clpra',
                  fileName: '',
                },
              ]
            : []
          created.push(next)
          pool = [next, ...pool]
        }
        commit(
          (current) =>
            created.reduce<Persisted>(
              (acc, item) =>
                audit(acc, user, 'sync', 'audit.synced', { childId: item.childId, capturedAt: item.capturedAt }, item.id),
              { ...current, cases: [...[...created].reverse(), ...current.cases], fieldQueue: [] },
            ),
          { key: 'flash.synced', tone: 'ok' },
        )
        return created.map((item) => item.childId)
      },
      markAlertSeen: (id) => {
        commit((current) =>
          current.seenAlerts.includes(id) ? current : { ...current, seenAlerts: [...current.seenAlerts, id] },
        )
      },
      logView: (id) => {
        if (!user) return
        const childCase = state.cases.find((item) => item.id === id)
        if (!childCase) return
        commit((current) => audit(current, user, 'view', 'audit.view', { childId: childCase.childId }, id))
      },
      openPhoneAs: (userId) => {
        const officer = users.find((item) => item.id === userId && item.active)
        if (!DEMO_MODE || !user || !isAdmin || !officer) return
        saveSession('mobile', newSession(officer.id))
        commit((current) => audit(current, user, 'user', 'audit.phone_view', { name: officer.name }, officer.id))
      },
      logExport: (what) => {
        if (!user) return
        commit((current) => audit(current, user, 'export', 'audit.export', { what }, ''))
      },
      logSection: (section) => {
        if (!user) return
        commit((current) => audit(current, user, 'navigate', 'audit.navigate', { section }, ''))
      },
      logMaster: (op, table, name) => {
        if (!user) return
        commit((current) => audit(current, user, 'master', `audit.master_${op}`, { table, name }, ''))
      },
    }
  }, [apply, channel, flash, state])

  return <StoreContext.Provider value={api}>{children}</StoreContext.Provider>
}

function newSession(userId: string) {
  return { userId, startedAt: new Date().toISOString() }
}

export function useStore() {
  const value = useContext(StoreContext)
  if (!value) throw new Error('Store missing')
  return value
}
