// The Child Labour Tracking System logo, used on every page of the portal and the mobile app.
// The artwork is transparent. On dark surfaces it sits on a white panel ("chip") so the dark lettering stays readable.

import { useTranslation } from 'react-i18next'
import { publicUrl } from '../lib/publicUrl.ts'

export const LOGO_SRC = publicUrl('/logo_new.png')

export function BrandLogo({ className = 'h-12', chip = false }: { className?: string; chip?: boolean }) {
  const { t } = useTranslation()
  const img = <img src={LOGO_SRC} alt={t('app.logoAlt')} width={1536} height={535} className={`w-auto object-contain ${className}`} />
  return chip ? <span className="inline-flex rounded-xl bg-white px-2.5 py-1.5 shadow-sm">{img}</span> : img
}

/** Same logo, sized for a short bar such as the mobile app header. */
export function BrandMark({ className = 'h-8 w-auto' }: { className?: string }) {
  return <img src={LOGO_SRC} alt="" width={1536} height={535} className={`object-contain ${className}`} />
}
