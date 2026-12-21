import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import i18n from '../i18n/index.ts'
import { MOBILE_SESSION_KEY, STORAGE_KEY, freshState, loadState, parsePersisted, parseSession, saveState } from './storage.ts'
import { hydrateCase } from './hydrate.ts'
import { mergeRehab, nextChildId, patchCase, requireUser, withAudit } from './caseMutations.ts'
import type {
  AuditAction,
  Channel,
  ChildCase,
  ClosureReason,
  CompensationStatus,
  ProsecutionStage,
  CciNote,
  CwcOrder,
  LegalEvent,
  Locale,
  Persisted,
  QueuedRescue,
  RehabEntry,
  User,
} from './types.ts'
import { blocksFor, stationsFor, users } from '../data/masters.ts'
import { todayISO } from '../lib/format.ts'
import { registrationReady } from './workflow.ts'
import { blankProduction, blankProfile, blankRelief, blankSir } from './records.ts'

export interface Flash {
  key: string
  tone: 'ok' | 'warn'
}

interface NewCaseInput {
  draft: boolean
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
    | 'reintegration'
    | 'reintegrationHi'
    | 'demoLead'
    | 'createdBy'
    | 'updatedAt'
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
  setLocale: (locale: Locale) => void
  login: (username: string, password: string) => boolean
  loginAs: (userId: string) => void
  checkCredentials: (username: string, password: string) => User | null
  logout: (reason?: 'timeout') => void
  resetDemo: () => void
  clearFlash: () => void
  saveCase: (input: NewCaseInput, existingId?: string) => ChildCase | null
  forwardCase: (id: string) => boolean
  returnCase: (id: string, reason: string) => boolean
  verifyCase: (id: string) => boolean
  passCwcOrder: (id: string, order: Omit<CwcOrder, 'cardApproved'>) => boolean
  approveCard: (id: string) => boolean
  saveRehab: (id: string, rehab: RehabEntry[]) => boolean
  addCciNote: (id: string, note: Omit<CciNote, 'id'>) => boolean
  addLegalEvent: (id: string, event: Omit<LegalEvent, 'id'>) => boolean
  saveReintegration: (id: string, en: string, hi: string) => boolean
  closeCase: (id: string, reason: ClosureReason, note: string) => boolean
  setProsecution: (id: string, stage: ProsecutionStage) => boolean
  setCompensation: (id: string, status: CompensationStatus) => boolean
  /** Saves the relief (labour department), production (committee) or SIR block of a case. */
  saveRecord: <K extends RecordSection>(id: string, section: K, value: ChildCase[K]) => boolean
  queueRescue: (item: Omit<QueuedRescue, 'id' | 'capturedAt'>) => void
  discardQueued: (id: string) => void
  /** Turns every queued capture into a draft case. Returns the new Child IDs. */
  syncQueue: () => string[]
  markAlertSeen: (id: string) => void
  logView: (id: string) => void
  logExport: (what: string) => void
  /** Records that the signed-in officer opened a section (screen) of the system. */
  logSection: (section: string) => void
  /** Records an add, edit, delete or restore on master data. */
  logMaster: (op: 'add' | 'edit' | 'delete' | 'restore', table: string, name: string) => void
}

const StoreContext = createContext<StoreValue | null>(null)

function boot(channel: Channel): Persisted {
  const loaded = loadState(channel)
  return { ...loaded, cases: loaded.cases.map((item) => hydrateCase(item)) }
}

export function StoreProvider({ children, channel = 'web' }: { children: ReactNode; channel?: Channel }) {
  const [state, setState] = useState<Persisted>(() => boot(channel))
  const [flash, setFlash] = useState<Flash | null>(null)

  useEffect(() => {
    saveState(state, channel)
    void i18n.changeLanguage(state.locale)
    document.documentElement.lang = state.locale === 'hi' ? 'hi' : 'en'
  }, [channel, state])

  // Live sync: a change saved by the portal or the mobile app in another tab arrives here at once.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) {
        const incoming = parsePersisted(event.newValue)
        if (!incoming) return
        setState((current) => ({ ...incoming, session: channel === 'mobile' ? current.session : incoming.session }))
      } else if (event.key === MOBILE_SESSION_KEY && channel === 'mobile') {
        const session = parseSession(event.newValue)
        setState((current) => ({ ...current, session }))
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [channel])

  useEffect(() => {
    if (!flash) return
    const timer = window.setTimeout(() => setFlash(null), 4000)
    return () => window.clearTimeout(timer)
  }, [flash])

  const api = useMemo<StoreValue>(() => {
    const user = requireUser(state)

    const commit = (recipe: (current: Persisted) => Persisted, notice?: Flash) => {
      setState((current) => recipe(current))
      if (notice) setFlash(notice)
    }

    const audit = (
      current: Persisted,
      actor: User,
      action: AuditAction,
      summaryKey: string,
      params: Record<string, string>,
      entityId = '',
    ) => withAudit(current, actor, action, summaryKey, params, entityId, channel)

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
      setLocale: (locale) => commit((current) => ({ ...current, locale })),
      clearFlash: () => setFlash(null),
      checkCredentials: (username, password) =>
        users.find(
          (item) => item.username.toLowerCase() === username.trim().toLowerCase() && item.password === password,
        ) ?? null,
      login: (username, password) => {
        const found = users.find(
          (item) => item.username.toLowerCase() === username.trim().toLowerCase() && item.password === password,
        )
        if (!found) return false
        commit((current) =>
          audit(
            {
              ...current,
              session: { userId: found.id, startedAt: new Date().toISOString() },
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
        const found = users.find((item) => item.id === userId)
        if (!found) return
        commit((current) =>
          audit(
            { ...current, session: { userId: found.id, startedAt: new Date().toISOString() } },
            found,
            'login',
            'audit.login',
            { name: found.name },
          ),
        )
      },
      logout: (reason) => {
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
        commit(() => {
          const next = freshState(locale)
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
            status: input.draft ? 'draft' : 'registered',
            locked: false,
            updatedAt: now,
          })
          commit(
            (current) =>
              audit(
                patchCase(current, existingId, () => next),
                user,
                'edit',
                input.draft ? 'audit.draft' : 'audit.edited',
                { childId: existing.childId },
                existingId,
              ),
            { key: input.draft ? 'flash.draft' : 'flash.saved', tone: 'ok' },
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
          prosecutionStage: input.fields.firNo ? 'fir' : 'not_started',
          compensationStatus: 'not_due',
          closure: null,
          legalEvents: input.fields.firNo
            ? [
                {
                  id: `le-${crypto.randomUUID()}`,
                  date: input.fields.rescueDate || todayISO(),
                  title: 'FIR registered',
                  titleHi: 'प्राथमिकी दर्ज',
                  detail: input.fields.firNo,
                  detailHi: input.fields.firNo,
                  actId: input.fields.acts[0] ?? 'clpra',
                  fileName: input.fields.firFileName,
                },
              ]
            : [],
          cwc: null,
          rehab: [],
          cciNotes: [],
          reintegration: '',
          reintegrationHi: '',
          demoLead: false,
          createdBy: user.id,
          updatedAt: now,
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
        if (!user || !order.inquiryNote.trim()) return false
        const childCase = state.cases.find((item) => item.id === id)
        if (!childCase || childCase.status !== 'ls_verified') return false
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
              if (item.status === 'cwc_ordered' && merged.some((entry) => entry.recommended && entry.enrolled)) {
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
        if (!childCase) return false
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
      saveReintegration: (id, en, hi) => {
        if (!user) return false
        const childCase = state.cases.find((item) => item.id === id)
        if (!childCase) return false
        commit(
          (current) =>
            audit(
              patchCase(current, id, (item) => ({
                ...item,
                reintegration: en,
                reintegrationHi: hi || en,
                updatedAt: new Date().toISOString(),
              })),
              user,
              'reintegration',
              'audit.reintegration',
              { childId: childCase.childId },
              id,
            ),
          { key: 'flash.reintegration', tone: 'ok' },
        )
        return true
      },
      closeCase: (id, reason, note) => {
        if (!user) return false
        const childCase = state.cases.find((item) => item.id === id)
        if (!childCase || (childCase.status !== 'card_issued' && childCase.status !== 'monitoring')) return false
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
      setCompensation: (id, status) => {
        if (!user) return false
        const childCase = state.cases.find((item) => item.id === id)
        if (!childCase || childCase.compensationStatus === status) return false
        commit(
          (current) =>
            audit(
              patchCase(current, id, (item) => ({ ...item, compensationStatus: status, updatedAt: new Date().toISOString() })),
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
      saveRecord: (id, section, value) => {
        if (!user) return false
        const childCase = state.cases.find((item) => item.id === id)
        if (!childCase) return false
        commit(
          (current) =>
            audit(
              patchCase(current, id, (item) => ({ ...item, [section]: value, updatedAt: new Date().toISOString() })),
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
          const block = blocksFor(districtId)[0]
          const station = stationsFor(districtId)[0]
          const next = hydrateCase({
            id: `case-${crypto.randomUUID()}`,
            childId,
            name: item.name,
            nameHi: '',
            dob: item.dob ?? '',
            age: item.age,
            gender: item.gender,
            religion: 'hindu',
            caste: 'SC',
            aadhaarLast4: '',
            rescueDate: item.capturedAt.slice(0, 10),
            rescuePlace: item.rescuePlace,
            rescuePlaceHi: '',
            districtId,
            blockId: block?.id ?? '',
            stationId: station?.id ?? '',
            employerName: item.employerName,
            natureOfWork: item.natureOfWork,
            natureOfWorkHi: '',
            rescueAgency: item.rescueAgency,
            guardianName: item.guardianName,
            guardianRelation: 'mother',
            guardianPhone: item.guardianPhone,
            familyIncome: 0,
            bankAccount: '',
            ifsc: '',
            status: 'draft',
            locked: false,
            returnReason: '',
            firNo: '',
            prosecutionStage: 'not_started',
            compensationStatus: 'not_due',
            closure: null,
            acts: ['clpra'],
            legalEvents: [],
            producedOn: '',
            cwc: null,
            rehab: [],
            cciNotes: [],
            reintegration: item.note,
            reintegrationHi: '',
            geoLabel: `${item.rescuePlace} (${item.gpsSource === 'device' ? 'GPS' : 'sample GPS'})`,
            geoLabelHi: `${item.rescuePlace} (${item.gpsSource === 'device' ? 'जीपीएस' : 'नमूना जीपीएस'})`,
            lat: item.lat,
            lng: item.lng,
            compensation: 20000,
            photoFileName: item.photoDataUrl ? `field-photo-${childId}.jpg` : '',
            photoDataUrl: item.photoDataUrl,
            memoFileName: '',
            firFileName: '',
            source: 'field_app',
            capturedAt: item.capturedAt,
            demoLead: false,
            createdBy: user.id,
            updatedAt: new Date().toISOString(),
            profile: { ...blankProfile(), dobAvailable: Boolean(item.dob), rescueTime: new Date(item.capturedAt).toTimeString().slice(0, 5) },
            relief: blankRelief(),
            production: blankProduction(),
            sir: blankSir(),
          })
          // The field note belongs with the rescue, not reintegration.
          next.reintegration = ''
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
  }, [channel, flash, state, userFrom(state)])

  return <StoreContext.Provider value={api}>{children}</StoreContext.Provider>
}

function userFrom(state: Persisted) {
  return state.session?.userId ?? ''
}

export function useStore() {
  const value = useContext(StoreContext)
  if (!value) throw new Error('Store missing')
  return value
}
