import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Clock } from 'lucide-react'
import { useStore } from '../store/Store.tsx'
import { Button } from './ui.tsx'

/** Countdown shown in the warning before the session ends. */
export const WARN_SECONDS = 60
/** Fired by the admin "preview" button so presenters can show the warning without waiting. */
export const PREVIEW_EVENT = 'clts:preview-timeout'
/** sessionStorage key telling the login page the last session ended by timeout. */
export const TIMEOUT_FLAG = 'clts-timeout'

/** Reads the timeout flag without clearing it (safe in StrictMode double renders). */
export function readTimeoutFlag() {
  try {
    return sessionStorage.getItem(TIMEOUT_FLAG) === '1'
  } catch {
    return false
  }
}

export function clearTimeoutFlag() {
  try {
    sessionStorage.removeItem(TIMEOUT_FLAG)
  } catch {
    // ignore
  }
}

/** When someone last used the portal in any tab. An idle tab must not sign out a person working in another. */
const ACTIVE_KEY = 'clts-last-active'

function readActive() {
  try {
    return Number(localStorage.getItem(ACTIVE_KEY)) || 0
  } catch {
    return 0
  }
}

function markActive() {
  try {
    // Once in five seconds is enough.
    if (Date.now() - readActive() > 5000) localStorage.setItem(ACTIVE_KEY, String(Date.now()))
  } catch {
    // storage unavailable: each tab counts on its own
  }
}

const ACTIVITY = ['pointerdown', 'keydown', 'scroll', 'touchstart', 'mousemove'] as const

export function SessionTimeout() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { logout, settings } = useStore()
  // RFP §8.2: idle-session timeout. The administrator sets the minutes under Settings.
  const idleMs = settings.idleMinutes * 60 * 1000
  const [remaining, setRemaining] = useState<number | null>(null)
  const idleTimer = useRef<number | undefined>(undefined)
  const warning = remaining !== null

  const armIdle = useCallback(() => {
    window.clearTimeout(idleTimer.current)
    const check = () => {
      const left = readActive() + idleMs - Date.now()
      // Someone is working in another tab: look again when their time is up.
      if (left > 0) idleTimer.current = window.setTimeout(check, left)
      else setRemaining(WARN_SECONDS)
    }
    idleTimer.current = window.setTimeout(check, idleMs)
  }, [idleMs])

  const expire = useCallback(() => {
    setRemaining(null)
    // The sign-out redirect can win over navigate(), so the login page reads this flag instead of the URL.
    try {
      sessionStorage.setItem(TIMEOUT_FLAG, '1')
    } catch {
      // storage unavailable: the login page simply shows no notice
    }
    logout('timeout')
    navigate('/login', { replace: true })
  }, [logout, navigate])

  const signOut = useCallback(() => {
    setRemaining(null)
    logout()
    navigate('/login', { replace: true })
  }, [logout, navigate])

  useEffect(() => {
    armIdle()
    const onActivity = () => {
      if (warning) return
      markActive()
      armIdle()
    }
    // Work in another tab closes the warning here.
    const onOtherTab = (event: StorageEvent) => {
      if (event.key === ACTIVE_KEY && event.newValue) setRemaining(null)
    }
    const onPreview = () => setRemaining(WARN_SECONDS)
    ACTIVITY.forEach((name) => window.addEventListener(name, onActivity, { passive: true }))
    window.addEventListener(PREVIEW_EVENT, onPreview)
    window.addEventListener('storage', onOtherTab)
    return () => {
      window.clearTimeout(idleTimer.current)
      ACTIVITY.forEach((name) => window.removeEventListener(name, onActivity))
      window.removeEventListener(PREVIEW_EVENT, onPreview)
      window.removeEventListener('storage', onOtherTab)
    }
  }, [armIdle, warning])

  useEffect(() => {
    if (remaining === null) return
    if (remaining <= 0) {
      expire()
      return
    }
    const tick = window.setTimeout(() => setRemaining((value) => (value === null ? null : value - 1)), 1000)
    return () => window.clearTimeout(tick)
  }, [remaining, expire])

  if (!warning) return null
  return (
    <div className="no-print fixed inset-0 z-50 grid place-items-center bg-slate-900/50 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-5" role="alertdialog" aria-modal="true" aria-labelledby="timeout-title">
        <h2 id="timeout-title" className="flex items-center gap-2 text-xl font-bold">
          <Clock aria-hidden size={22} />
          {t('session.title')}
        </h2>
        <p className="mt-2">{t('session.body', { seconds: remaining })}</p>
        <p className="mt-3 text-4xl font-bold tabular-nums" aria-live="polite">
          0:{String(Math.max(0, remaining)).padStart(2, '0')}
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Button
            autoFocus
            onClick={() => {
              setRemaining(null)
              markActive()
              armIdle()
            }}
          >
            {t('session.stay')}
          </Button>
          <Button variant="secondary" onClick={signOut}>
            {t('common.signOut')}
          </Button>
        </div>
      </div>
    </div>
  )
}
