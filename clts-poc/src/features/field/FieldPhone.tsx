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
  CircleCheck,
  House,
  ImagePlus,
  Inbox,
  ListChecks,
  MapPin,
  Plus,
  RefreshCw,
  Signal,
  Trash2,
  UserRound,
  Wifi,
  WifiOff,
} from 'lucide-react'
import mobileConfig from '../../data/mobile-app.json'
import { agencies } from '../../data/memoScan.ts'
import { formatDate, formatDateTime, hoursSince, pickText, todayISO } from '../../lib/format.ts'
import { schemeById } from '../../lib/schemes.ts'
import { getPosition, watermarkPhoto, type Position } from '../../lib/fieldDevice.ts'
import { deriveAlerts } from '../../store/alerts.ts'
import { SIR_PARTS } from '../../store/records.ts'
import { useStore } from '../../store/Store.tsx'
import { canApproveCard, canCwc, canVerify, canViewCase, nextStepKey, workQueue } from '../../store/workflow.ts'
import type { ChildCase, DbtStatus, FinalOrderType, Gender, Placement, RehabEntry, RescueAgency } from '../../store/types.ts'
import { STATUS_ORDER } from '../../store/types.ts'
import { seatsForStage } from '../cases/hub.ts'
import { StatusPill, childLabel, districtLabel } from '../../components/caseUi.tsx'
import { HeadsUp, NotificationCard, useFieldNotifications } from './notifications.tsx'
import { BrandMark } from '../../components/Brand.tsx'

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
  const [syncing, setSyncing] = useState<{ done: number; total: number } | null>(null)
  const [synced, setSynced] = useState<string[]>([])
  const [clock, setClock] = useState(() => new Date())
  const online = deviceOnline && !simOffline
  const canCapture = user ? mobileFeatures(user.role).includes('capture') : false

  const alerts = useMemo(() => {
    if (!user) return []
    return deriveAlerts(cases).filter((item) => {
      const row = cases.find((c) => c.id === item.caseId)
      return row ? canViewCase(user, row) : false
    })
  }, [cases, user])

  const queue = useMemo(() => (user ? workQueue(user, cases) : []), [cases, user])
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


  if (!user) return null
  const unseen = alerts.filter((item) => !seenAlerts.includes(item.id)).length
  const selected = openCase ? cases.find((item) => item.id === openCase) : undefined

  const go = (next: Tab) => {
    setOpenCase(null)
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

  return (
      <div
        className={
          framed
            ? 'relative mx-auto flex h-[min(780px,calc(100vh-9rem))] min-h-[560px] w-full max-w-[400px] flex-col overflow-hidden rounded-2xl border border-slate-300 bg-slate-50 sm:rounded-[2.6rem] sm:border-[10px] sm:border-slate-900 sm:shadow-2xl'
            : 'field-fullscreen relative flex h-full w-full flex-col overflow-hidden bg-slate-50'
        }
        role="region"
        aria-label={t('field.deviceLabel')}
      >
        <HeadsUp banners={banners} onOpen={(id) => setOpenCase(id)} onDismiss={dismiss} />
        {/* status bar: drawn only in the portal's phone frame; a real phone has its own */}
        {framed ? (
        <div className="flex items-center justify-between bg-slate-900 px-5 py-1.5 text-xs font-semibold text-white">
          <span className="tabular-nums">
            {clock.toLocaleTimeString(locale === 'hi' ? 'hi-IN' : 'en-IN', { hour: '2-digit', minute: '2-digit' })}
          </span>
          <span className="flex items-center gap-1.5">
            <Signal aria-hidden size={13} className={online ? '' : 'opacity-40'} />
            {online ? <Wifi aria-hidden size={13} /> : <WifiOff aria-hidden size={13} />}
            <BatteryFull aria-hidden size={15} />
          </span>
        </div>
        ) : null}
        {/* app bar */}
        <div className="field-appbar flex items-center gap-2 border-b border-slate-200 bg-white px-3 py-2">
          {selected ? (
            <button
              type="button"
              className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full hover:bg-slate-100"
              onClick={() => setOpenCase(null)}
              aria-label={t('common.back')}
            >
              <ChevronLeft aria-hidden size={22} />
            </button>
          ) : null}
          {!selected ? <BrandMark className="h-8 w-auto max-w-28 shrink-0" /> : null}
          <div className="min-w-0 flex-1">
            <p className="truncate font-bold leading-tight text-brand-800">{t('field.appName')}</p>
            <p className="truncate text-xs text-slate-600">
              {t(`roles.${user.role}`)} · {pickText(locale, user.name, user.nameHi)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSimOffline((value) => !value)}
            aria-pressed={!online}
            title={t('field.toggleHint')}
            className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full px-3 text-xs font-bold ${
              online ? 'bg-brand-50 text-brand-800 ring-1 ring-brand-600' : 'bg-amber-100 text-amber-950 ring-1 ring-amber-500'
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
              className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-ink text-sm font-bold text-white"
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
        <div className="min-h-0 flex-1 overflow-y-auto p-3">
          {selected ? (
            <CaseView childCase={selected} onOpenFull={onOpenFull} />
          ) : tab === 'home' ? (
            <HomeScreen
              canCapture={canCapture}
              queueCount={fieldQueue.length}
              caseCount={queue.length}
              alertCount={unseen}
              online={online}
              onGo={go}
              onSync={startSync}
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
            <CasesScreen rows={queue} onOpen={(id) => setOpenCase(id)} />
          )}
        </div>

        {/* tab bar */}
        <nav className="field-tabbar grid border-t border-slate-200 bg-white" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }} aria-label={t('field.appName')}>
          {tabs.map(({ id, icon: Icon, label, badge }) => {
            const active = !selected && tab === id
            return (
              <button
                key={id}
                type="button"
                onClick={() => go(id)}
                aria-current={active ? 'page' : undefined}
                className={`relative flex min-h-14 cursor-pointer flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${
                  active ? 'text-brand-800' : 'text-slate-600'
                }`}
              >
                <Icon aria-hidden size={20} />
                <span className="truncate">{label}</span>
                {badge ? (
                  <span className="absolute right-[22%] top-1.5 min-w-5 rounded-full bg-red-700 px-1 text-center text-[10px] leading-5 text-white">
                    {badge}
                  </span>
                ) : null}
              </button>
            )
          })}
        </nav>
      </div>
  )
}

function HomeScreen({
  canCapture,
  queueCount,
  caseCount,
  alertCount,
  online,
  onGo,
  onSync,
}: {
  canCapture: boolean
  queueCount: number
  caseCount: number
  alertCount: number
  online: boolean
  onGo: (tab: Tab) => void
  onSync: () => void
}) {
  const { t } = useTranslation()
  const tiles: { tab: Tab; icon: typeof House; title: string; value?: string; tone: string }[] = [
    ...(canCapture
      ? [
          { tab: 'capture' as Tab, icon: Camera, title: t('field.tileCapture'), tone: 'bg-brand-700 text-white' },
          {
            tab: 'queue' as Tab,
            icon: Inbox,
            title: t('field.tileQueue'),
            value: String(queueCount),
            tone: queueCount ? 'bg-amber-100 text-amber-950' : 'bg-white',
          },
        ]
      : []),
    { tab: 'cases', icon: ListChecks, title: t('field.tileCases'), value: String(caseCount), tone: 'bg-white' },
    { tab: 'alerts', icon: Bell, title: t('field.tileAlerts'), value: String(alertCount), tone: alertCount ? 'bg-red-50 text-red-950' : 'bg-white' },
  ]
  return (
    <div className="grid gap-3">
      <div className="grid grid-cols-2 gap-3">
        {tiles.map(({ tab, icon: Icon, title, value, tone }) => (
          <button
            key={tab}
            type="button"
            onClick={() => onGo(tab)}
            className={`flex min-h-28 cursor-pointer flex-col justify-between rounded-2xl border border-slate-200 p-3 text-left shadow-sm ${tone}`}
          >
            <Icon aria-hidden size={24} />
            <span>
              {value !== undefined ? <span className="block text-2xl font-bold">{value}</span> : null}
              <span className="block font-semibold leading-tight">{title}</span>
            </span>
          </button>
        ))}
      </div>
      {canCapture && queueCount > 0 ? (
        <button
          type="button"
          disabled={!online}
          onClick={onSync}
          className="inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl bg-sky-700 px-4 font-semibold text-white disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-700"
        >
          <RefreshCw aria-hidden size={18} />
          {online ? t('field.syncNow', { count: queueCount }) : t('field.waitingNetwork')}
        </button>
      ) : null}
      <p className="rounded-xl bg-white p-3 text-sm text-slate-700">{online ? t('field.homeOnline') : t('field.homeOffline')}</p>
      <NotificationCard />
    </div>
  )
}

interface CaptureForm {
  name: string
  dob: string
  age: string
  gender: Gender
  rescuePlace: string
  employerName: string
  natureOfWork: string
  rescueAgency: RescueAgency
  guardianName: string
  guardianPhone: string
  note: string
}

const emptyCapture: CaptureForm = {
  name: '',
  dob: '',
  age: '',
  gender: 'female',
  rescuePlace: '',
  employerName: '',
  natureOfWork: '',
  rescueAgency: 'flying_squad',
  guardianName: '',
  guardianPhone: '',
  note: '',
}

function CaptureScreen({ online, onSaved }: { online: boolean; onSaved: (name: string) => void }) {
  const { t } = useTranslation()
  const { user, cases, locale, queueRescue } = useStore()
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

  const set = <K extends keyof CaptureForm>(key: K, value: CaptureForm[K]) => setForm((f) => ({ ...f, [key]: value }))
  const duplicates = useMemo(() => {
    const name = form.name.trim().toLowerCase()
    if (!user?.districtId || name.length < 2 || !form.dob) return []
    return cases.filter(
      (item) => item.districtId === user.districtId && item.dob === form.dob && item.name.trim().toLowerCase() === name,
    )
  }, [cases, form.dob, form.name, user?.districtId])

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

  function save() {
    const age = Number(form.age)
    const missing = [
      !form.name.trim() && 'name',
      !(age > 0 && age < 18) && 'age',
      !form.rescuePlace.trim() && 'rescuePlace',
      !form.employerName.trim() && 'employer',
      !form.natureOfWork.trim() && 'work',
      !form.guardianName.trim() && 'guardian',
    ].filter(Boolean) as string[]
    setErrors(missing)
    if (missing.length) return
    const pos = position ?? { lat: 24.796, lng: 84.991, accuracy: 0, source: 'sample' as const }
    queueRescue({
      name: form.name.trim(),
      dob: form.dob,
      age,
      gender: form.gender,
      rescuePlace: form.rescuePlace.trim(),
      employerName: form.employerName.trim(),
      natureOfWork: form.natureOfWork.trim(),
      rescueAgency: form.rescueAgency,
      guardianName: form.guardianName.trim(),
      guardianPhone: form.guardianPhone.trim(),
      note: form.note.trim(),
      lat: pos.lat,
      lng: pos.lng,
      accuracy: pos.accuracy,
      gpsSource: pos.source,
      photoDataUrl: photo,
    })
    setForm(emptyCapture)
    setPhoto('')
    setStep(0)
    onSaved(form.name.trim())
  }

  const err = (key: string) =>
    errors.includes(key) ? (
      <span className="mt-1 block text-sm text-red-800">{t(key === 'age' ? 'field.ageError' : `errors.${key}`)}</span>
    ) : null

  function next() {
    const age = Number(form.age)
    const missing = (
      step === 0
        ? [!form.name.trim() && 'name', !(age > 0 && age < 18) && 'age']
        : [
            !form.rescuePlace.trim() && 'rescuePlace',
            !form.employerName.trim() && 'employer',
            !form.natureOfWork.trim() && 'work',
            !form.guardianName.trim() && 'guardian',
          ]
    ).filter(Boolean) as string[]
    setErrors(missing)
    if (!missing.length) setStep((current) => current + 1)
  }

  return (
    <div className="grid gap-3">
      <h2 className="text-lg font-bold">{t('field.captureTitle')}</h2>
      <p className="text-sm font-semibold text-brand-800">{t('field.stepOf', { step: step + 1 })} · {[t('field.stepChild'), t('field.stepRescue'), t('field.stepPhoto')][step]}</p>
      <p className="text-sm text-slate-700">{online ? t('field.captureOnline') : t('field.captureOffline')}</p>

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
          <span className="mb-1 block font-semibold">{t('case.name')}</span>
          <input className={fieldInput} value={form.name} onChange={(e) => set('name', e.target.value)} autoComplete="off" />
          {err('name')}
        </label>
        <label className="block">
          <span className="mb-1 block font-semibold">{t('case.dob')}</span>
          <input className={fieldInput} type="date" value={form.dob} onChange={(e) => set('dob', e.target.value)} />
        </label>
        {duplicates[0] ? <p className="rounded-xl bg-amber-50 p-2 text-sm text-amber-950">{t('form.duplicate', { id: duplicates[0].childId })}</p> : null}
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="mb-1 block font-semibold">{t('case.age')}</span>
            <input className={fieldInput} inputMode="numeric" value={form.age} onChange={(e) => set('age', e.target.value.replace(/\D/g, '').slice(0, 2))} />
            {err('age')}
          </label>
          <label className="block">
            <span className="mb-1 block font-semibold">{t('case.gender')}</span>
            <select className={fieldInput} value={form.gender} onChange={(e) => set('gender', e.target.value as Gender)}>
              {(['female', 'male', 'other'] as Gender[]).map((g) => (
                <option key={g} value={g}>
                  {t(`gender.${g}`)}
                </option>
              ))}
            </select>
          </label>
        </div>
        </>
        ) : (
        <>
        <label className="block">
          <span className="mb-1 block font-semibold">{t('case.place')}</span>
          <input className={fieldInput} value={form.rescuePlace} onChange={(e) => set('rescuePlace', e.target.value)} />
          {err('rescuePlace')}
        </label>
        <label className="block">
          <span className="mb-1 block font-semibold">{t('case.employer')}</span>
          <input className={fieldInput} value={form.employerName} onChange={(e) => set('employerName', e.target.value)} />
          {err('employer')}
        </label>
        <label className="block">
          <span className="mb-1 block font-semibold">{t('case.work')}</span>
          <input className={fieldInput} value={form.natureOfWork} onChange={(e) => set('natureOfWork', e.target.value)} />
          {err('work')}
        </label>
        <label className="block">
          <span className="mb-1 block font-semibold">{t('case.agency')}</span>
          <select className={fieldInput} value={form.rescueAgency} onChange={(e) => set('rescueAgency', e.target.value as RescueAgency)}>
            {agencies.map((a) => (
              <option key={a} value={a}>
                {t(`agency.${a}`)}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block font-semibold">{t('case.guardian')}</span>
          <input className={fieldInput} value={form.guardianName} onChange={(e) => set('guardianName', e.target.value)} />
          {err('guardian')}
        </label>
        <label className="block">
          <span className="mb-1 block font-semibold">{t('case.phone')}</span>
          <input className={fieldInput} inputMode="tel" value={form.guardianPhone} onChange={(e) => set('guardianPhone', e.target.value.replace(/[^\d+ ]/g, '').slice(0, 14))} />
        </label>
        <label className="block">
          <span className="mb-1 block font-semibold">{t('field.note')}</span>
          <textarea className={`${fieldInput} min-h-20 py-2`} value={form.note} onChange={(e) => set('note', e.target.value)} />
        </label>
        </>
        )}
      </section>
      ) : null}

      <div className="grid grid-cols-2 gap-2">
        {step > 0 ? (
          <button type="button" onClick={() => setStep((current) => current - 1)} className="inline-flex min-h-14 cursor-pointer items-center justify-center rounded-xl border border-slate-300 bg-white px-4 text-lg font-bold">
            {t('field.back')}
          </button>
        ) : <span />}
        {step < 2 ? (
          <button type="button" onClick={next} className="inline-flex min-h-14 cursor-pointer items-center justify-center rounded-xl bg-brand-700 px-4 text-lg font-bold text-white">
            {t('field.next')}
          </button>
        ) : (
          <button
            type="button"
            onClick={save}
            disabled={photoBusy}
            className="inline-flex min-h-14 cursor-pointer items-center justify-center gap-2 rounded-xl bg-brand-700 px-4 text-lg font-bold text-white disabled:opacity-60"
          >
            {online ? t('field.saveSend') : t('field.saveOffline')}
          </button>
        )}
      </div>
      <p className="text-center text-xs text-slate-600">
        {t('field.captureFoot', { date: formatDate(new Date().toISOString().slice(0, 10), locale) })}
      </p>
    </div>
  )
}

function QueueScreen({ online, busy, onSync, onCapture }: { online: boolean; busy: boolean; onSync: () => void; onCapture: () => void }) {
  const { t } = useTranslation()
  const { fieldQueue, locale, discardQueued } = useStore()
  const [confirm, setConfirm] = useState<string | null>(null)
  return (
    <div className="grid gap-3">
      <h2 className="text-lg font-bold">{t('field.queueTitle')}</h2>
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

function CasesScreen({ rows, onOpen }: { rows: ChildCase[]; onOpen: (id: string) => void }) {
  const { t } = useTranslation()
  const { locale } = useStore()
  return (
    <div className="grid gap-3">
      <h2 className="text-lg font-bold">{t('field.casesTitle')}</h2>
      {rows.length === 0 ? <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-4">{t('queue.empty')}</p> : null}
      <ul className="grid gap-2">
        {rows.map((row) => (
          <li key={row.id}>
            <button
              type="button"
              onClick={() => onOpen(row.id)}
              className="flex w-full cursor-pointer items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 text-left hover:border-brand-600"
            >
              {row.photoDataUrl ? <img src={row.photoDataUrl} alt="" className="h-12 w-12 shrink-0 rounded-lg object-cover" /> : null}
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{childLabel(row, locale)}</span>
                <span className="block truncate font-mono text-xs text-slate-600">
                  {row.childId} · {districtLabel(row.districtId, locale)}
                </span>
                <span className="mt-1 block">
                  <StatusPill status={row.status} />
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

function AlertsScreen({ alerts, onOpen }: { alerts: ReturnType<typeof deriveAlerts>; onOpen: (id: string) => void }) {
  const { t } = useTranslation()
  const { markAlertSeen, seenAlerts } = useStore()
  return (
    <div className="grid gap-3">
      <h2 className="text-lg font-bold">{t('alerts.title')}</h2>
      {alerts.length === 0 ? <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-4">{t('alerts.empty')}</p> : null}
      <ul className="grid gap-2">
        {alerts.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              onClick={() => {
                markAlertSeen(item.id)
                onOpen(item.caseId)
              }}
              className={`w-full cursor-pointer rounded-2xl border p-3 text-left ${
                item.tone === 'danger' ? 'border-red-300 bg-red-50' : item.tone === 'warn' ? 'border-amber-300 bg-amber-50' : 'border-sky-200 bg-sky-50'
              } ${seenAlerts.includes(item.id) ? 'opacity-70' : ''}`}
            >
              <span className="block font-semibold">{t(`alerts.${item.kind}`, { id: item.childId })}</span>
              <span className="block font-mono text-xs">{item.childId}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

function PhoneOrder({ childCase }: { childCase: ChildCase }) {
  const { t } = useTranslation()
  const { locale, passCwcOrder } = useStore()
  const [note, setNote] = useState('')
  const [outcome, setOutcome] = useState<'family' | 'cci' | 'fit' | 'transfer'>('family')
  const [fit, setFit] = useState('')
  const [orderDate, setOrderDate] = useState(todayISO())
  const [missing, setMissing] = useState(false)
  const outcomes = {
    family: { placement: 'parent' as Placement, order: 'restored_family' as FinalOrderType },
    cci: { placement: 'cci' as Placement, order: 'institutional' as FinalOrderType },
    fit: { placement: 'fit_person' as Placement, order: 'kinship' as FinalOrderType },
    transfer: { placement: 'parent' as Placement, order: 'transferred' as FinalOrderType },
  }
  const producedHours = childCase.producedOn ? Math.round(hoursSince(childCase.rescueDate) - hoursSince(childCase.producedOn)) : null
  const sirDone = SIR_PARTS.filter((key) => (key === 'education' ? Boolean(childCase.sir.schoolStatus) : Boolean(childCase.sir[key]))).length
  return (
    <div className="grid gap-2 rounded-2xl border-2 border-brand-600 bg-white p-3">
      <p className="font-semibold">{t('cwc.summary')}</p>
      <p className="text-sm">
        {childCase.childId} · {t('case.years', { age: childCase.age })} · {districtLabel(childCase.districtId, locale)}
      </p>
      <p className="text-sm">{pickText(locale, childCase.rescuePlace, childCase.rescuePlaceHi)}</p>
      <p className="text-sm">
        {producedHours === null ? t('cwc.notProduced') : producedHours <= 24 ? t('cwc.within24') : t('cwc.late24', { hours: producedHours })}
      </p>
      <p className="text-sm">{t('sir.progress', { done: sirDone, total: SIR_PARTS.length })}</p>
      <label className="block">
        <span className="mb-1 block font-semibold">{t('cwc.note')}</span>
        <textarea className={`${fieldInput} min-h-20 py-2`} value={note} onChange={(event) => setNote(event.target.value)} />
      </label>
      <fieldset className="grid gap-2">
        <legend className="font-semibold">{t('cwc.four')}</legend>
        {(
          [
            ['family', 'cwc.outFamily'],
            ['cci', 'cwc.outCci'],
            ['fit', 'cwc.outFit'],
            ['transfer', 'cwc.outTransfer'],
          ] as const
        ).map(([key, label]) => (
          <label key={key} className={`flex min-h-11 items-center gap-2 rounded-xl border px-3 text-sm font-semibold ${outcome === key ? 'border-brand-700 bg-brand-50' : 'border-slate-300'}`}>
            <input type="radio" name={`outcome-${childCase.id}`} checked={outcome === key} onChange={() => setOutcome(key)} />
            {t(label)}
          </label>
        ))}
      </fieldset>
      {outcome === 'fit' ? (
        <label className="block">
          <span className="mb-1 block font-semibold">{t('cwc.fit')}</span>
          <input className={fieldInput} value={fit} onChange={(event) => setFit(event.target.value)} />
        </label>
      ) : null}
      <label className="block">
        <span className="mb-1 block font-semibold">{t('cwc.orderDate')}</span>
        <input className={fieldInput} type="date" value={orderDate} onChange={(event) => setOrderDate(event.target.value)} />
      </label>
      {missing ? <p className="text-sm text-red-800">{t('common.required')}</p> : null}
      <button
        type="button"
        onClick={() => {
          if (!note.trim()) {
            setMissing(true)
            return
          }
          setMissing(false)
          passCwcOrder(childCase.id, {
            inquiryNote: note.trim(),
            inquiryNoteHi: note.trim(),
            sirFileName: childCase.cwc?.sirFileName ?? '',
            placement: outcomes[outcome].placement,
            fitPersonName: outcome === 'fit' ? fit.trim() : '',
            orderDate,
            finalOrderType: outcomes[outcome].order,
          })
        }}
        className="inline-flex min-h-14 cursor-pointer items-center justify-center rounded-xl bg-brand-700 text-lg font-bold text-white"
      >
        {t('cwc.pass')}
      </button>
    </div>
  )
}

function PhoneBenefit({ childCase }: { childCase: ChildCase }) {
  const { t } = useTranslation()
  const { user, locale, saveRehab } = useStore()
  const [drafts, setDrafts] = useState<Record<string, RehabEntry>>({})
  if (!user) return null
  const department = user.role === 'nodal_education' ? 'education' : user.role === 'nodal_health' ? 'health' : user.role === 'nodal_social' ? 'social_welfare' : ''
  if (!department) return null
  const mine = childCase.rehab.filter((item) => item.recommended && schemeById(item.schemeId)?.department === department)
  if (mine.length === 0) return null
  const entry = (schemeId: string) => drafts[schemeId] ?? childCase.rehab.find((item) => item.schemeId === schemeId)
  return (
    <div className="grid gap-2">
      <p className="font-semibold">{t('converge.title')}</p>
      {mine.map((item) => {
        const scheme = schemeById(item.schemeId)
        const row = entry(item.schemeId)
        if (!scheme || !row) return null
        return (
          <div key={item.schemeId} className="grid gap-2 rounded-2xl border border-slate-200 bg-white p-3">
            <p className="font-semibold">{pickText(locale, scheme.name, scheme.nameHi)}</p>
            <label className="flex min-h-11 items-center gap-2 text-sm font-semibold">
              <input
                type="checkbox"
                className="h-4 w-4"
                checked={row.enrolled}
                onChange={(event) => setDrafts((all) => ({ ...all, [item.schemeId]: { ...row, enrolled: event.target.checked } }))}
              />
              {t('rehab.enrolled')}
            </label>
            <label className="block">
              <span className="mb-1 block font-semibold">{t('converge.orderNo')}</span>
              <input
                className={fieldInput}
                value={row.sanctionNote}
                onChange={(event) => setDrafts((all) => ({ ...all, [item.schemeId]: { ...row, sanctionNote: event.target.value } }))}
              />
            </label>
            <label className="block">
              <span className="mb-1 block font-semibold">{t('rehab.dbt')}</span>
              <select
                className={fieldInput}
                value={row.dbtStatus}
                onChange={(event) => setDrafts((all) => ({ ...all, [item.schemeId]: { ...row, dbtStatus: event.target.value as DbtStatus } }))}
              >
                {(['pending', 'processing', 'credited'] as DbtStatus[]).map((status) => (
                  <option key={status} value={status}>{t(`dbt.${status}`)}</option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={() => {
                const next = childCase.rehab.map((saved) => (saved.schemeId === item.schemeId ? row : saved))
                if (saveRehab(childCase.id, next)) {
                  setDrafts((all) => {
                    const copy = { ...all }
                    delete copy[item.schemeId]
                    return copy
                  })
                }
              }}
              className="inline-flex min-h-12 cursor-pointer items-center justify-center rounded-xl bg-brand-700 font-bold text-white"
            >
              {t('converge.save')}
            </button>
          </div>
        )
      })}
    </div>
  )
}

function CaseView({ childCase, onOpenFull }: { childCase: ChildCase; onOpenFull: (caseId: string) => void }) {
  const { t } = useTranslation()
  const store = useStore()
  const { user, locale } = store
  if (!user) return null
  const current = STATUS_ORDER.indexOf(childCase.status)
  const verify = canVerify(user, childCase)
  const approve = canApproveCard(user, childCase)
  const order = canCwc(user, childCase)
  return (
    <div className="grid gap-3">
      <div className="rounded-2xl border border-slate-200 bg-white p-3">
        {childCase.photoDataUrl ? <img src={childCase.photoDataUrl} alt={t('field.photoAlt')} className="mb-2 w-full rounded-xl" /> : null}
        <p className="text-lg font-bold">{childLabel(childCase, locale)}</p>
        <p className="font-mono text-xs text-slate-600">{childCase.childId}</p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <StatusPill status={childCase.status} />
          <span className="text-sm">{districtLabel(childCase.districtId, locale)}</span>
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
        {childCase.capturedAt ? (
          <p className="mt-2 text-sm text-slate-700">
            {formatDateTime(childCase.capturedAt, locale)}
            {childCase.lat ? ` · ${childCase.lat.toFixed(3)}, ${childCase.lng.toFixed(3)}` : ''}
          </p>
        ) : null}
      </div>

      {order ? <PhoneOrder childCase={childCase} /> : null}
      <PhoneBenefit childCase={childCase} />

      {verify || approve ? (
        <div className="grid gap-2 rounded-2xl border-2 border-brand-600 bg-brand-50 p-3">
          <p className="font-semibold">{t('field.oneTap')}</p>
          {verify ? (
            <button
              type="button"
              onClick={() => store.verifyCase(childCase.id)}
              className="inline-flex min-h-14 cursor-pointer items-center justify-center gap-2 rounded-xl bg-brand-700 text-lg font-bold text-white"
            >
              <CircleCheck aria-hidden size={20} />
              {t('case.verify')}
            </button>
          ) : null}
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
        <p className="rounded-2xl bg-white p-3 text-sm">{t(nextStepKey(childCase.status))}</p>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-3">
        <p className="mb-2 font-semibold">{t('case.lifecycle')}</p>
        <ol className="grid gap-1.5">
          {STATUS_ORDER.map((status, index) => (
            <li key={status} className="flex items-center gap-2 text-sm" aria-current={index === current ? 'step' : undefined}>
              <span
                className={`h-3 w-3 shrink-0 rounded-full ${
                  index < current ? 'bg-brand-600' : index === current ? 'bg-brand-700 ring-4 ring-brand-100' : 'bg-slate-200'
                }`}
              />
              <span className={index === current ? 'font-bold' : index < current ? '' : 'text-slate-500'}>
                {t(`status.${status}`)}
                {index === current ? (
                  <span className="mt-0.5 block text-xs font-semibold text-slate-600">
                    {seatsForStage(status).length > 2
                      ? t('hub.withMany')
                      : t('hub.with', { name: seatsForStage(status).map((seat) => t(`hub.seat.${seat}`)).join(', ') })}
                  </span>
                ) : null}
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
