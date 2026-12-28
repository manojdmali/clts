import { CircleAlert, CircleCheck, TriangleAlert, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useStore } from '../store/Store.tsx'

/** Bottom-right notice after a save. Sits outside the portal stationery so the edge and shadow stay. */
export function ToastHost({ place = 'page' }: { place?: 'page' | 'phone' }) {
  const { t } = useTranslation()
  const { flash, clearFlash } = useStore()
  if (!flash) return null
  const message = flash.text ?? t(flash.key)
  const Icon = flash.tone === 'ok' ? CircleCheck : flash.tone === 'warn' ? TriangleAlert : CircleAlert
  return (
    <div className={`toast-host no-print ${place === 'phone' ? 'phone' : ''}`} role={flash.tone === 'ok' ? 'status' : 'alert'} aria-live={flash.tone === 'ok' ? 'polite' : 'assertive'}>
      <div className={`toast-card ${flash.tone}`}>
        <span className="toast-bar" aria-hidden />
        <p className="toast-body">
          <Icon aria-hidden size={18} />
          <span>{message}</span>
        </p>
        <button type="button" className="toast-close" onClick={clearFlash} aria-label={t('common.close')}>
          <X aria-hidden size={16} />
        </button>
      </div>
    </div>
  )
}
