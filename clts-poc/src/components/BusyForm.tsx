import { useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

const WAIT_MS = 420

/** Holds the form for a short beat so a local save still feels like work is happening. */
export function useBusySubmit() {
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)

  async function run(work: () => void | Promise<void>) {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    try {
      await new Promise((resolve) => window.setTimeout(resolve, WAIT_MS))
      await work()
    } finally {
      lock.current = false
      setBusy(false)
    }
  }

  return { busy, run }
}

export function BusyForm({ busy, children, className = '', label }: { busy: boolean; children: ReactNode; className?: string; label?: string }) {
  const { t } = useTranslation()
  return (
    <div className={`busy-form ${className}`.trim()} aria-busy={busy || undefined}>
      {children}
      {busy ? (
        <div className="busy-form-cover" role="status" aria-live="polite">
          <span className="busy-form-spin" aria-hidden />
          <span>{label ?? t('common.saving')}</span>
        </div>
      ) : null}
    </div>
  )
}
