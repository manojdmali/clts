// The field app inside the web portal (/app/field): the phone in a frame, what to try, and the link
// to the standalone mobile web app (/mobile/) that officers open on their own phones.

import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useStore } from '../../store/Store.tsx'
import { FieldPhone, mobileFeatures } from './FieldPhone.tsx'
import { MobileLinkCard } from './MobileLink.tsx'

export function FieldApp() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { user } = useStore()
  if (!user) return null
  const canCapture = mobileFeatures(user.role).includes('capture')

  return (
    <div className="grid gap-6 lg:grid-cols-[auto_1fr] lg:items-start">
      <FieldPhone key={user.id} framed onOpenFull={(id) => navigate(`/app/cases/${id}`)} />

      <div className="grid content-start gap-4">
        <aside className="grid content-start gap-3 rounded-2xl border border-slate-200 bg-white p-4">
          <h1 className="text-2xl font-bold">{t('field.title')}</h1>
          <p>{t('field.lede')}</p>
          <h2 className="font-bold">{t('field.tryTitle')}</h2>
          <ol className="grid list-decimal gap-1 pl-5">
            {(canCapture ? ['try1', 'try2', 'try3', 'try4'] : ['tryApprove']).map((key) => (
              <li key={key}>{t(`field.${key}`)}</li>
            ))}
          </ol>
          <h2 className="font-bold">{t('field.realTitle')}</h2>
          <ul className="grid list-disc gap-1 pl-5">
            {['real1', 'real2', 'real3', 'real4', 'real5'].map((key) => (
              <li key={key}>{t(`field.${key}`)}</li>
            ))}
          </ul>
          <p className="text-sm text-slate-700">{t('field.production')}</p>
        </aside>
        <MobileLinkCard />
      </div>
    </div>
  )
}
