import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import cmsJson from '../../data/cms.json'
import type { CmsData } from '../../store/types.ts'
import { formatDate, pickText } from '../../lib/format.ts'
import { publicUrl } from '../../lib/publicUrl.ts'
import { useStore } from '../../store/Store.tsx'
import { PublicShell } from '../../components/PublicBar.tsx'

const cms = cmsJson as CmsData

const albums = [
  { src: publicUrl('/child/child-path.jpg'), en: 'The walk back to school', hi: 'विद्यालय लौटने का रास्ता', place: 'Gaya', placeHi: 'गया' },
  { src: publicUrl('/child/child-school.jpg'), en: 'School enrolment after rescue', hi: 'बचाव के बाद विद्यालय नामांकन', place: 'Muzaffarpur', placeHi: 'मुजफ्फरपुर' },
  { src: publicUrl('/child/child-home.jpg'), en: 'A school bag ready at home', hi: 'घर पर तैयार स्कूल बस्ता', place: 'Gaya', placeHi: 'गया' },
  { src: publicUrl('/child/child-health.jpg'), en: 'A room kept for a checkup', hi: 'जाँच के लिए रखा कमरा', place: 'Bhagalpur', placeHi: 'भागलपुर' },
  { src: publicUrl('/child/child-meal.jpg'), en: 'Midday meal at school', hi: 'विद्यालय में मध्याह्न भोजन', place: 'Muzaffarpur', placeHi: 'मुजफ्फरपुर' },
  { src: publicUrl('/child/child-yard.jpg'), en: 'Awareness camp for flying squads', hi: 'फ्लाइंग स्क्वाड के लिए जागरूकता शिविर', place: 'Patna', placeHi: 'पटना' },
  { src: publicUrl('/child/child-card.jpg'), en: 'Entitlement card handed to a guardian', hi: 'अभिभावक को सौंपा गया हकदारी कार्ड', place: 'Bhagalpur', placeHi: 'भागलपुर' },
  { src: publicUrl('/home/story-classroom.jpg'), en: 'Committee sitting, sample photograph', hi: 'समिति की बैठक, नमूना चित्र', place: 'Gaya', placeHi: 'गया' },
]

export function TendersPage() {
  const { t } = useTranslation()
  const { locale } = useStore()
  const rows = cms.items.filter((item) => item.kind === 'tender')
  return (
    <PublicShell>
      <h1 className="text-3xl font-bold">{t('cms.tenders')}</h1>
      <p className="mt-2 max-w-3xl">{t('cms.tenderLede')}</p>
      <ul className="mt-4 grid gap-3">
        {rows.map((item) => (
          <li key={item.id} className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-sm font-semibold text-brand-800">{t('cms.tenderDemo')}</p>
            <p className="text-slate-600">{formatDate(item.date, locale)}</p>
            <h2 className="text-xl font-bold">{pickText(locale, item.title, item.titleHi)}</h2>
            <p className="mt-2">{pickText(locale, item.body, item.bodyHi)}</p>
          </li>
        ))}
      </ul>
    </PublicShell>
  )
}

export function GalleryPage() {
  const { t } = useTranslation()
  const { locale } = useStore()
  return (
    <PublicShell>
      <h1 className="text-3xl font-bold">{t('cms.gallery')}</h1>
      <p className="mt-2 max-w-3xl">{t('cms.galleryLede')}</p>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {albums.map((item) => (
          <li key={item.en} className="overflow-hidden rounded-3xl border border-slate-200 bg-white">
            <img src={item.src} alt="" className="h-56 w-full object-cover" />
            <div className="p-4">
              <p className="text-sm font-semibold text-brand-800">{pickText(locale, item.place, item.placeHi)}</p>
              <p className="mt-1 font-semibold">{pickText(locale, item.en, item.hi)}</p>
            </div>
          </li>
        ))}
      </ul>
    </PublicShell>
  )
}

const faqs = ['q24', 'qCard', 'qWho', 'qLang', 'qTip', 'qReset'] as const

export function FaqPage() {
  const { t } = useTranslation()
  return (
    <PublicShell>
      <h1 className="text-3xl font-bold">{t('cms.faq')}</h1>
      <div className="mt-4 grid gap-3">
        {faqs.map((id) => (
          <section key={id} className="rounded-2xl border border-slate-200 bg-white p-4">
            <h2 className="text-lg font-bold">{t(`cms.${id}`)}</h2>
            <p className="mt-2">{t(`cms.${id}A`)}</p>
          </section>
        ))}
      </div>
    </PublicShell>
  )
}

export function AccessibilityPage() {
  const { t } = useTranslation()
  return (
    <PublicShell>
      <h1 className="text-3xl font-bold">{t('cms.accessibility')}</h1>
      <div className="mt-4 grid max-w-3xl gap-3 text-lg">
        <p>{t('cms.access1')}</p>
        <p>{t('cms.access2')}</p>
        <p>{t('cms.access3')}</p>
      </div>
    </PublicShell>
  )
}

interface Tip {
  ref: string
  place: string
  note: string
  at: string
}

export function TrackPage() {
  const { t } = useTranslation()
  const { locale } = useStore()
  const [ref, setRef] = useState('')
  const [found, setFound] = useState<Tip | null>(null)
  const [miss, setMiss] = useState(false)

  function look(event: FormEvent) {
    event.preventDefault()
    const tips = JSON.parse(localStorage.getItem('clts-poc-tips') ?? '[]') as Tip[]
    const match = tips.find((item) => item.ref.toLowerCase() === ref.trim().toLowerCase())
    setFound(match ?? null)
    setMiss(!match)
  }

  return (
    <PublicShell>
      <h1 className="text-3xl font-bold">{t('cms.track')}</h1>
      <p className="mt-2 max-w-3xl">{t('cms.trackLede')}</p>
      <form className="mt-4 flex flex-col gap-3 sm:flex-row" onSubmit={look}>
        <label className="grid flex-1 gap-1 font-semibold">
          {t('cms.trackRef')}
          <input
            required
            value={ref}
            onChange={(event) => setRef(event.target.value)}
            className="min-h-12 rounded-xl border border-slate-300 px-3 font-normal"
          />
        </label>
        <button type="submit" className="inline-flex min-h-12 items-center justify-center self-end rounded-xl bg-brand-700 px-5 font-semibold text-white">
          {t('cms.check')}
        </button>
      </form>
      {found ? (
        <section className="mt-4 rounded-2xl border border-slate-200 bg-white p-4">
          <p className="font-semibold text-brand-800">{found.ref}</p>
          <p>{found.place}</p>
          <p className="mt-2">{found.note}</p>
          <p className="mt-2 text-slate-600">{formatDate(found.at, locale)} · {t('cms.trackReceived')}</p>
        </section>
      ) : null}
      {miss ? <p className="mt-4 font-semibold">{t('cms.trackMiss')}</p> : null}
    </PublicShell>
  )
}
