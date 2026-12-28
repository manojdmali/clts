import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { childLabel } from '../../components/caseUi.tsx'
import { Notice } from '../../components/ui.tsx'
import { districtById } from '../../data/masters.ts'
import { pickText } from '../../lib/format.ts'
import { alertsFor } from '../../store/alerts.ts'
import { useStore } from '../../store/Store.tsx'

/** Late SIR reports: DCPO inbox, with the SMS and email the demo records as sent. */
export function EscalationInbox() {
  const { t } = useTranslation()
  const { user, users, cases, settings, locale } = useStore()
  if (!user) return null
  if (!['dcpu', 'dm', 'cwc', 'lc', 'scps', 'admin'].includes(user.role)) return null
  const late = alertsFor(user, cases, settings).filter((item) => item.kind === 'sir_late')
  const dcpo = users.find((item) => item.active && item.role === 'dcpu' && (!user.districtId || item.districtId === user.districtId))
  const dm = users.find((item) => item.active && item.role === 'dm' && (!user.districtId || item.districtId === user.districtId))
  return (
    <section className="grid gap-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <h2 className="text-lg font-bold">{t('escalation.title')}</h2>
      <p className="text-sm text-slate-600">{t('escalation.lede', { name: dcpo ? pickText(locale, dcpo.name, dcpo.nameHi) : t('roles.dcpu') })}</p>
      {late.length === 0 ? <Notice>{t('escalation.empty')}</Notice> : null}
      {late.map((item) => {
        const childCase = cases.find((row) => row.id === item.caseId)
        const district = districtById(childCase?.districtId ?? '')
        const officer = users.find((entry) => entry.active && entry.role === 'dcpu' && entry.districtId === childCase?.districtId) ?? dcpo
        const magistrate = users.find((entry) => entry.active && entry.role === 'dm' && entry.districtId === childCase?.districtId) ?? dm
        return (
          <article key={item.id} className="grid gap-1 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm">
            <Link className="font-bold text-brand-800" to={`/app/cases/${item.caseId}`}>
              {childCase ? childLabel(childCase, locale) : item.childId} · <span className="font-mono">{item.childId}</span>
            </Link>
            <p>{t('escalation.inbox', { name: officer ? pickText(locale, officer.name, officer.nameHi) : t('roles.dcpu') })}</p>
            <p>{t('escalation.sms', { phone: officer?.phone ?? '—', id: item.childId })}</p>
            <p>{t('escalation.emailDcpo', { email: `${officer?.username ?? 'dcpo'}@clts.bihar.gov`, id: item.childId })}</p>
            <p>{t('escalation.emailDm', { email: `${magistrate?.username ?? 'dm'}@clts.bihar.gov`, district: district ? pickText(locale, district.name, district.nameHi) : '', id: item.childId })}</p>
          </article>
        )
      })}
    </section>
  )
}
