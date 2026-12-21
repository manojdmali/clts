// On-screen notifications for the field app: heads-up banners inside the app, a short vibration,
// and a system notification (through the service worker) when the app is in the background.
// Message wording comes from src/data/mobile-app.json so it can be changed without code.

import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Bell, BellOff, BellRing, X } from 'lucide-react'
import mobileConfig from '../../data/mobile-app.json'
import type { AlertItem } from '../../store/alerts.ts'
import type { ChildCase, Locale, User } from '../../store/types.ts'
import { childLabel } from '../../components/caseUi.tsx'
import { publicUrl } from '../../lib/publicUrl.ts'

export type NoticeKind = keyof typeof mobileConfig.notifications.templates

export interface Banner {
  id: string
  kind: NoticeKind
  title: string
  body: string
  caseId?: string
  tone: 'info' | 'warn' | 'danger' | 'ok'
}

const { bannerMs, maxBanners, vibrateMs, templates } = mobileConfig.notifications
const ICON = publicUrl('/mobile/icon-192.png')
const MOBILE_SCOPE = publicUrl('/mobile/')

function fill(text: string, params: Record<string, string>) {
  return text.replace(/\{\{(\w+)\}\}/g, (_, key: string) => params[key] ?? '')
}

export function renderTemplate(kind: NoticeKind, locale: Locale, params: Record<string, string>) {
  const tpl = templates[kind]
  return {
    title: fill(locale === 'hi' ? tpl.titleHi : tpl.title, params),
    body: fill(locale === 'hi' ? tpl.bodyHi : tpl.body, params),
  }
}

export function notificationsSupported() {
  return typeof window !== 'undefined' && 'Notification' in window
}

/** System notification: through the service worker where one is registered (needed on Android), else directly. */
async function showSystem(title: string, body: string, tag: string) {
  if (!notificationsSupported() || Notification.permission !== 'granted') return
  try {
    const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration(MOBILE_SCOPE) : undefined
    if (reg) {
      await reg.showNotification(title, { body, tag, icon: ICON, badge: ICON, data: { url: MOBILE_SCOPE } })
      return
    }
    new Notification(title, { body, tag, icon: ICON })
  } catch {
    // Some browsers refuse page-created notifications; the on-screen banner has already been shown.
  }
}

/**
 * Watches the officer's work queue and alerts and raises a banner when something new arrives,
 * whether it came from this device or from the web portal in another tab (live sync).
 */
export function useFieldNotifications({
  user,
  queue,
  alerts,
  locale,
}: {
  user: User | null
  queue: ChildCase[]
  alerts: AlertItem[]
  locale: Locale
}) {
  const { t } = useTranslation()
  const [banners, setBanners] = useState<Banner[]>([])
  const knownCases = useRef<Set<string> | null>(null)
  const knownAlerts = useRef<Set<string> | null>(null)
  const userId = user?.id ?? ''

  const push = useCallback(
    (kind: NoticeKind, params: Record<string, string>, extra: { caseId?: string; tone?: Banner['tone'] } = {}) => {
      const { title, body } = renderTemplate(kind, locale, params)
      const banner: Banner = { id: `${kind}-${crypto.randomUUID()}`, kind, title, body, caseId: extra.caseId, tone: extra.tone ?? 'info' }
      setBanners((current) => [banner, ...current].slice(0, maxBanners))
      try {
        navigator.vibrate?.(vibrateMs)
      } catch {
        // Vibration is optional.
      }
      if (document.visibilityState === 'hidden') void showSystem(title, body, banner.kind + (extra.caseId ?? ''))
    },
    [locale],
  )

  const dismiss = useCallback((id: string) => setBanners((current) => current.filter((item) => item.id !== id)), [])

  // Reset what we "know" when a different officer signs in, so their first screen is quiet.
  useEffect(() => {
    knownCases.current = null
    knownAlerts.current = null
    setBanners([])
  }, [userId])

  useEffect(() => {
    if (!user) return
    const ids = new Set(queue.map((item) => item.id))
    if (knownCases.current) {
      for (const item of queue) {
        if (knownCases.current.has(item.id)) continue
        const name = childLabel(item, locale)
        if (item.status === 'registered' && item.returnReason) {
          push('case_returned', { childId: item.childId, reason: item.returnReason, name }, { caseId: item.id, tone: 'warn' })
        } else if (item.createdBy !== user.id) {
          push('case_waiting', { childId: item.childId, name }, { caseId: item.id, tone: 'info' })
        }
      }
    }
    knownCases.current = ids
  }, [locale, push, queue, user])

  useEffect(() => {
    if (!user) return
    const ids = new Set(alerts.map((item) => item.id))
    if (knownAlerts.current) {
      for (const item of alerts) {
        if (knownAlerts.current.has(item.id)) continue
        push('alert', { text: t(`alerts.${item.kind}`, { id: item.childId }) }, { caseId: item.caseId, tone: item.tone })
      }
    }
    knownAlerts.current = ids
  }, [alerts, push, t, user])

  // Banners clear themselves.
  useEffect(() => {
    if (banners.length === 0) return
    const oldest = banners[banners.length - 1]!
    const timer = window.setTimeout(() => dismiss(oldest.id), bannerMs)
    return () => window.clearTimeout(timer)
  }, [banners, dismiss])

  return { banners, push, dismiss }
}

const toneClass: Record<Banner['tone'], string> = {
  info: 'border-sky-300',
  ok: 'border-brand-600',
  warn: 'border-amber-400',
  danger: 'border-red-500',
}

/** Heads-up banners at the top of the app, like a phone's notification drop-down. */
export function HeadsUp({ banners, onOpen, onDismiss }: { banners: Banner[]; onOpen: (caseId: string) => void; onDismiss: (id: string) => void }) {
  const { t } = useTranslation()
  if (banners.length === 0) return null
  return (
    <div className="pointer-events-none absolute inset-x-2 top-2 z-30 grid gap-2" role="status" aria-live="polite">
      {banners.map((item) => (
        <div
          key={item.id}
          className={`field-headsup pointer-events-auto flex items-start gap-2 rounded-2xl border-l-4 bg-white/95 p-3 shadow-xl ring-1 ring-slate-200 backdrop-blur ${toneClass[item.tone]}`}
        >
          <button
            type="button"
            className="flex min-w-0 flex-1 cursor-pointer items-start gap-2 text-left"
            onClick={() => {
              if (item.caseId) onOpen(item.caseId)
              onDismiss(item.id)
            }}
          >
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-700 text-white">
              <BellRing aria-hidden size={16} />
            </span>
            <span className="min-w-0">
              <span className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                {t('mobile.appName')} · {t('mobile.now')}
              </span>
              <span className="block font-bold leading-snug">{item.title}</span>
              <span className="block text-sm leading-snug text-slate-700">{item.body}</span>
            </span>
          </button>
          <button
            type="button"
            className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-slate-500 hover:bg-slate-100"
            onClick={() => onDismiss(item.id)}
            aria-label={t('mobile.dismiss')}
          >
            <X aria-hidden size={16} />
          </button>
        </div>
      ))}
    </div>
  )
}

/** Lets the officer turn on system notifications; shows the current state otherwise. */
export function NotificationCard() {
  const { t } = useTranslation()
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    notificationsSupported() ? Notification.permission : 'unsupported',
  )

  if (permission === 'granted') {
    return (
      <p className="flex items-center gap-2 rounded-xl bg-brand-50 p-3 text-sm text-brand-800">
        <Bell aria-hidden size={16} className="shrink-0" />
        {t('mobile.notifyEnabled')}
      </p>
    )
  }
  if (permission === 'denied' || permission === 'unsupported') {
    return (
      <p className="flex items-start gap-2 rounded-xl bg-white p-3 text-sm text-slate-700">
        <BellOff aria-hidden size={16} className="mt-0.5 shrink-0" />
        {permission === 'denied' ? t('mobile.notifyBlocked') : t('mobile.notifyUnsupported')}
      </p>
    )
  }
  return (
    <div className="grid gap-2 rounded-2xl border border-brand-600 bg-white p-3">
      <p className="flex items-center gap-2 font-semibold">
        <BellRing aria-hidden size={18} />
        {t('mobile.notifyTitle')}
      </p>
      <p className="text-sm text-slate-700">{t('mobile.notifyLede')}</p>
      <button
        type="button"
        className="inline-flex min-h-12 cursor-pointer items-center justify-center rounded-xl bg-brand-700 px-4 font-semibold text-white"
        onClick={() => {
          void Notification.requestPermission().then((result) => {
            setPermission(result)
            if (result === 'granted') void showSystem(t('mobile.appName'), t('mobile.notifyTest'), 'welcome')
          })
        }}
      >
        {t('mobile.notifyOn')}
      </button>
    </div>
  )
}
