// The app icon beside an officer who works on the phone app. For the administrator of a demo it opens
// the phone app as that officer; the portal stays signed in as the administrator.

import { useTranslation } from 'react-i18next'
import { DEMO_MODE } from '../../lib/demo.ts'
import { pickText } from '../../lib/format.ts'
import { publicUrl } from '../../lib/publicUrl.ts'
import { useStore } from '../../store/Store.tsx'
import type { User } from '../../store/types.ts'
import { mobileFeatures } from './FieldPhone.tsx'

export function PhoneViewLink({ officer, keepPlace = false }: { officer: User; /** Leaves an equal gap for officers without the app, so names line up. */ keepPlace?: boolean }) {
  const { t } = useTranslation()
  const { user, locale, openPhoneAs } = useStore()
  if (mobileFeatures(officer.role).length === 0) return keepPlace ? <span className="w-9 shrink-0" aria-hidden="true" /> : null
  const icon = <img src={publicUrl('/mobile/icon-192.png')} alt="" width={28} height={28} className="h-7 w-7 rounded-lg" />
  const name = pickText(locale, officer.name, officer.nameHi)
  if (!DEMO_MODE || user?.role !== 'admin' || !officer.active) {
    return (
      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center opacity-60" title={t('phoneView.uses')}>
        {icon}
        <span className="sr-only">{t('phoneView.uses')}</span>
      </span>
    )
  }
  return (
    <a
      href={publicUrl('/mobile/')}
      target="clts-phone"
      onClick={() => openPhoneAs(officer.id)}
      title={t('phoneView.open', { name })}
      aria-label={t('phoneView.open', { name })}
      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ring-1 ring-brand-600/40 hover:bg-brand-50 hover:ring-2 hover:ring-brand-700"
    >
      {icon}
    </a>
  )
}
