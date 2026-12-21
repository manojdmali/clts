// The address of the CLTS Field mobile web app, shown with a QR code wherever officers might need it.

import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { QRCodeSVG } from 'qrcode.react'
import { Copy, ExternalLink, Smartphone } from 'lucide-react'
import mobileConfig from '../../data/mobile-app.json'
import { publicUrl } from '../../lib/publicUrl.ts'

/**
 * Where the mobile app lives. Plug-and-play order: VITE_MOBILE_URL (build setting),
 * then app.publicUrl in src/data/mobile-app.json, then this server's own /mobile/ path.
 */
export function mobileAppUrl() {
  const fromEnv = (import.meta.env.VITE_MOBILE_URL as string | undefined)?.trim()
  if (fromEnv) return fromEnv
  if (mobileConfig.app.publicUrl.trim()) return mobileConfig.app.publicUrl.trim()
  return `${window.location.origin}${publicUrl(mobileConfig.app.path)}`
}

function isLocalOnly(url: string) {
  try {
    const host = new URL(url).hostname
    return host === 'localhost' || host === '127.0.0.1' || host === '[::1]'
  } catch {
    return false
  }
}

export function MobileLinkCard({ compact = false }: { compact?: boolean }) {
  const { t } = useTranslation()
  const [copied, setCopied] = useState(false)
  const url = mobileAppUrl()

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2500)
    } catch {
      setCopied(false)
    }
  }

  return (
    <section className="rounded-2xl border border-brand-600 bg-brand-50/60 p-4" aria-labelledby="mobile-link-title">
      <div className={`grid gap-4 ${compact ? 'sm:grid-cols-[1fr_auto]' : 'sm:grid-cols-[1fr_auto]'} sm:items-center`}>
        <div className="grid gap-2">
          <h2 id="mobile-link-title" className="flex items-center gap-2 text-lg font-bold">
            <Smartphone aria-hidden size={20} />
            {t('mobile.linkTitle')}
          </h2>
          <p className="text-slate-700">{t('mobile.linkLede')}</p>
          <p className="break-all rounded-lg bg-white px-3 py-2 font-mono text-sm ring-1 ring-slate-200">{url}</p>
          <div className="flex flex-wrap gap-2">
            <a
              href={url}
              target="_blank"
              rel="noopener"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-brand-700 px-4 font-semibold text-white"
            >
              <ExternalLink aria-hidden size={16} />
              {t('mobile.linkOpen')}
            </a>
            <button
              type="button"
              onClick={() => void copy()}
              className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 font-semibold"
            >
              <Copy aria-hidden size={16} />
              {copied ? t('mobile.linkCopied') : t('mobile.linkCopy')}
            </button>
          </div>
          {isLocalOnly(url) ? <p className="text-sm text-slate-700">{t('mobile.linkLocal')}</p> : null}
        </div>
        <figure className="mx-auto grid justify-items-center gap-1">
          <div className="rounded-xl bg-white p-2 ring-1 ring-slate-200">
            <QRCodeSVG value={url} size={compact ? 112 : 132} marginSize={1} title={t('mobile.scan')} />
          </div>
          <figcaption className="text-xs font-semibold text-slate-700">{t('mobile.scan')}</figcaption>
        </figure>
      </div>
    </section>
  )
}
