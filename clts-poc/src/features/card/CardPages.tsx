import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, BadgeCheck, Clock, FileText, IdCard, Printer, QrCode, Ruler, ShieldCheck } from 'lucide-react'
import { actById, placeName, departmentLabel, institutionLabel } from '../../data/masters.ts'
import { BANK_ACCOUNT } from '../../data/memoScan.ts'
import type { ChildCase } from '../../store/types.ts'
import { IdCardBack, IdCardFront } from './ChildIdCard.tsx'
import { useTranslation } from 'react-i18next'
import { QRCodeSVG } from 'qrcode.react'
import { useStore } from '../../store/Store.tsx'
import { canViewCase, isStateRole, rescueDistrictId } from '../../store/workflow.ts'
import { formatDate, formatMoney, pickText } from '../../lib/format.ts'
import { matchesChildId } from '../../lib/childId.ts'
import { publicUrl } from '../../lib/publicUrl.ts'
import { schemeById } from '../../lib/schemes.ts'
import { agencyNames, demoPortrait, districtLabel } from '../../components/caseUi.tsx'
import { Button, Notice, PageHeading } from '../../components/ui.tsx'
import { PublicShell } from '../../components/PublicBar.tsx'
import { BrandLogo } from '../../components/Brand.tsx'

type CardView = 'id' | 'admin'

export function CardPage() {
  const { id = '' } = useParams()
  const { t } = useTranslation()
  const { user, cases, locale } = useStore()
  const [params, setParams] = useSearchParams()
  const view: CardView = params.get('view') === 'admin' ? 'admin' : 'id'
  const childCase = cases.find((item) => item.id === id)
  if (!user || !childCase || !canViewCase(user, childCase)) return <Notice tone="warn">{t('case.notFound')}</Notice>
  const issued = Boolean(childCase.cwc?.cardApproved)
  const url = `${window.location.origin}${publicUrl(`/verify/${childCase.childId}`)}`
  const demo = !childCase.photoDataUrl ? demoPortrait(childCase) : ''
  const photo = childCase.photoDataUrl || demo || publicUrl('/child-placeholder.svg')
  const tabs: Array<{ key: CardView; icon: typeof IdCard; title: string; body: string }> = [
    { key: 'id', icon: IdCard, title: t('idcard.tabChild'), body: t('idcard.tabChildBody') },
    { key: 'admin', icon: FileText, title: t('idcard.tabAdmin'), body: t('idcard.tabAdminBody') },
  ]

  return (
    <div className="grid gap-4">
      <div className="no-print flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <Link to={`/app/cases/${childCase.id}`} className="inline-flex items-center gap-1 text-sm font-semibold text-brand-800 hover:underline">
            <ArrowLeft size={15} aria-hidden /> {pickText(locale, childCase.name, childCase.nameHi)} · {childCase.childId}
          </Link>
          <h1 className="mt-1 text-xl font-bold text-ink">{t('idcard.pageTitle')}</h1>
          <p className={`mt-1 inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold ${issued ? 'bg-brand-50 text-brand-800' : 'bg-amber-50 text-amber-800'}`}>
            {issued ? <BadgeCheck size={14} aria-hidden /> : <Clock size={14} aria-hidden />}
            {issued ? t('card.issued') : t('card.draft')}
          </p>
        </div>
        <Button className="rounded-lg" onClick={() => window.print()}>
          <Printer size={16} aria-hidden /> {view === 'id' ? t('idcard.printCard') : t('idcard.printRecord')}
        </Button>
      </div>

      <div role="tablist" aria-label={t('idcard.pageTitle')} className="no-print grid gap-2 sm:grid-cols-2">
        {tabs.map((tab) => {
          const active = view === tab.key
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setParams(tab.key === 'id' ? {} : { view: tab.key })}
              className={`flex items-start gap-3 rounded-2xl border p-3 text-left transition ${active ? 'border-brand-700 bg-brand-700 text-white shadow-md' : 'border-slate-200 bg-white hover:border-brand-600'}`}
            >
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${active ? 'bg-white/15' : 'bg-brand-50 text-brand-700'}`}>
                <tab.icon size={20} aria-hidden />
              </span>
              <span>
                <span className="block font-bold">{tab.title}</span>
                <span className={`block text-xs ${active ? 'text-white/80' : 'text-slate-600'}`}>{tab.body}</span>
              </span>
            </button>
          )
        })}
      </div>

      {view === 'id' ? (
        <section className="grid gap-4">
          <div className="print-card grid items-start gap-6 lg:grid-cols-2 print:block">
            {(['front', 'back'] as const).map((side) => (
              <figure key={side} className="mx-auto grid w-full max-w-[30rem] gap-2 print:mb-[6mm] print:w-[85.6mm]">
                {side === 'front' ? (
                  <IdCardFront childCase={childCase} photo={photo} demoPhoto={Boolean(demo)} verifyUrl={url} issued={issued} />
                ) : (
                  <IdCardBack childCase={childCase} photo={photo} demoPhoto={Boolean(demo)} verifyUrl={url} issued={issued} />
                )}
                <figcaption className="no-print text-center text-xs font-semibold uppercase tracking-wide text-slate-500">{t(`idcard.${side}`)}</figcaption>
              </figure>
            ))}
          </div>
          <ul className="no-print grid gap-2 rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-700 sm:grid-cols-3">
            <li className="flex gap-2"><Ruler size={16} aria-hidden className="mt-0.5 shrink-0 text-brand-700" /> {t('idcard.noteSize')}</li>
            <li className="flex gap-2"><ShieldCheck size={16} aria-hidden className="mt-0.5 shrink-0 text-brand-700" /> {t('idcard.notePrivacy')}</li>
            <li className="flex gap-2"><QrCode size={16} aria-hidden className="mt-0.5 shrink-0 text-brand-700" /> {t('idcard.noteQr')}</li>
          </ul>
        </section>
      ) : (
        <AdminRecord childCase={childCase} photo={photo} demoPhoto={Boolean(demo)} url={url} issued={issued} />
      )}
    </div>
  )
}

/** Full administrative record: every particular, for officers and the case file. */
function AdminRecord({ childCase, photo, demoPhoto, url, issued }: { childCase: ChildCase; photo: string; demoPhoto: boolean; url: string; issued: boolean }) {
  const { t } = useTranslation()
  const { locale } = useStore()
  const name = pickText(locale, childCase.name, childCase.nameHi)
  const otherName = locale === 'hi' ? childCase.name : childCase.nameHi
  const none = t('common.none')
  const date = (value?: string) => (value ? formatDate(value, locale) : none)
  const p = childCase.profile
  const groups: Array<{ title: string; rows: Array<[string, string]> }> = [
    {
      title: t('idcard.secIdentity'),
      rows: [
        [t('case.dob'), childCase.dob ? date(childCase.dob) : t('idcard.notKnown')],
        [t('case.age'), t('case.years', { age: childCase.age })],
        [t('case.gender'), t(`gender.${childCase.gender}`)],
        [t('case.religion'), t(`religion.${childCase.religion}`)],
        [t('case.caste'), `${t(`caste.${childCase.caste}`)}${p.casteName ? ` · ${p.casteName}` : ''}`],
        [t('profile.education'), t(`education.${p.education}`)],
        [t('profile.father'), p.fatherName || none],
        [t('profile.mother'), p.motherName || none],
      ],
    },
    {
      title: t('idcard.secRescue'),
      rows: [
        [t('case.rescueDate'), `${date(childCase.rescueDate)}${p.rescueTime ? ` · ${p.rescueTime}` : ''}`],
        [t('case.place'), pickText(locale, childCase.rescuePlace, childCase.rescuePlaceHi) || none],
        [t('case.district'), districtLabel(rescueDistrictId(childCase), locale)],
        [t('case.block'), placeName('block', childCase.blockId, locale) || none],
        [t('case.station'), placeName('station', childCase.stationId, locale) || none],
        [t('case.employer'), childCase.employerName || none],
        [t('case.work'), pickText(locale, childCase.natureOfWork, childCase.natureOfWorkHi) || none],
        [t('case.agency'), agencyNames(childCase.rescueAgencies, t)],
        [t('case.fir'), childCase.firNo || none],
        [t('case.acts'), childCase.acts.map((actId) => { const act = actById(actId); return act ? pickText(locale, act.name, act.nameHi) : actId }).join('; ') || none],
      ],
    },
    {
      title: t('idcard.secFamily'),
      rows: [
        [t('case.guardian'), childCase.guardianName ? `${childCase.guardianName} (${t(`relation.${childCase.guardianRelation}`)})` : none],
        [t('case.phone'), childCase.guardianPhone || none],
        [t('profile.addressTitle'), [p.village, p.panchayat, p.homeDistrict, p.homeState, p.pincode].filter(Boolean).join(', ') || none],
        [t('case.income'), childCase.familyIncome ? formatMoney(childCase.familyIncome, locale) : none],
        [t('case.aadhaar'), childCase.aadhaarLast4 ? `XXXX XXXX ${childCase.aadhaarLast4}` : none],
        ...(BANK_ACCOUNT ? ([[t('case.bank'), childCase.bankAccount ? `XXXXXX${childCase.bankAccount.slice(-4)} · ${childCase.ifsc}` : none]] as [string, string][]) : []),
      ],
    },
    {
      title: t('idcard.secCommittee'),
      rows: [
        [t('case.status'), t(`status.${childCase.status}`)],
        [t('case.produced'), date(childCase.producedOn)],
        [t('cwc.orderOn'), date(childCase.cwc?.orderDate)],
        [t('cwc.placement'), childCase.cwc ? [t(`placement.${childCase.cwc.placement}`), institutionLabel(childCase.cwc.institutionId, locale)].filter(Boolean).join(' — ') : none],
        [t('finalOrder.title'), childCase.cwc?.finalOrderType ? t(`finalOrder.${childCase.cwc.finalOrderType}`) : none],
        [t('card.stamp'), issued ? date(childCase.cwc?.cardDate || childCase.cwc?.orderDate) : t('card.noStamp')],
        [t('case.compensation'), `${childCase.compensation ? formatMoney(childCase.compensation, locale) : t('common.notRecorded')} · ${t(`compStatus.${childCase.compensationStatus}`)}`],
      ],
    },
  ]
  const schemes = childCase.rehab.filter((entry) => entry.recommended)

  return (
    <article className="print-card mx-auto w-full max-w-5xl overflow-hidden rounded-2xl border border-slate-300 bg-white shadow-sm">
      <header className="flex flex-wrap items-center gap-4 border-b-4 border-brand-800 bg-[#f4f6f8] px-5 py-3">
        <BrandLogo className="h-12 max-w-[14rem]" />
        <div className="ml-auto text-right">
          <p className="text-[11px] font-bold uppercase tracking-wide">Government of Bihar · बिहार सरकार</p>
          <p className="text-[11px] font-semibold text-slate-600">{t('app.dept')}</p>
          <h2 className="mt-1 text-base font-bold leading-tight">{t('idcard.adminTitle')}</h2>
        </div>
      </header>
      <p className={`border-b border-slate-200 px-5 py-1.5 text-center text-xs font-bold uppercase tracking-wide ${issued ? 'bg-brand-50 text-brand-800' : 'bg-amber-50 text-amber-800'}`}>
        {issued ? t('card.issued') : t('card.draft')} · {t('idcard.confidential')}
      </p>

      <div className="grid gap-5 p-5 md:grid-cols-[9rem_minmax(0,1fr)_9rem]">
        <figure className="mx-auto w-36 md:w-full">
          <img src={photo} alt={name} className="aspect-[3.5/4.5] w-full rounded-lg border-2 border-brand-800 object-cover" />
          <figcaption className="mt-1 text-center text-[10px] font-semibold uppercase text-slate-500">{demoPhoto ? t('idcard.demoPhotoLong') : t('files.photo')}</figcaption>
        </figure>
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">{t('case.name')}</p>
          <h3 className="text-2xl font-bold leading-tight text-ink">{name}</h3>
          {otherName && otherName !== name ? <p className="text-lg font-semibold text-slate-700">{otherName}</p> : null}
          <p className="mt-2 text-sm font-semibold">
            {t('case.years', { age: childCase.age })} · {t(`gender.${childCase.gender}`)} · {districtLabel(childCase.districtId, locale)}
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {[
              [t('card.idLabel'), childCase.childId],
              [t('idcard.legacy'), p.legacyId || none],
              [t('idcard.repeat'), p.previousChildId || none],
            ].map(([label, value]) => (
              <div key={label} className="rounded-lg bg-slate-50 px-2.5 py-1.5">
                <p className="text-[10px] font-semibold uppercase text-slate-500">{label}</p>
                <p className="truncate font-mono text-xs font-bold">{value}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="flex flex-col items-center rounded-xl border border-slate-300 p-2 text-center">
          <QRCodeSVG value={url} size={104} marginSize={0} title={childCase.childId} />
          <p className="mt-1.5 text-[10px] leading-tight text-slate-600">{t('card.scan')}</p>
          <Link className="no-print mt-1 text-xs font-semibold text-brand-800" to={`/verify/${childCase.childId}`}>
            {t('card.verify')}
          </Link>
        </div>
      </div>

      <div className="grid gap-px bg-slate-200 lg:grid-cols-2">
        {groups.map((group) => (
          <section key={group.title} className="bg-white">
            <h3 className="border-y border-slate-200 bg-[#f4f6f8] px-5 py-1.5 text-[11px] font-bold uppercase tracking-wide">{group.title}</h3>
            <dl>
              {group.rows.map(([label, value]) => (
                <div key={label} className="grid grid-cols-[10rem_minmax(0,1fr)] border-b border-slate-100 last:border-0">
                  <dt className="px-5 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</dt>
                  <dd className="px-3 py-1.5 text-sm font-semibold">{value}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>

      <h3 className="border-y border-slate-200 bg-[#f4f6f8] px-5 py-1.5 text-[11px] font-bold uppercase tracking-wide">{t('card.schemes')}</h3>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[32rem] border-collapse text-sm">
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wide text-slate-500">
              <th className="px-5 py-1.5 font-semibold">{t('card.schemes')}</th>
              <th className="px-3 py-1.5 font-semibold">{t('masters.department')}</th>
              <th className="px-3 py-1.5 font-semibold">{t('rehab.enrolled')}</th>
              <th className="px-3 py-1.5 font-semibold">{t('rehab.dbt')}</th>
            </tr>
          </thead>
          <tbody>
            {schemes.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-5 py-2 text-slate-500">{none}</td>
              </tr>
            ) : null}
            {schemes.map((entry) => {
              const scheme = schemeById(entry.schemeId)
              if (!scheme) return null
              return (
                <tr key={entry.schemeId} className="border-t border-slate-100">
                  <td className="px-5 py-1.5 font-semibold">{pickText(locale, scheme.name, scheme.nameHi)}</td>
                  <td className="px-3 py-1.5">{departmentLabel(scheme.department, locale)}</td>
                  <td className="whitespace-nowrap px-3 py-1.5">{entry.enrolled ? t('rehab.enrolled') : t('card.notEnrolled')}</td>
                  <td className="whitespace-nowrap px-3 py-1.5">{t(`dbt.${entry.dbtStatus}`)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <footer className="grid gap-6 border-t-2 border-ink px-5 py-4 sm:grid-cols-3">
        {[t('idcard.signLeo'), t('idcard.signCwc'), t('idcard.signDcpu')].map((label) => (
          <div key={label} className="pt-8">
            <p className="border-t border-slate-400 pt-1 text-xs font-semibold text-slate-600">{label}</p>
          </div>
        ))}
        <p className="text-[11px] text-slate-500 sm:col-span-3">
          {t('idcard.printedNote', { id: childCase.childId, date: formatDate(new Date().toISOString().slice(0, 10), locale) })}
        </p>
      </footer>
    </article>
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
  const childCase = cases
    .filter((item) => matchesChildId(item.childId, childId))
    .sort((a, b) => Number(Boolean(b.cwc?.cardApproved)) - Number(Boolean(a.cwc?.cardApproved)) || b.rescueDate.localeCompare(a.rescueDate))[0]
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
                (full
                  ? [
                      [t('case.age'), t('case.years', { age: childCase.age })],
                      [t('case.gender'), t(`gender.${childCase.gender}`)],
                      [t('case.district'), districtLabel(childCase.districtId, locale)],
                      [t('case.rescueDate'), formatDate(childCase.rescueDate, locale)],
                      [t('case.place'), pickText(locale, childCase.rescuePlace, childCase.rescuePlaceHi)],
                      [t('case.guardian'), childCase.guardianName || t('common.none')],
                      [t('case.produced'), childCase.producedOn ? formatDate(childCase.producedOn, locale) : t('common.none')],
                      [t('case.aadhaar'), childCase.aadhaarLast4 ? `XXXX-XXXX-${childCase.aadhaarLast4}` : t('common.none')],
                      [t('card.title'), childCase.cwc?.cardApproved ? t('verify.approved') : t('verify.waiting')],
                    ]
                  : [
                      [t('case.age'), t('verify.hidden')],
                      [t('case.gender'), t('verify.hidden')],
                      [t('case.district'), t('verify.hidden')],
                      [t('case.rescueDate'), t('verify.hidden')],
                      [t('case.place'), t('verify.hidden')],
                      [t('case.guardian'), maskIdentity(childCase.guardianName || '')],
                      [t('case.aadhaar'), t('verify.hidden')],
                      [t('card.title'), childCase.cwc?.cardApproved ? t('verify.approved') : t('verify.waiting')],
                    ]) as [string, string][]
              ).map(([label, value]) => (
                <div key={label} className="border-b border-ink/10 px-4 py-2">
                  <dt className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">{label}</dt>
                  <dd className="text-sm font-semibold">{value}</dd>
                </div>
              ))}
            </dl>
            <div className="px-4 py-3">
              {full ? (
                <>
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
                </>
              ) : null}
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
