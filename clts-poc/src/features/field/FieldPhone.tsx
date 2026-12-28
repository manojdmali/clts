// The CLTS Field phone app. Used twice: inside the web portal (in a phone frame, /app/field)
// and as the standalone mobile web app (full screen, /mobile/). Both share one data store.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { publicUrl } from '../../lib/publicUrl.ts'
import { useTranslation } from 'react-i18next'
import {
  BatteryFull,
  Bell,
  Camera,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Clock3,
  House,
  ImagePlus,
  Inbox,
  ListChecks,
  MapPin,
  Plus,
  RefreshCw,
  Signal,
  TriangleAlert,
  Trash2,
  UserRound,
  Wifi,
  WifiOff,
} from 'lucide-react'
import mobileConfig from '../../data/mobile-app.json'
import { placeId, districts } from '../../data/masters.ts'
import { MultiPills } from '../../components/Pills.tsx'
import { agencies, religions } from '../../data/memoScan.ts'
import { ageFromDob, formatDate, formatDateTime, hoursSince, pickText, timeNow, todayISO } from '../../lib/format.ts'
import { autoEarlier, findEarlier } from '../../lib/repeat.ts'
import { getPosition, watermarkPhoto, type Position } from '../../lib/fieldDevice.ts'
import { alertsFor } from '../../store/alerts.ts'
import { CWC_OUTCOMES, sirFiled, sirProgress, finalOrderFor, type CwcOutcome } from '../../store/records.ts'
import { useStore } from '../../store/Store.tsx'
import { caseView, canApproveCard, canCwc, canViewCase, daysOnClock, holderOf, isLate, stepLimit, livesIn, newestFirst, nextStepKey, roleDuties, workQueue } from '../../store/workflow.ts'
import type { ChildCase, Gender, RescueAgency } from '../../store/types.ts'
import { BirthDateInput } from '../../components/BirthDateInput.tsx'
import { PHASE_COLOR, ReRescueTag, TransferNote, StatusPill, childLabel, demoPortrait, districtLabel } from '../../components/caseUi.tsx'
import { AdmissionForm, AnswerForm, BenefitsForm, CareForm, CompensationForm, FailureForm, FollowUpForm, InstitutionSelect, LegalForm, VerifyForm } from '../cases/DutyForms.tsx'
import { SirPanel } from '../cases/RecordPanels.tsx'
import { BusyForm, useBusySubmit } from '../../components/BusyForm.tsx'
import { casePhases } from '../../store/phases.ts'
import { HeadsUp, NotificationCard, notificationsSupported, useFieldNotifications } from './notifications.tsx'

type Tab = 'home' | 'capture' | 'queue' | 'cases' | 'alerts'
const SYNC_STEP_MS = mobileConfig.sync.stepMs

type Feature = 'capture' | 'outbox' | 'cases' | 'alerts' | 'verify' | 'approveCard'

/** Features switched on for a role in src/data/mobile-app.json; empty when the role has no mobile access. */
export function mobileFeatures(role: string): Feature[] {
  const entry = (mobileConfig.roles as Record<string, { features: string[] } | undefined>)[role]
  return (entry?.features ?? []) as Feature[]
}

export interface FieldPhoneProps {
  /** true: drawn inside a phone frame with a status bar (portal demo). false: fills the screen (mobile app). */
  framed: boolean
  /** Opens the full case record (the web portal's case page). */
  onOpenFull: (caseId: string) => void
  /** Mobile app only: opens the account sheet (language, notifications, sign out). */
  onAccount?: () => void
}

const fieldInput =
  'min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-ink focus:border-brand-700 focus:outline-none'

function useDeviceOnline() {
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine))
  useEffect(() => {
    const up = () => setOnline(true)
    const down = () => setOnline(false)
    window.addEventListener('online', up)
    window.addEventListener('offline', down)
    return () => {
      window.removeEventListener('online', up)
      window.removeEventListener('offline', down)
    }
  }, [])
  return online
}

export function FieldPhone({ framed, onOpenFull, onAccount }: FieldPhoneProps) {
  const { t } = useTranslation()
  const store = useStore()
  const { user, cases, fieldQueue, locale, seenAlerts, syncQueue } = store
  const deviceOnline = useDeviceOnline()
  const [simOffline, setSimOffline] = useState(false)
  const [tab, setTab] = useState<Tab>('home')
  const [openCase, setOpenCase] = useState<string | null>(null)
  /** The Cases tab shows every record; opened from the home screen it starts with the open work. */
  const [onlyTodo, setOnlyTodo] = useState(false)
  const [syncing, setSyncing] = useState<{ done: number; total: number } | null>(null)
  const [synced, setSynced] = useState<string[]>([])
  const [clock, setClock] = useState(() => new Date())
  const online = deviceOnline && !simOffline
  const canCapture = user ? mobileFeatures(user.role).includes('capture') : false

  const alerts = useMemo(() => (user ? alertsFor(user, cases, store.settings) : []), [cases, store.settings, user])

  const queue = useMemo(() => (user ? workQueue(user, cases) : []), [cases, user])
  const records = useMemo(() => (user ? cases.filter((item) => canViewCase(user, item)).sort(newestFirst) : []), [cases, user])
  const { banners, push, dismiss } = useFieldNotifications({ user, queue, alerts, locale })
  const pushRef = useRef(push)
  useEffect(() => {
    pushRef.current = push
  }, [push])

  useEffect(() => {
    const timer = window.setInterval(() => setClock(new Date()), 30000)
    return () => window.clearInterval(timer)
  }, [])

  const startSync = useCallback(() => {
    if (!online || syncing || fieldQueue.length === 0) return
    setSynced([])
    setSyncing({ done: 0, total: fieldQueue.length })
  }, [fieldQueue.length, online, syncing])

  // Animate the upload one record at a time, then write them all.
  useEffect(() => {
    if (!syncing) return
    if (!online) {
      setSyncing(null)
      return
    }
    if (syncing.done < syncing.total) {
      const timer = window.setTimeout(() => setSyncing((s) => (s ? { ...s, done: s.done + 1 } : s)), SYNC_STEP_MS)
      return () => window.clearTimeout(timer)
    }
    const ids = syncQueue()
    setSynced(ids)
    setSyncing(null)
    if (ids.length) pushRef.current('synced', { ids: ids.join(', ') }, { tone: 'ok' })
  }, [online, syncQueue, syncing])

  // A capture saved while online is sent straight away, once the queue has it.
  const [autoSync, setAutoSync] = useState(false)
  useEffect(() => {
    if (!autoSync || fieldQueue.length === 0) return
    setAutoSync(false)
    startSync()
  }, [autoSync, fieldQueue.length, startSync])

  // Coming back online with records waiting starts the upload by itself.
  const wasOnline = useRef(online)
  useEffect(() => {
    if (online && !wasOnline.current && fieldQueue.length > 0 && mobileConfig.sync.autoSendOnReconnect) startSync()
    wasOnline.current = online
  }, [fieldQueue.length, online, startSync])


  // Each screen starts at its top.
  const screenRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    screenRef.current?.scrollTo(0, 0)
  }, [tab, openCase])

  if (!user) return null
  const unseen = alerts.filter((item) => !seenAlerts.includes(item.id)).length
  const selected = openCase ? cases.find((item) => item.id === openCase && canViewCase(user, item)) : undefined

  const go = (next: Tab, todo = false) => {
    setOpenCase(null)
    setOnlyTodo(todo)
    setTab(next)
  }

  const tabs: { id: Tab; icon: typeof House; label: string; badge?: number }[] = [
    { id: 'home', icon: House, label: t('field.tabHome') },
    ...(canCapture
      ? [
          { id: 'capture' as Tab, icon: Plus, label: t('field.tabCapture') },
          { id: 'queue' as Tab, icon: Inbox, label: t('field.tabQueue'), badge: fieldQueue.length },
        ]
      : []),
    { id: 'cases', icon: ListChecks, label: t('field.tabCases') },
    { id: 'alerts', icon: Bell, label: t('field.tabAlerts'), badge: unseen },
  ]

  const title = selected
    ? childLabel(selected, locale)
    : tab === 'home'
      ? t('field.hello', { name: pickText(locale, user.name, user.nameHi).split(/\s+/)[0] })
      : t({ capture: 'field.tileCapture', queue: 'field.queueTitle', cases: 'field.casesTitle', alerts: 'alerts.title' }[tab])
  const subtitle = `${t(`roles.${user.role}`)}${user.districtId ? ` · ${districtLabel(user.districtId, locale)}` : ''}`

  return (
      <div
        className={
          framed
            ? 'relative mx-auto flex h-[min(780px,calc(100vh-9rem))] min-h-[560px] w-full max-w-[400px] flex-col overflow-hidden rounded-2xl border border-slate-300 bg-slate-50 sm:rounded-[2.6rem] sm:border-[10px] sm:border-slate-900 sm:shadow-2xl'
            : 'field-fullscreen relative flex h-full w-full flex-col overflow-hidden bg-[#f3f6f8]'
        }
        role="region"
        aria-label={t('field.deviceLabel')}
      >
        <HeadsUp banners={banners} onOpen={(id) => setOpenCase(id)} onDismiss={dismiss} />
        {/* status bar: drawn only where the phone itself is drawn (the portal, a wide screen); a real phone has its own */}
        <div className={`items-center justify-between bg-brand-700 px-6 pb-0.5 pt-2 text-xs font-semibold text-white ${framed ? 'flex' : 'hidden lg:flex'}`}>
          <span className="tabular-nums">
            {clock.toLocaleTimeString(locale === 'hi' ? 'hi-IN' : 'en-IN', { hour: '2-digit', minute: '2-digit' })}
          </span>
          <span className="flex items-center gap-1.5">
            <Signal aria-hidden size={13} className={online ? '' : 'opacity-40'} />
            {online ? <Wifi aria-hidden size={13} /> : <WifiOff aria-hidden size={13} />}
            <BatteryFull aria-hidden size={15} />
          </span>
        </div>
        {/* app bar */}
        <div className="field-appbar flex items-center gap-2 bg-brand-700 px-3 py-2.5 text-white">
          {selected ? (
            <button
              type="button"
              className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full hover:bg-white/15"
              onClick={() => setOpenCase(null)}
              aria-label={t('common.back')}
            >
              <ChevronLeft aria-hidden size={22} />
            </button>
          ) : null}
          <div className="min-w-0 flex-1 pl-1">
            <p className="truncate text-lg font-bold leading-tight">{title}</p>
            <p className="truncate text-xs text-white/85">{selected ? selected.childId : subtitle}</p>
          </div>
          <button
            type="button"
            onClick={() => setSimOffline((value) => !value)}
            aria-pressed={!online}
            title={t('field.toggleHint')}
            className={`inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full px-3 text-xs font-bold ${
              online ? 'bg-white/15 text-white' : 'bg-amber-300 text-amber-950'
            }`}
          >
            {online ? <Wifi aria-hidden size={14} /> : <WifiOff aria-hidden size={14} />}
            {online ? t('field.online') : t('field.offline')}
          </button>
          {onAccount ? (
            <button
              type="button"
              onClick={onAccount}
              aria-label={t('mobile.account')}
              className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white text-sm font-bold text-brand-800"
            >
              {pickText(locale, user.name, user.nameHi).slice(0, 1) || <UserRound aria-hidden size={18} />}
            </button>
          ) : null}
        </div>
        {!online ? (
          <p className="bg-amber-50 px-4 py-2 text-sm text-amber-950" role="status">
            {t('field.offlineBanner')}
          </p>
        ) : null}
        {syncing ? (
          <div className="bg-sky-50 px-4 py-2 text-sm text-sky-950" role="status" aria-live="polite">
            <p className="flex items-center gap-2 font-semibold">
              <RefreshCw aria-hidden size={14} className="animate-spin" />
              {t('field.syncing', { done: syncing.done, total: syncing.total })}
            </p>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-sky-100">
              <div
                className="h-full rounded-full bg-sky-600 transition-all"
                style={{ width: `${(syncing.done / Math.max(1, syncing.total)) * 100}%` }}
              />
            </div>
          </div>
        ) : null}
        {synced.length > 0 && !syncing ? (
          <p className="flex items-start gap-2 bg-brand-50 px-4 py-2 text-sm text-brand-800" role="status">
            <CircleCheck aria-hidden size={16} className="mt-0.5 shrink-0" />
            <span>{t('field.synced', { count: synced.length, ids: synced.join(', ') })}</span>
          </p>
        ) : null}

        {/* screen */}
        <div ref={screenRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
          {selected ? (
            <CaseView childCase={selected} onOpenFull={onOpenFull} />
          ) : tab === 'home' ? (
            <HomeScreen
              canCapture={canCapture}
              queueCount={fieldQueue.length}
              rows={queue}
              alertCount={unseen}
              online={online}
              onGo={(next) => go(next, next === 'cases')}
              onSync={startSync}
              onOpen={(id) => setOpenCase(id)}
            />
          ) : tab === 'capture' && canCapture ? (
            <CaptureScreen
              online={online}
              onSaved={(name) => {
                setTab('queue')
                if (online && mobileConfig.sync.autoSendOnSave) setAutoSync(true)
                else push('queued', { name }, { tone: 'warn' })
              }}
            />
          ) : tab === 'queue' && canCapture ? (
            <QueueScreen online={online} busy={Boolean(syncing)} onSync={startSync} onCapture={() => go('capture')} />
          ) : tab === 'alerts' ? (
            <AlertsScreen alerts={alerts} onOpen={(id) => setOpenCase(id)} />
          ) : (
            <CasesScreen key={String(onlyTodo)} rows={records} todo={queue} onlyTodo={onlyTodo} onOpen={(id) => setOpenCase(id)} />
          )}
        </div>

        {/* tab bar */}
        <nav className="field-tabbar grid border-t border-slate-200 bg-white pt-1" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }} aria-label={t('field.appName')}>
          {tabs.map(({ id, icon: Icon, label, badge }) => {
            const active = !selected && tab === id
            return (
              <button
                key={id}
                type="button"
                onClick={() => go(id)}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-15 min-w-0 cursor-pointer flex-col items-center justify-center gap-0.5 text-xs font-semibold ${active ? 'text-brand-800' : 'text-slate-600'}`}
              >
                <span
                  className={`relative flex items-center justify-center rounded-full ${
                    id === 'capture' ? 'h-8 w-14 bg-brand-700 text-white' : `h-8 w-14 ${active ? 'bg-brand-100' : ''}`
                  }`}
                >
                  <Icon aria-hidden size={id === 'capture' ? 24 : 21} />
                  {badge ? (
                    <span className="absolute -top-1 left-[56%] min-w-5 rounded-full border-2 border-white bg-red-700 px-1 text-center text-[11px] leading-4 text-white">{badge}</span>
                  ) : null}
                </span>
                <span className="max-w-full truncate px-0.5">{label}</span>
              </button>
            )
          })}
        </nav>
      </div>
  )
}

/** The child's photograph, or the first letter of the name. */
function Face({ childCase, className = 'h-12 w-12 text-lg' }: { childCase: ChildCase; className?: string }) {
  const { locale } = useStore()
  const photo = childCase.photoDataUrl || demoPortrait(childCase)
  return photo ? (
    <img src={photo} alt="" className={`shrink-0 rounded-full object-cover ${className}`} />
  ) : (
    <span aria-hidden="true" className={`flex shrink-0 items-center justify-center rounded-full bg-brand-100 font-bold text-brand-800 ${className}`}>
      {childLabel(childCase, locale).slice(0, 1)}
    </span>
  )
}

/** One child in a list: who, which stage, and whether the case is late. */
function CaseRow({ childCase, onOpen }: { childCase: ChildCase; onOpen: (id: string) => void }) {
  const { t } = useTranslation()
  const { locale, settings } = useStore()
  return (
    <button type="button" onClick={() => onOpen(childCase.id)} className="flex min-h-20 w-full cursor-pointer items-center gap-3 px-3 py-3 text-left active:bg-slate-100">
      <Face childCase={childCase} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-bold leading-snug">{childLabel(childCase, locale)}</span>
        <span className="block truncate text-sm text-slate-600">
          {t('case.years', { age: childCase.age })} · {districtLabel(childCase.districtId, locale)}
        </span>
        <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs [&>span:first-child]:min-h-6 [&>span:first-child]:px-2">
          <StatusPill status={childCase.status} />
          {isLate(childCase, settings) ? (
            <span className="inline-flex items-center gap-1 font-semibold text-red-700">
              <Clock3 aria-hidden size={13} />
              {t('work.late', { count: daysOnClock(childCase, settings), limit: stepLimit(childCase, settings) })}
            </span>
          ) : null}
        </span>
      </span>
      <ChevronRight aria-hidden size={20} className="shrink-0 text-slate-400" />
    </button>
  )
}

const listBox = 'divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white'

function HomeScreen({
  canCapture,
  queueCount,
  rows,
  alertCount,
  online,
  onGo,
  onSync,
  onOpen,
}: {
  canCapture: boolean
  queueCount: number
  rows: ChildCase[]
  alertCount: number
  online: boolean
  onGo: (tab: Tab) => void
  onSync: () => void
  onOpen: (id: string) => void
}) {
  const { t } = useTranslation()
  const { settings } = useStore()
  // The late ones first; otherwise the order of the work list.
  const first = [...rows].sort((a, b) => Number(isLate(b, settings)) - Number(isLate(a, settings))).slice(0, 3)
  const canAsk = notificationsSupported() && Notification.permission === 'default'
  return (
    <div className="grid gap-4">
      {canCapture ? (
        <button type="button" onClick={() => onGo('capture')} className="flex min-h-24 cursor-pointer items-center gap-4 rounded-2xl bg-brand-700 p-4 text-left text-white active:bg-brand-800">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-white/15">
            <Camera aria-hidden size={28} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-xl font-bold leading-tight">{t('field.tileCapture')}</span>
            <span className="block text-sm text-white/90">{t('field.captureHint')}</span>
          </span>
          <ChevronRight aria-hidden size={22} className="shrink-0" />
        </button>
      ) : null}

      <div className="grid grid-cols-2 gap-3">
        <button type="button" onClick={() => onGo('cases')} className="flex min-h-20 cursor-pointer items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 text-left active:bg-slate-100">
          <ListChecks aria-hidden size={24} className="shrink-0 text-brand-700" />
          <span className="min-w-0">
            <span className="block text-2xl font-bold leading-none tabular-nums">{rows.length}</span>
            <span className="mt-1 block text-sm leading-tight">{t('field.tileCases')}</span>
          </span>
        </button>
        <button type="button" onClick={() => onGo('alerts')} className="flex min-h-20 cursor-pointer items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 text-left active:bg-slate-100">
          <Bell aria-hidden size={24} className={`shrink-0 ${alertCount ? 'text-red-700' : 'text-brand-700'}`} />
          <span className="min-w-0">
            <span className="block text-2xl font-bold leading-none tabular-nums">{alertCount}</span>
            <span className="mt-1 block text-sm leading-tight">{t('field.newAlerts')}</span>
          </span>
        </button>
      </div>

      {canCapture && queueCount > 0 ? (
        <div className="flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-3">
          <button type="button" onClick={() => onGo('queue')} className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-3 text-left">
            <Inbox aria-hidden size={22} className="shrink-0 text-amber-800" />
            <span className="text-sm font-semibold leading-snug">{online ? t('field.waiting', { count: queueCount }) : t('field.waitingOffline', { count: queueCount })}</span>
          </button>
          {online ? (
            <button type="button" onClick={onSync} className="inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-ink px-4 text-sm font-bold text-white">
              <RefreshCw aria-hidden size={16} />
              {t('field.send')}
            </button>
          ) : null}
        </div>
      ) : null}

      <section className="grid gap-2" aria-labelledby="phone-first">
        <div className="flex items-center justify-between">
          <h2 id="phone-first" className="text-lg font-bold">{t('field.doFirst')}</h2>
          {rows.length > first.length ? (
            <button type="button" onClick={() => onGo('cases')} className="min-h-11 cursor-pointer px-1 text-sm font-semibold text-brand-800">
              {t('field.seeAll', { count: rows.length })}
            </button>
          ) : null}
        </div>
        {first.length ? (
          <ul className={listBox}>
            {first.map((row) => (
              <li key={row.id}><CaseRow childCase={row} onOpen={onOpen} /></li>
            ))}
          </ul>
        ) : (
          <Nothing text={t('field.allDone')} />
        )}
      </section>

      {canAsk ? <NotificationCard /> : null}
    </div>
  )
}

function Nothing({ text }: { text: string }) {
  return (
    <div className="grid justify-items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-8 text-center text-slate-700">
      <CircleCheck aria-hidden size={32} className="text-brand-700" />
      <p>{text}</p>
    </div>
  )
}

interface CaptureForm {
  name: string
  dob: string
  age: string
  rescueDate: string
  rescueTime: string
  gender: Gender | ''
  religion: string
  aadhaarLast4: string
  /** The sub-district as typed. */
  block: string
  rescuePlace: string
  employerName: string
  natureOfWork: string
  rescueAgencies: RescueAgency[]
  guardianName: string
  guardianPhone: string
  noPhone: boolean
  note: string
}

const emptyCapture = (): CaptureForm => ({
  name: '',
  dob: '',
  age: '',
  gender: '',
  religion: '',
  aadhaarLast4: '',
  block: '',
  rescuePlace: '',
  employerName: '',
  natureOfWork: '',
  rescueAgencies: [],
  guardianName: '',
  guardianPhone: '',
  noPhone: false,
  note: '',
  rescueDate: todayISO(),
  rescueTime: timeNow(),
})

/** Fields whose message is filed under a shorter name. */
const ERROR_KEY: Partial<Record<keyof CaptureForm, string>> = { employerName: 'employer', natureOfWork: 'work', rescueAgencies: 'agency', guardianName: 'guardian', block: 'block', guardianPhone: 'phone', noPhone: 'phone' }

function CaptureScreen({ online, onSaved }: { online: boolean; onSaved: (name: string) => void }) {
  const { t } = useTranslation()
  const { user, cases, locale, queueRescue, notify } = useStore()
  const { busy, run } = useBusySubmit()
  const [form, setForm] = useState<CaptureForm>(emptyCapture)
  const [position, setPosition] = useState<Position | null>(null)
  const [locating, setLocating] = useState(true)
  const [photo, setPhoto] = useState('')
  const [photoBusy, setPhotoBusy] = useState(false)
  const [errors, setErrors] = useState<string[]>([])
  const [step, setStep] = useState(0)

  const locate = useCallback(() => {
    setLocating(true)
    void getPosition().then((pos) => {
      setPosition(pos)
      setLocating(false)
    })
  }, [])

  useEffect(() => {
    locate()
  }, [locate])

  const set = <K extends keyof CaptureForm>(key: K, value: CaptureForm[K]) => {
    setForm((f) => ({ ...f, [key]: value }))
    // The message under a field goes away once the officer fills it in.
    setErrors((list) => list.filter((item) => item !== (ERROR_KEY[key] ?? key)))
  }
  const duplicates = useMemo(
    () =>
      findEarlier(
        { ...form, age: Number(form.age) || 0, districtId: user?.districtId ?? '', profile: { fatherName: '', motherName: '' } },
        cases,
      ),
    [cases, form, user?.districtId],
  )

  async function takePhoto(source: File | string) {
    setPhotoBusy(true)
    const now = new Date()
    const pos = position
    const lines = [
      `CLTS · ${user?.name ?? ''}`,
      formatDateTime(now.toISOString(), 'en'),
      pos && pos.source === 'device'
        ? `GPS ${pos.lat.toFixed(5)}, ${pos.lng.toFixed(5)} ±${pos.accuracy} m`
        : `Sample GPS ${(pos?.lat ?? 24.796).toFixed(3)}, ${(pos?.lng ?? 84.991).toFixed(3)}`,
    ]
    try {
      setPhoto(await watermarkPhoto(source, lines))
    } catch {
      setErrors(['photo'])
    } finally {
      setPhotoBusy(false)
    }
  }

  // The first screen asks about the child, the second about the rescue.
  const lacking = (screen: number) => {
    const age = Number(form.age)
    return (
      screen === 0
        ? [
            !form.name.trim() && 'name',
            !(age > 0 && age < 18) && 'age',
            !form.gender && 'gender',
            !form.religion && 'religion',
            Boolean(form.aadhaarLast4) && form.aadhaarLast4.length !== 4 && 'aadhaar',
          ]
        : [
            !form.rescueDate && 'rescueDate',
            form.rescueDate && form.rescueDate > todayISO() && 'rescueDate',
            form.dob && form.rescueDate && form.dob > form.rescueDate && 'age',
            !form.rescuePlace.trim() && 'rescuePlace',
            !form.block.trim() && 'block',
            !form.employerName.trim() && 'employer',
            !form.natureOfWork.trim() && 'work',
            form.rescueAgencies.length === 0 && 'agency',
            !form.guardianName.trim() && 'guardian',
            !form.noPhone && !/^\d{10}$/.test(form.guardianPhone) && 'phone',
          ]
    ).filter(Boolean) as string[]
  }

  function save() {
    const age = Number(form.age)
    const missing = [...lacking(0), ...lacking(1)]
    setErrors(missing)
    const gender = form.gender
    if (missing.length || !gender) {
      notify('common.required', 'danger')
      return
    }
    const pos = position ?? { lat: 24.796, lng: 84.991, accuracy: 0, source: 'sample' as const }
    void run(() => {
      queueRescue({
        name: form.name.trim(),
        dob: form.dob,
        age,
        rescueDate: form.rescueDate,
        rescueTime: form.rescueTime,
        gender,
        rescuePlace: form.rescuePlace.trim(),
        employerName: form.employerName.trim(),
        natureOfWork: form.natureOfWork.trim(),
        rescueAgencies: form.rescueAgencies,
        guardianName: form.guardianName.trim(),
        guardianPhone: form.noPhone ? '' : form.guardianPhone,
        noPhone: form.noPhone,
        religion: form.religion,
        aadhaarLast4: form.aadhaarLast4,
        blockId: placeId('block', user?.districtId ?? 'gaya', form.block),
        note: form.note.trim(),
        lat: pos.lat,
        lng: pos.lng,
        accuracy: pos.accuracy,
        gpsSource: pos.source,
        photoDataUrl: photo,
      })
      setForm(emptyCapture())
      setPhoto('')
      setStep(0)
      onSaved(form.name.trim())
    })
  }

  const err = (key: string) =>
    errors.includes(key) ? (
      <span className="mt-1 block text-sm text-red-800">{t(key === 'age' ? 'field.ageError' : `errors.${key}`)}</span>
    ) : null

  function next() {
    const missing = lacking(step)
    setErrors(missing)
    if (missing.length) notify('common.required', 'danger')
    else setStep((current) => current + 1)
  }

  return (
    <BusyForm busy={busy} className="grid gap-3">
      <div>
        <div className="flex gap-1.5" aria-hidden="true">
          {[0, 1, 2].map((item) => (
            <span key={item} className={`h-1.5 flex-1 rounded-full ${item <= step ? 'bg-brand-700' : 'bg-slate-300'}`} />
          ))}
        </div>
        <h2 className="mt-3 text-xl font-bold leading-tight">{[t('field.stepChild'), t('field.stepRescue'), t('field.stepPhoto')][step]}</h2>
        <p className="mt-0.5 text-sm text-slate-600">
          {t('field.stepOf', { step: step + 1 })} · {online ? t('field.captureOnline') : t('field.captureOffline')}
        </p>
      </div>

      {step === 2 ? (
      <>
      <section className="rounded-2xl border border-slate-200 bg-white p-3">
        <p className="flex items-center gap-2 font-semibold">
          <MapPin aria-hidden size={18} />
          {t('field.location')}
        </p>
        <p className="mt-1 text-sm font-semibold">{formatDateTime(new Date().toISOString(), locale)}</p>
        <p className="mt-1 text-sm" aria-live="polite">
          {locating
            ? t('field.locating')
            : position?.source === 'device'
              ? t('field.gpsDevice', { lat: position.lat.toFixed(5), lng: position.lng.toFixed(5), acc: position.accuracy })
              : t('field.gpsSample')}
        </p>
        {!locating ? (
          <button type="button" className="mt-1 min-h-10 cursor-pointer text-sm font-semibold text-brand-800" onClick={locate}>
            {t('field.relocate')}
          </button>
        ) : null}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-3">
        <p className="flex items-center gap-2 font-semibold">
          <Camera aria-hidden size={18} />
          {t('field.photo')}
        </p>
        {photo ? (
          <img src={photo} alt={t('field.photoAlt')} className="mt-2 w-full rounded-xl border border-slate-200" />
        ) : (
          <p className="mt-1 text-sm text-slate-700">{photoBusy ? t('field.photoBusy') : t('field.photoHelp')}</p>
        )}
        <div className="mt-2 grid grid-cols-2 gap-2">
          <label className="inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl bg-brand-700 px-3 text-sm font-semibold text-white">
            <Camera aria-hidden size={16} />
            {photo ? t('field.retake') : t('field.takePhoto')}
            <input
              type="file"
              accept="image/*"
              capture="environment"
              className="sr-only"
              disabled={photoBusy}
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (file) void takePhoto(file)
                event.target.value = ''
              }}
            />
          </label>
          <button
            type="button"
            disabled={photoBusy}
            onClick={() => void takePhoto(publicUrl('/child-placeholder.svg'))}
            className="inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold"
          >
            <ImagePlus aria-hidden size={16} />
            {t('field.samplePhoto')}
          </button>
        </div>
        {errors.includes('photo') ? <p className="mt-1 text-sm text-red-800">{t('field.photoFailed')}</p> : null}
      </section>
      </>
      ) : null}

      {step < 2 ? (
      <section className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-3">
        {step === 0 ? (
        <>
        <label className="block">
          <span className="mb-1 block font-semibold">{t('case.name')} *</span>
          <input className={fieldInput} value={form.name} onChange={(e) => set('name', e.target.value)} autoComplete="off" />
          {err('name')}
        </label>
        <BirthDateInput
          big
          label={t('case.dob')}
          value={form.dob}
          onChange={(dob) => {
            // An age typed by hand stays until the date of birth is complete.
            if (dob || form.dob) set('age', dob ? String(Math.max(0, ageFromDob(dob))) : '')
            set('dob', dob)
          }}
        />
        {duplicates[0] ? <p className="rounded-xl bg-amber-50 p-2 text-sm text-amber-950">{t('field.duplicate', { id: (autoEarlier({ ...form, age: Number(form.age) || 0, districtId: user?.districtId ?? '', profile: { fatherName: '', motherName: '' } }, cases) ?? duplicates[0]).childId })}</p> : null}
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="mb-1 block font-semibold">{t('case.age')} *</span>
            <input className={`${fieldInput} read-only:bg-slate-100`} inputMode="numeric" readOnly={Boolean(form.dob)} value={form.age} onChange={(e) => set('age', e.target.value.replace(/\D/g, '').slice(0, 2))} />
            {err('age')}
          </label>
          <label className="block">
            <span className="mb-1 block font-semibold">{t('case.gender')} *</span>
            <select className={fieldInput} value={form.gender} onChange={(e) => set('gender', e.target.value as Gender)}>
              <option value="">{t('common.select')}</option>
              {(['female', 'male', 'other'] as Gender[]).map((g) => (
                <option key={g} value={g}>
                  {t(`gender.${g}`)}
                </option>
              ))}
            </select>
            {err('gender')}
          </label>
          <label className="block">
            <span className="mb-1 block font-semibold">{t('case.religion')} *</span>
            <select className={fieldInput} value={form.religion} onChange={(e) => set('religion', e.target.value)}>
              <option value="">{t('common.select')}</option>
              {[...religions, 'unknown'].map((item) => (
                <option key={item} value={item}>{t(`religion.${item}`)}</option>
              ))}
            </select>
            {err('religion')}
          </label>
          <label className="block">
            <span className="mb-1 block font-semibold">{t('field.aadhaar')}</span>
            <input className={fieldInput} inputMode="numeric" maxLength={4} value={form.aadhaarLast4} onChange={(e) => set('aadhaarLast4', e.target.value.replace(/\D/g, ''))} />
            {err('aadhaar')}
          </label>
        </div>
        </>
        ) : (
        <>
        <div className="grid grid-cols-2 items-end gap-2">
          <label className="block">
            <span className="mb-1 block font-semibold">{t('case.rescueDate')} *</span>
            <input className={fieldInput} type="date" value={form.rescueDate} onChange={(e) => set('rescueDate', e.target.value)} />
          </label>
          <label className="block">
            <span className="mb-1 block font-semibold">{t('field.rescueTime')}</span>
            <input className={fieldInput} type="time" value={form.rescueTime} onChange={(e) => set('rescueTime', e.target.value)} />
          </label>
        </div>
        {err('rescueDate')}
        <label className="block">
          <span className="mb-1 block font-semibold">{t('case.place')} *</span>
          <input className={fieldInput} value={form.rescuePlace} onChange={(e) => set('rescuePlace', e.target.value)} />
          {err('rescuePlace')}
        </label>
        <label className="block">
          <span className="mb-1 block font-semibold">{t('case.block')} *</span>
          <input className={fieldInput} value={form.block} onChange={(e) => set('block', e.target.value)} />
          {err('block')}
        </label>
        <label className="block">
          <span className="mb-1 block font-semibold">{t('case.employer')} *</span>
          <input className={fieldInput} value={form.employerName} onChange={(e) => set('employerName', e.target.value)} />
          {err('employer')}
        </label>
        <label className="block">
          <span className="mb-1 block font-semibold">{t('case.work')} *</span>
          <input className={fieldInput} value={form.natureOfWork} onChange={(e) => set('natureOfWork', e.target.value)} />
          {err('work')}
        </label>
        <MultiPills
          label={`${t('case.agency')} *`}
          hint={t('form.chooseAll')}
          error={errors.includes('agency') ? t('errors.agency') : undefined}
          value={form.rescueAgencies}
          options={agencies}
          text={(item) => t(`agency.${item}`)}
          onChange={(value) => set('rescueAgencies', value)}
        />
        <label className="block">
          <span className="mb-1 block font-semibold">{t('case.guardian')} *</span>
          <input className={fieldInput} value={form.guardianName} onChange={(e) => set('guardianName', e.target.value)} />
          {err('guardian')}
        </label>
        <div className="grid gap-1">
          <label className="block">
            <span className="mb-1 block font-semibold">{form.noPhone ? t('case.phone') : `${t('case.phone')} *`}</span>
            <input
              className={`${fieldInput} disabled:bg-slate-200 disabled:text-slate-600`}
              inputMode="tel"
              maxLength={10}
              disabled={form.noPhone}
              placeholder={form.noPhone ? t('form.noPhoneShort') : undefined}
              value={form.noPhone ? '' : form.guardianPhone}
              onChange={(e) => set('guardianPhone', e.target.value.replace(/\D/g, ''))}
            />
            {err('phone')}
          </label>
          <label className="flex min-h-11 items-center gap-3 font-semibold">
            <input type="checkbox" className="h-5 w-5" checked={form.noPhone} onChange={(e) => set('noPhone', e.target.checked)} />
            {t('form.noPhone')}
          </label>
        </div>
        <label className="block">
          <span className="mb-1 block font-semibold">{t('field.note')}</span>
          <textarea className={`${fieldInput} min-h-20 py-2`} value={form.note} onChange={(e) => set('note', e.target.value)} />
        </label>
        </>
        )}
      </section>
      ) : null}

      <div className={`sticky -bottom-4 -mx-4 grid gap-2 border-t border-slate-200 bg-white px-4 py-3 ${step > 0 ? 'grid-cols-[1fr_2fr]' : ''}`}>
        {step > 0 ? (
          <button type="button" onClick={() => setStep((current) => current - 1)} className="inline-flex min-h-14 cursor-pointer items-center justify-center rounded-xl border border-slate-300 bg-white px-4 text-lg font-bold">
            {t('field.back')}
          </button>
        ) : null}
        {step < 2 ? (
          <button type="button" onClick={next} className="inline-flex min-h-14 cursor-pointer items-center justify-center rounded-xl bg-brand-700 px-4 text-lg font-bold text-white">
            {t('field.next')}
          </button>
        ) : (
          <button
            type="button"
            onClick={save}
            disabled={photoBusy || busy}
            className="inline-flex min-h-14 cursor-pointer items-center justify-center gap-2 rounded-xl bg-brand-700 px-4 text-lg font-bold text-white disabled:opacity-60"
          >
            {online ? t('field.saveSend') : t('field.saveOffline')}
          </button>
        )}
      </div>
      <p className="text-center text-xs text-slate-600">
        {t('field.captureFoot', { date: formatDate(new Date().toISOString().slice(0, 10), locale) })}
      </p>
    </BusyForm>
  )
}

function QueueScreen({ online, busy, onSync, onCapture }: { online: boolean; busy: boolean; onSync: () => void; onCapture: () => void }) {
  const { t } = useTranslation()
  const { fieldQueue, locale, discardQueued } = useStore()
  const [confirm, setConfirm] = useState<string | null>(null)
  return (
    <div className="grid gap-3">
      <p className="text-sm text-slate-700">{t('field.queueLede')}</p>
      {fieldQueue.length === 0 ? (
        <div className="grid gap-2 rounded-2xl border border-dashed border-slate-300 bg-white p-4 text-center">
          <p>{t('field.queueEmpty')}</p>
          <button type="button" onClick={onCapture} className="min-h-12 cursor-pointer font-semibold text-brand-800">
            {t('field.tileCapture')}
          </button>
        </div>
      ) : (
        <>
          <ul className="grid gap-2">
            {fieldQueue.map((item) => (
              <li key={item.id} className="flex gap-3 rounded-2xl border border-slate-200 bg-white p-3">
                {item.photoDataUrl ? (
                  <img src={item.photoDataUrl} alt="" className="h-16 w-16 shrink-0 rounded-lg object-cover" />
                ) : (
                  <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-slate-100">
                    <Camera aria-hidden size={20} className="text-slate-400" />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">
                    {item.name} · {t('case.years', { age: item.age })}
                  </p>
                  <p className="truncate text-sm text-slate-700">{item.rescuePlace}</p>
                  <p className="text-xs text-slate-600">
                    {formatDateTime(item.capturedAt, locale)} · {item.gpsSource === 'device' ? 'GPS' : t('field.sampleShort')}
                  </p>
                  {confirm === item.id ? (
                    <span className="mt-1 flex gap-3 text-sm">
                      <button type="button" className="min-h-9 cursor-pointer font-semibold text-red-800" onClick={() => discardQueued(item.id)}>
                        {t('field.discardYes')}
                      </button>
                      <button type="button" className="min-h-9 cursor-pointer font-semibold" onClick={() => setConfirm(null)}>
                        {t('common.cancel')}
                      </button>
                    </span>
                  ) : null}
                </div>
                {confirm !== item.id ? (
                  <button
                    type="button"
                    disabled={busy}
                    className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-slate-600 hover:bg-red-50 hover:text-red-800"
                    onClick={() => setConfirm(item.id)}
                    aria-label={t('field.discard')}
                  >
                    <Trash2 aria-hidden size={18} />
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
          <button
            type="button"
            disabled={!online || busy}
            onClick={onSync}
            className="inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl bg-sky-700 px-4 font-semibold text-white disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-700"
          >
            <RefreshCw aria-hidden size={18} className={busy ? 'animate-spin' : ''} />
            {online ? t('field.syncNow', { count: fieldQueue.length }) : t('field.waitingNetwork')}
          </button>
        </>
      )}
    </div>
  )
}

function CasesScreen({ rows, todo, onlyTodo, onOpen }: { rows: ChildCase[]; todo: ChildCase[]; onlyTodo: boolean; onOpen: (id: string) => void }) {
  const { t } = useTranslation()
  const [only, setOnly] = useState(onlyTodo)
  const shown = only ? todo : rows
  return (
    <div className="grid content-start gap-3">
      <div role="group" aria-label={t('field.show')} className="grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-white p-1">
        {[false, true].map((value) => (
          <button key={String(value)} type="button" aria-pressed={only === value} onClick={() => setOnly(value)} className={`min-h-11 cursor-pointer rounded-lg px-2 text-sm font-semibold ${only === value ? 'bg-ink text-white' : 'text-slate-700 active:bg-slate-100'}`}>
            {t(value ? 'field.showTodo' : 'field.showAll', { count: value ? todo.length : rows.length })}
          </button>
        ))}
      </div>
      {shown.length === 0 ? <Nothing text={t('field.allDone')} /> : (
        <ul className={listBox}>
          {shown.map((row) => (
            <li key={row.id}><CaseRow childCase={row} onOpen={onOpen} /></li>
          ))}
        </ul>
      )}
    </div>
  )
}

const ALERT_LOOK = {
  danger: { icon: TriangleAlert, box: 'bg-red-50 text-red-700' },
  warn: { icon: Clock3, box: 'bg-amber-50 text-amber-800' },
  info: { icon: Bell, box: 'bg-sky-50 text-sky-800' },
} as const

function AlertsScreen({ alerts, onOpen }: { alerts: ReturnType<typeof alertsFor>; onOpen: (id: string) => void }) {
  const { t } = useTranslation()
  const { cases, locale, markAlertSeen, seenAlerts } = useStore()
  if (alerts.length === 0) return <Nothing text={t('alerts.empty')} />
  return (
    <ul className={listBox}>
      {alerts.map((item) => {
        const look = ALERT_LOOK[item.tone]
        const childCase = cases.find((row) => row.id === item.caseId)
        const seen = seenAlerts.includes(item.id)
        return (
          <li key={item.id}>
            <button
              type="button"
              onClick={() => {
                markAlertSeen(item.id)
                onOpen(item.caseId)
              }}
              className="flex min-h-20 w-full cursor-pointer items-center gap-3 px-3 py-3 text-left active:bg-slate-100"
            >
              <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${look.box}`}>
                <look.icon aria-hidden size={20} />
              </span>
              <span className="min-w-0 flex-1">
                <span className={`block leading-snug ${seen ? '' : 'font-bold'}`}>{t(`alerts.${item.kind}`, { id: item.childId })}</span>
                <span className="block truncate text-sm text-slate-600">
                  {childCase ? childLabel(childCase, locale) : item.childId} · {formatDate(item.at, locale)}
                </span>
              </span>
              {seen ? null : <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-red-700"><span className="sr-only">{t('table.dtNew')}</span></span>}
              <ChevronRight aria-hidden size={20} className="shrink-0 text-slate-400" />
            </button>
          </li>
        )
      })}
    </ul>
  )
}

function PhoneOrder({ childCase }: { childCase: ChildCase }) {
  const { t } = useTranslation()
  const { locale, passCwcOrder, saveRecord, transferCase, notify } = useStore()
  const { busy, run } = useBusySubmit()
  const [producedOn, setProducedOn] = useState(todayISO())
  const [note, setNote] = useState('')
  const home = livesIn(childCase)
  const [outcome, setOutcome] = useState<CwcOutcome>(home ? 'cci' : 'family')
  const [transferTo, setTransferTo] = useState('')
  const [fit, setFit] = useState('')
  const [institution, setInstitution] = useState(home)
  const [orderDate, setOrderDate] = useState(todayISO())
  const [problem, setProblem] = useState('')
  const producedHours = childCase.producedOn ? Math.round(hoursSince(childCase.rescueDate) - hoursSince(childCase.producedOn)) : null
  const stop = (key: string) => {
    setProblem(key)
    notify(key, 'danger')
  }
  return (
    <BusyForm busy={busy} className="grid gap-2 rounded-2xl border-2 border-brand-600 bg-white p-3">
      <p className="font-semibold">{t('cwc.summary')}</p>
      <p className="text-sm">
        {childCase.childId} · {t('case.years', { age: childCase.age })} · {districtLabel(childCase.districtId, locale)}
      </p>
      <p className="text-sm">{pickText(locale, childCase.rescuePlace, childCase.rescuePlaceHi)}</p>
      <p className="text-sm">
        {producedHours === null ? t('cwc.notProduced') : producedHours <= 24 ? t('cwc.within24') : t('cwc.late24', { hours: producedHours })}
      </p>
      <p className="text-sm">{t('sir.progress', sirProgress(childCase.sir))}</p>
      {!childCase.producedOn && outcome !== 'transfer' ? (
        <label className="block">
          <span className="mb-1 block font-semibold">{t('case.produced')}</span>
          <input className={fieldInput} type="date" value={producedOn} onChange={(event) => setProducedOn(event.target.value)} />
        </label>
      ) : null}
      <label className="block">
        <span className="mb-1 block font-semibold">{t('cwc.note')}</span>
        <textarea className={`${fieldInput} min-h-20 py-2`} value={note} onChange={(event) => setNote(event.target.value)} />
      </label>
      <fieldset className="grid gap-2">
        <legend className="font-semibold">{t('cwc.four')}</legend>
        {(Object.keys(CWC_OUTCOMES) as CwcOutcome[]).map((key) => (
          <label key={key} className={`flex min-h-11 items-center gap-2 rounded-xl border px-3 text-sm font-semibold ${outcome === key ? 'border-brand-700 bg-brand-50' : 'border-slate-300'}`}>
            <input type="radio" name={`outcome-${childCase.id}`} checked={outcome === key} onChange={() => setOutcome(key)} />
            {t(CWC_OUTCOMES[key].label)}
          </label>
        ))}
      </fieldset>
      {outcome === 'cci' ? (
        <label className="block">
          <span className="mb-1 block font-semibold">{t('cwc.institution')}</span>
          <InstitutionSelect className="min-h-12 rounded-xl text-base" districtId={childCase.districtId} value={institution} onChange={setInstitution} />
        </label>
      ) : null}
      {outcome === 'fit' ? (
        <label className="block">
          <span className="mb-1 block font-semibold">{t('cwc.fit')}</span>
          <input className={fieldInput} value={fit} onChange={(event) => setFit(event.target.value)} />
        </label>
      ) : null}
      {outcome === 'transfer' ? (
        <label className="block">
          <span className="mb-1 block font-semibold">{t('cwc.transferTo')}</span>
          <select className={fieldInput} value={transferTo} onChange={(event) => setTransferTo(event.target.value)}>
            <option value="">{t('common.select')}</option>
            {districts.filter((item) => item.id !== childCase.districtId).map((item) => (
              <option key={item.id} value={item.id}>
                {pickText(locale, item.name, item.nameHi)}
              </option>
            ))}
          </select>
          <span className="mt-1 block text-sm text-slate-600">{t('cwc.transferHelp')}</span>
        </label>
      ) : null}
      <label className="block">
        <span className="mb-1 block font-semibold">{t('cwc.orderDate')}</span>
        <input className={fieldInput} type="date" value={orderDate} onChange={(event) => setOrderDate(event.target.value)} />
      </label>
      {problem ? <p className="text-sm text-red-800">{t(problem)}</p> : null}
      <button
        type="button"
        disabled={busy}
        onClick={() => {
          if (outcome !== 'transfer' && !sirFiled(childCase.sir)) return stop('cwc.needSir')
          if (!note.trim()) return stop('cwc.needNote')
          if (outcome === 'cci' && !institution) return stop('cwc.needInstitution')
          if (outcome === 'fit' && !fit.trim()) return stop('cwc.needFit')
          if (outcome === 'transfer' && !transferTo) return stop('cwc.needTransfer')
          if (!orderDate) return stop('cwc.needOrderDate')
          setProblem('')
          void run(() => {
            if (outcome === 'transfer') {
              transferCase(childCase.id, { toDistrictId: transferTo, date: orderDate, note: note.trim(), noteHi: note.trim() })
              return
            }
            if (!childCase.producedOn) {
              if (!producedOn) {
                stop('cwc.needProduced')
                return
              }
              saveRecord(childCase.id, 'production', childCase.production, producedOn)
            }
            passCwcOrder(childCase.id, {
              inquiryNote: note.trim(),
              inquiryNoteHi: note.trim(),
              placement: CWC_OUTCOMES[outcome].placement,
              fitPersonName: outcome === 'fit' ? fit.trim() : '',
              ...(outcome === 'cci' ? { institutionId: institution } : {}),
              orderDate,
              finalOrderType: finalOrderFor(CWC_OUTCOMES[outcome].placement),
            })
          })
        }}
        className="inline-flex min-h-14 cursor-pointer items-center justify-center rounded-xl bg-brand-700 text-lg font-bold text-white disabled:opacity-60"
      >
        {t(outcome === 'transfer' ? 'cwc.passTransfer' : 'cwc.pass')}
      </button>
    </BusyForm>
  )
}

/** The same forms as the portal's "Next step", for the work an officer does away from the desk. */
function PhoneDuties({ childCase }: { childCase: ChildCase }) {
  const { t } = useTranslation()
  const { user } = useStore()
  if (!user) return null
  const kinds = roleDuties(user, childCase).map((duty) => duty.kind)
  const seat = `${childCase.id}-${user.id}`
  const forms = [
    { kind: 'verify', form: <VerifyForm childCase={childCase} /> },
    { kind: 'admission', form: <AdmissionForm childCase={childCase} /> },
    { kind: 'sir', form: <SirPanel childCase={childCase} /> },
    { kind: 'failure', form: <FailureForm childCase={childCase} /> },
    { kind: 'answer', form: <AnswerForm childCase={childCase} /> },
    { kind: 'schemes', form: <BenefitsForm childCase={childCase} /> },
    { kind: 'care', form: <CareForm childCase={childCase} /> },
    { kind: 'followup', form: <FollowUpForm childCase={childCase} /> },
    { kind: 'legal', form: <LegalForm childCase={childCase} /> },
    { kind: 'compensation', form: <CompensationForm childCase={childCase} /> },
  ].filter((item) => kinds.some((kind) => kind === item.kind) && !(item.kind === 'schemes' && user.role === 'ls') && !(item.kind === 'legal' && user.role !== 'ls'))
  return forms.map((item) => (
    <section key={`${seat}-${item.kind}`} className="grid gap-2 rounded-2xl border border-slate-200 bg-white p-3">
      <h3 className="font-semibold">{t(`step.do.${item.kind}`)}</h3>
      {item.form}
    </section>
  ))
}

function CaseView({ childCase, onOpenFull }: { childCase: ChildCase; onOpenFull: (caseId: string) => void }) {
  const { t } = useTranslation()
  const store = useStore()
  const { user, locale, settings } = store
  if (!user) return null
  const phases = casePhases(childCase, settings)
  const holder = holderOf(childCase)
  const approve = canApproveCard(user, childCase)
  const order = canCwc(user, childCase)
  return (
    <div className="grid gap-3">
      <div className="rounded-2xl border border-slate-200 bg-white p-3">
        <div className="flex items-center gap-3">
          <Face childCase={childCase} className="h-16 w-16 text-2xl" />
          <div className="min-w-0 text-sm">
            <StatusPill status={childCase.status} />
            <p className="mt-1 text-slate-700">{districtLabel(childCase.districtId, locale)}</p>
            {holder ? <p className="text-slate-600">{t('step.whoOnly', { who: t(`step.who.${holder}`) })}</p> : null}
            <ReRescueTag childCase={childCase} />
          </div>
        </div>
        <div className="mt-4 flex gap-1.5" aria-hidden="true">
          {phases.map(({ key, state }) => (
            <span key={key} className={`h-1.5 flex-1 rounded-full ${PHASE_COLOR[state]}`} />
          ))}
        </div>
        <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
          <div>
            <dt className="text-slate-600">{t('case.age')}</dt>
            <dd className="font-semibold">{t('case.years', { age: childCase.age })}</dd>
          </div>
          <div>
            <dt className="text-slate-600">{t('case.rescueDate')}</dt>
            <dd className="font-semibold">{formatDate(childCase.rescueDate, locale)}</dd>
          </div>
          <div className="col-span-2">
            <dt className="text-slate-600">{t('case.employer')}</dt>
            <dd className="font-semibold">{childCase.employerName}</dd>
          </div>
        </dl>
        {childCase.photoDataUrl ? <img src={childCase.photoDataUrl} alt={t('field.photoAlt')} className="mt-3 w-full rounded-xl" /> : null}
        {childCase.capturedAt ? (
          <p className="mt-2 text-sm text-slate-700">
            {formatDateTime(childCase.capturedAt, locale)}
            {childCase.lat ? ` · ${childCase.lat.toFixed(3)}, ${childCase.lng.toFixed(3)}` : ''}
          </p>
        ) : null}
      </div>
      {caseView(user).order ? <TransferNote childCase={childCase} locale={locale} /> : null}

      {order ? <PhoneOrder childCase={childCase} /> : null}
      <PhoneDuties key={childCase.id} childCase={childCase} />

      {approve ? (
        <div className="grid gap-2 rounded-2xl border-2 border-brand-600 bg-brand-50 p-3">
          <p className="font-semibold">{t('field.oneTap')}</p>
          {approve ? (
            <button
              type="button"
              onClick={() => store.approveCard(childCase.id)}
              className="inline-flex min-h-14 cursor-pointer items-center justify-center gap-2 rounded-xl bg-brand-700 text-lg font-bold text-white"
            >
              <CircleCheck aria-hidden size={20} />
              {t('cwc.approve')}
            </button>
          ) : null}
        </div>
      ) : (
        <p className="rounded-2xl border border-slate-200 bg-white p-3 text-sm">{t(nextStepKey(childCase.status))}</p>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-3">
        <p className="mb-2 font-semibold">{t('step.phases')}</p>
        <ol className="grid gap-1.5">
          {phases.map(({ key, state }, index) => (
            <li key={key} className="flex items-start gap-2 text-sm" aria-current={state === 'now' ? 'step' : undefined}>
              <span className={`mt-1 h-3 w-3 shrink-0 rounded-full ${PHASE_COLOR[state]}`} />
              <span className={state === 'now' ? 'font-bold' : state === 'done' ? '' : 'text-slate-600'}>
                {index + 1}. {t(`phases.name.${key}`)}
                {state === 'none' ? <span className="text-xs"> ({t('phases.state.none')})</span> : null}
              </span>
            </li>
          ))}
        </ol>
      </div>

      <button
        type="button"
        onClick={() => onOpenFull(childCase.id)}
        className="inline-flex min-h-12 cursor-pointer items-center justify-center rounded-xl border border-slate-300 bg-white font-semibold text-brand-800"
      >
        {t('field.openFull')}
      </button>
      {childCase.cwc?.cardApproved ? (
        <a
          href={publicUrl(`/verify/${childCase.childId}`)}
          target="_blank"
          rel="noopener"
          className="inline-flex min-h-12 items-center justify-center rounded-xl border border-slate-300 bg-white font-semibold text-brand-800"
        >
          {t('verify.title')}
        </a>
      ) : null}
    </div>
  )
}
