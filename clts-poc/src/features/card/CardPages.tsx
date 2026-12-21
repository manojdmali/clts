import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { QRCodeSVG } from 'qrcode.react'
import { useStore } from '../../store/Store.tsx'
import { canViewCase, isStateRole } from '../../store/workflow.ts'
import { formatDate, formatMoney, pickText } from '../../lib/format.ts'
import { publicUrl } from '../../lib/publicUrl.ts'
import { schemeById } from '../../lib/schemes.ts'
import { districtLabel } from '../../components/caseUi.tsx'
import { Button, Notice, PageHeading } from '../../components/ui.tsx'
import { PublicShell } from '../../components/PublicBar.tsx'
import { BrandLogo } from '../../components/Brand.tsx'

export function CardPage() {
  const { id = '' } = useParams()
  const { t } = useTranslation()
  const { user, cases, locale } = useStore()
  const childCase = cases.find((item) => item.id === id)
  if (!user || !childCase || !canViewCase(user, childCase)) return <Notice tone="warn">{t('case.notFound')}</Notice>
  const issued = Boolean(childCase.cwc?.cardApproved)
  const url = `${window.location.origin}${publicUrl(`/verify/${childCase.childId}`)}`
  const photo = Boolean(childCase.photoDataUrl)
  const name = pickText(locale, childCase.name, childCase.nameHi)
  const otherName = locale === 'hi' ? childCase.name : childCase.nameHi
  const schemes = childCase.rehab.filter((entry) => entry.recommended)
  const rows: [string, string][] = [
    [t('case.age'), t('case.years', { age: childCase.age })],
    [t('case.gender'), t(`gender.${childCase.gender}`)],
    [t('case.district'), districtLabel(childCase.districtId, locale)],
    [t('case.caste'), t(`caste.${childCase.caste}`)],
    [t('case.rescueDate'), formatDate(childCase.rescueDate, locale)],
    [t('case.guardian'), childCase.guardianName || t('common.none')],
    [t('case.produced'), childCase.producedOn ? formatDate(childCase.producedOn, locale) : t('common.none')],
    [t('case.aadhaar'), childCase.aadhaarLast4 || t('common.none')],
    [t('case.compensation'), formatMoney(childCase.compensation, locale)],
    [t('card.stamp'), childCase.cwc ? formatDate(childCase.cwc.orderDate, locale) : t('common.none')],
  ]
  return (
    <div className="grid gap-4">
      <div className="no-print flex flex-wrap items-end justify-between gap-3">
        <PageHeading title={t('card.title')} lede={issued ? t('card.issued') : t('card.draft')} />
        <Button onClick={() => window.print()}>{t('card.print')}</Button>
      </div>
      <article className="print-card mx-auto w-full max-w-3xl break-inside-avoid border-2 border-ink bg-white">
        <header className="flex items-center gap-4 border-b-2 border-brand-800 bg-[#f4f6f8] px-4 py-3">
          <BrandLogo className="h-14 max-w-[15rem]" />
          <div className="ml-auto text-right">
            <p className="text-[11px] font-bold tracking-wide uppercase">Government of Bihar</p>
            <p className="text-sm font-bold">बिहार सरकार</p>
            <h1 className="mt-1 text-sm font-bold leading-tight">{t('card.title')}</h1>
          </div>
        </header>
        <p className="border-b border-ink px-4 py-1 text-center text-[11px] font-semibold">{t('app.dept')}</p>
        <p className={`border-b border-ink px-4 py-1 text-center text-xs font-bold tracking-wide uppercase ${issued ? 'bg-brand-100' : 'bg-amber-50'}`}>
          {issued ? t('card.issued') : t('card.draft')}
        </p>
        <div className="grid grid-cols-[6.6rem_minmax(0,1fr)_7.6rem] items-start gap-3 px-4 py-4">
          <figure className="w-full border-2 border-brand-800 bg-white">
            <div className="m-1 border border-brand-800 bg-[#e7f2ea]">
              <img
                src={childCase.photoDataUrl || publicUrl('/child-placeholder.svg')}
                alt={photo ? name : ''}
                className={`h-36 w-full ${photo ? 'object-cover' : 'object-contain p-4'}`}
              />
            </div>
            <figcaption className="bg-brand-800 px-1 py-1 text-center text-[9px] font-bold tracking-wide text-white uppercase">
              {photo ? t('files.photo') : t('form.affix')}
            </figcaption>
          </figure>
          <div className="min-w-0">
            <p className="text-[11px] font-bold tracking-wide text-slate-500 uppercase">{t('case.name')}</p>
            <h2 className="text-2xl font-bold leading-tight">{name}</h2>
            {otherName && otherName !== name ? <p className="text-base font-semibold">{otherName}</p> : null}
            <p className="mt-2 text-sm font-semibold">
              {t('case.years', { age: childCase.age })} · {t(`gender.${childCase.gender}`)} · {districtLabel(childCase.districtId, locale)}
            </p>
            <p className="mt-2 text-sm">{pickText(locale, childCase.rescuePlace, childCase.rescuePlaceHi)}</p>
          </div>
          <div className="flex w-full flex-col items-center border-2 border-ink bg-white px-1.5 py-2 text-center">
            <QRCodeSVG value={url} size={92} marginSize={0} title={childCase.childId} />
            <p className="mt-2 text-[10px] font-bold tracking-wide uppercase">{t('card.idLabel')}</p>
            <p className="font-mono text-[11px] leading-tight font-bold break-all">{childCase.childId}</p>
            <p className="mt-1 text-[10px] leading-tight text-slate-600">{t('card.scan')}</p>
            <Link className="no-print mt-1 text-xs font-semibold text-brand-800" to={`/verify/${childCase.childId}`}>
              {t('card.verify')}
            </Link>
          </div>
        </div>
        <h2 className="border-y border-ink bg-[#f4f6f8] px-4 py-1 text-[11px] font-bold tracking-wide uppercase">{t('card.particulars')}</h2>
        <dl className="grid min-[520px]:grid-cols-2">
          {rows.map(([label, value]) => (
            <div key={label} className="grid grid-cols-[7.25rem_minmax(0,1fr)] border-b border-ink/15">
              <dt className="px-4 py-2 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">{label}</dt>
              <dd className="px-3 py-2 text-sm font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
        <h2 className="border-y border-ink bg-[#f4f6f8] px-4 py-1 text-[11px] font-bold tracking-wide uppercase">{t('card.schemes')}</h2>
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="text-left text-[11px] tracking-wide text-slate-500 uppercase">
              <th className="px-4 py-1.5 font-semibold">{t('card.schemes')}</th>
              <th className="px-3 py-1.5 font-semibold">{t('rehab.enrolled')}</th>
              <th className="px-3 py-1.5 font-semibold">{t('rehab.dbt')}</th>
            </tr>
          </thead>
          <tbody>
            {schemes.map((entry) => {
              const scheme = schemeById(entry.schemeId)
              if (!scheme) return null
              return (
                <tr key={entry.schemeId} className="border-t border-ink/15">
                  <td className="px-4 py-1.5 font-semibold">{pickText(locale, scheme.name, scheme.nameHi)}</td>
                  <td className="px-3 py-1.5 whitespace-nowrap">{entry.enrolled ? t('rehab.enrolled') : t('card.notEnrolled')}</td>
                  <td className="px-3 py-1.5 whitespace-nowrap">{t(`dbt.${entry.dbtStatus}`)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
        <footer className="flex items-center justify-between gap-3 border-t-2 border-ink px-4 py-3">
          <p className="text-sm font-bold">{issued ? t('card.stamp') : t('card.noStamp')}</p>
          <p className="font-mono text-sm font-bold">{childCase.childId}</p>
        </footer>
      </article>
    </div>
  )
}

function maskIdentity(value: string) {
  return value
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => (part.length <= 1 ? '•' : `${part.slice(0, 1)}${'•'.repeat(Math.min(part.length - 1, 4))}`))
    .join(' ')
}

export function VerifyPage() {
  const { childId = '' } = useParams()
  const { t } = useTranslation()
  const { user, cases, locale } = useStore()
  const childCase = cases.find((item) => item.childId === childId)
  const full = Boolean(user && childCase && (isStateRole(user.role) || user.districtId === childCase.districtId))
  return (
    <PublicShell showEnter={!user}>
      <div className="mx-auto max-w-3xl">
        <PageHeading title={t('verify.title')} lede={t('verify.lede')} />
        {!childCase ? <Notice tone="warn">{t('verify.missing')}</Notice> : null}
        {childCase ? (
          <article className="border border-ink bg-white">
            <div className="flex items-start justify-between gap-4 border-b border-ink bg-[#f4f6f8] px-4 py-3">
              <div>
                <p className="text-sm font-bold uppercase">{t('verify.verified')}</p>
                <p className="mt-1 font-mono text-lg font-bold">{childCase.childId}</p>
                <h2 className="text-xl font-bold">
                  {full ? pickText(locale, childCase.name, childCase.nameHi) : maskIdentity(pickText(locale, childCase.name, childCase.nameHi))}
                </h2>
              </div>
              <img
                src={full && childCase.photoDataUrl ? childCase.photoDataUrl : publicUrl('/child-placeholder.svg')}
                alt=""
                className={`h-28 w-24 border border-ink bg-white ${full && childCase.photoDataUrl ? 'object-cover' : 'object-contain p-2'}`}
              />
            </div>
            <dl className="grid sm:grid-cols-2">
              {(
                [
                  [t('case.age'), t('case.years', { age: childCase.age })],
                  [t('case.gender'), t(`gender.${childCase.gender}`)],
                  [t('case.district'), districtLabel(childCase.districtId, locale)],
                  [t('case.rescueDate'), formatDate(childCase.rescueDate, locale)],
                  [t('case.place'), full ? pickText(locale, childCase.rescuePlace, childCase.rescuePlaceHi) : districtLabel(childCase.districtId, locale)],
                  [t('case.guardian'), full ? childCase.guardianName || t('common.none') : maskIdentity(childCase.guardianName || '')],
                  [t('case.produced'), childCase.producedOn ? formatDate(childCase.producedOn, locale) : t('common.none')],
                  [t('case.aadhaar'), childCase.aadhaarLast4 ? `XXXX-XXXX-${childCase.aadhaarLast4}` : t('common.none')],
                  [t('card.title'), childCase.cwc?.cardApproved ? t('verify.approved') : t('verify.waiting')],
                ] as [string, string][]
              ).map(([label, value]) => (
                <div key={label} className="border-b border-ink/10 px-4 py-2">
                  <dt className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">{label}</dt>
                  <dd className="text-sm font-semibold">{value}</dd>
                </div>
              ))}
            </dl>
            <div className="px-4 py-3">
              <h3 className="text-sm font-bold uppercase">{t('verify.benefits')}</h3>
              <ul className="mt-2 grid gap-1 text-sm">
                {childCase.rehab.filter((entry) => entry.recommended && entry.enrolled).length === 0 ? <li>{t('verify.noBenefits')}</li> : null}
                {childCase.rehab
                  .filter((entry) => entry.recommended && entry.enrolled)
                  .map((entry) => {
                    const scheme = schemeById(entry.schemeId)
                    if (!scheme) return null
                    return (
                      <li key={entry.schemeId}>
                        {pickText(locale, scheme.name, scheme.nameHi)} — {t(`dbt.${entry.dbtStatus}`)}
                      </li>
                    )
                  })}
              </ul>
              <p className="mt-3 text-sm text-slate-600">{t('verify.masked')}</p>
              {full ? <p className="mt-2 text-sm">{t('verify.more')}</p> : null}
              {user && canViewCase(user, childCase) ? (
                <Link className="mt-3 inline-flex font-semibold text-brand-800" to={`/app/cases/${childCase.id}`}>
                  {t('verify.openCase')}
                </Link>
              ) : null}
            </div>
          </article>
        ) : null}
      </div>
    </PublicShell>
  )
}
