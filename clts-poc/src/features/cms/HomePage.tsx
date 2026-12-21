import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  BadgeCheck,
  Backpack,
  BookOpen,
  FileText,
  GraduationCap,
  ChevronLeft,
  ChevronRight,
  HeartPulse,
  Home,
  IdCard,
  Landmark,
  Phone,
  Route,
  Scale,
  ScrollText,
  Search,
  Shield,
  Sprout,
  SunMedium,
  Utensils,
  Wheat,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import cmsJson from '../../data/cms.json'
import { departments, indicators, objectives, partners, publishedStats, purposes, resourceList, type ResourceGroup } from '../../data/portalContent.ts'
import type { CmsData } from '../../store/types.ts'
import { useStore } from '../../store/Store.tsx'
import { formatDate, formatNumber, pickText } from '../../lib/format.ts'
import { publicUrl } from '../../lib/publicUrl.ts'
import { Pager, usePaged } from '../../components/listing.tsx'
import { PublicShell } from '../../components/PublicBar.tsx'

const cms = cmsJson as CmsData

const deptIcons = [Scale, Sprout, Landmark, HeartPulse, GraduationCap, Home, Wheat]
const stepIcons = [Shield, BadgeCheck, Scale, Route]
const slides = [publicUrl('/child/child-path.jpg'), publicUrl('/child/child-school.jpg'), publicUrl('/home/hero-secretariat.jpg')]
const dayParts = [
  {
    en: 'Morning',
    hi: 'सुबह',
    span: '08:00',
    box: 'bg-brand-50',
    items: [
      { icon: Route, en: 'The walk back to school', hi: 'विद्यालय लौटने का रास्ता' },
      { icon: BookOpen, en: 'Back at a desk', hi: 'फिर से डेस्क पर' },
    ],
  },
  {
    en: 'Midday',
    hi: 'दोपहर',
    span: '12:30',
    box: 'bg-amber-50',
    items: [{ icon: Utensils, en: 'Midday meal', hi: 'मध्याह्न भोजन' }],
  },
  {
    en: 'Afternoon',
    hi: 'दोपहर बाद',
    span: '14:00',
    box: 'bg-sky-50',
    items: [
      { icon: HeartPulse, en: 'A room for a checkup', hi: 'जाँच के लिए कमरा' },
      { icon: SunMedium, en: 'The schoolyard', hi: 'विद्यालय का आँगन' },
    ],
  },
  {
    en: 'Close of day',
    hi: 'दिन का अंत',
    span: '16:30',
    box: 'bg-ink text-white',
    items: [
      { icon: Backpack, en: 'A bag ready at home', hi: 'घर पर तैयार बस्ता' },
      { icon: IdCard, en: 'The entitlement card', hi: 'हकदारी कार्ड' },
    ],
  },
]

const SLIDE_MS = 6500

function HomeSlider({ title, lede, enter, check }: { title: string; lede: string; enter: string; check: string }) {
  const { t } = useTranslation()
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const reduced = useMemo(() => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches, [])

  useEffect(() => {
    if (reduced || paused) return
    const timer = window.setInterval(() => setIndex((current) => (current + 1) % slides.length), SLIDE_MS)
    return () => window.clearInterval(timer)
  }, [index, paused, reduced])

  function go(step: number) {
    setIndex((current) => (current + step + slides.length) % slides.length)
  }

  return (
    <section
      className="relative min-h-[30rem] overflow-hidden text-white sm:min-h-[36rem]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {slides.map((src, slide) => (
        <img
          key={src}
          src={src}
          alt=""
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ${slide === index ? `opacity-100 ${reduced ? '' : 'home-ken'}` : 'opacity-0'}`}
        />
      ))}
      <div className="absolute inset-0 bg-gradient-to-r from-ink/85 via-ink/55 to-ink/25" />
      <div className="relative mx-auto flex min-h-[30rem] max-w-6xl flex-col justify-center px-4 py-16 sm:min-h-[36rem] sm:px-6">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold tracking-wide text-white/80">{t('app.gov')}</p>
          <h1 className="mt-2 max-w-xl text-4xl font-bold leading-tight sm:text-5xl">{title}</h1>
          <p className="mt-4 max-w-xl text-lg leading-relaxed text-white/90">{lede}</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Link className="inline-flex min-h-12 items-center justify-center rounded-full bg-white px-6 font-semibold text-ink" to="/login">
              {enter}
            </Link>
            <a className="inline-flex min-h-12 items-center justify-center rounded-full border border-white/80 px-6 font-semibold" href="#check">
              {check}
            </a>
          </div>
        </div>
        <div className="mt-10 flex flex-wrap items-center gap-2">
          <button type="button" className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-white/40 bg-ink/30" aria-label={t('common.prev')} onClick={() => go(-1)}>
            <ChevronLeft aria-hidden size={20} />
          </button>
          <div className="flex items-center gap-2" role="tablist">
            {slides.map((src, slide) => (
              <button key={src} type="button" role="tab" aria-selected={slide === index} aria-label={`${slide + 1}`} className="flex h-11 cursor-pointer items-center px-1" onClick={() => setIndex(slide)}>
                <span className="block h-1.5 w-12 overflow-hidden rounded-full bg-white/35">
                  {slide === index ? (
                    <span key={index} className="home-slide-bar block h-full w-full bg-white" style={{ animationPlayState: paused || reduced ? 'paused' : 'running' }} />
                  ) : null}
                </span>
              </button>
            ))}
          </div>
          <button type="button" className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-white/40 bg-ink/30" aria-label={t('common.next')} onClick={() => go(1)}>
            <ChevronRight aria-hidden size={20} />
          </button>
          <p className="ml-1 text-sm font-semibold tabular-nums text-white/90">
            {index + 1} / {slides.length}
          </p>
        </div>
      </div>
    </section>
  )
}

export function HomePage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { locale, cases } = useStore()
  const [cardId, setCardId] = useState('BR-CLTS-2026-00018')
  const notices = cms.items.filter((item) => item.kind === 'notice').slice(0, 3)
  const rescued = cases.length
  const cards = cases.filter((item) => item.cwc?.cardApproved).length
  const rehab = cases.filter((item) => ['rehab_in_progress', 'card_issued', 'monitoring'].includes(item.status)).length
  const districtCount = new Set(cases.map((item) => item.districtId)).size

  function checkCard(event: FormEvent) {
    event.preventDefault()
    const id = cardId.trim()
    if (id) navigate(`/verify/${encodeURIComponent(id)}`)
  }

  return (
    <PublicShell bleed>
      <HomeSlider title={t('app.name')} lede={t('cms.lede')} enter={t('cms.enter')} check={t('cms.verifyCard')} />

      <section className="bg-white">
        <div className="mx-auto max-w-6xl px-4 py-16">
          <div className="max-w-3xl">
            <h2 className="text-3xl font-bold leading-tight">{t('cms.childBand')}</h2>
            <p className="mt-3 text-slate-700">{t('cms.childBandLede')}</p>
          </div>
          <ol className="mt-10 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {dayParts.map((part, partIndex) => (
              <li key={part.en} className={`flex flex-col self-start rounded-3xl p-5 ${part.box}`}>
                <div className="flex items-baseline justify-between gap-3">
                  <p className="text-sm font-bold">{pickText(locale, part.en, part.hi)}</p>
                  <p className={`font-mono text-sm ${partIndex === 3 ? 'text-white/70' : 'text-slate-500'}`}>{part.span}</p>
                </div>
                <ul className="mt-4 grid flex-1 content-start gap-3">
                  {part.items.map((item) => {
                    const Icon = item.icon
                    return (
                      <li key={item.en} className="flex items-center gap-3">
                        <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl shadow-sm ${partIndex === 3 ? 'bg-white/15 text-white' : 'bg-white text-brand-800'}`}>
                          <Icon aria-hidden size={20} />
                        </span>
                        <span className="font-semibold leading-snug">{pickText(locale, item.en, item.hi)}</span>
                      </li>
                    )
                  })}
                </ul>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="bg-[#f4f7fb]">
        <div className="mx-auto grid max-w-6xl items-stretch gap-8 px-4 py-16 lg:grid-cols-2">
          <img src={publicUrl('/vector/about-system.svg')} alt="" className="h-80 w-full rounded-3xl bg-[#e8f6f0] object-contain shadow-lg lg:h-full lg:min-h-[28rem]" />
          <div className="flex flex-col justify-center">
            <p className="text-sm font-semibold text-brand-800">{t('app.gov')}</p>
            <h2 className="mt-2 text-3xl font-bold leading-tight">{t('cms.visionTitle')}</h2>
            <ul className="mt-6 grid gap-3">
              {purposes.map((item) => (
                <li key={item.en} className="flex items-start gap-3 rounded-2xl bg-white px-4 py-3 shadow-sm">
                  <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-brand-700" />
                  <p>{pickText(locale, item.en, item.hi)}</p>
                </li>
              ))}
            </ul>
            <div className="mt-6 flex flex-wrap gap-3">
              <a className="inline-flex min-h-11 items-center gap-2 rounded-full bg-red-800 px-4 font-semibold text-white" href="tel:1098">
                <Phone aria-hidden size={18} />
                1098 · {t('cms.childline')}
              </a>
              <a className="inline-flex min-h-11 items-center gap-2 rounded-full border border-slate-300 bg-white px-4 font-semibold" href="tel:112">
                <Phone aria-hidden size={18} />
                112 · {t('cms.emergency')}
              </a>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-white">
        <div className="mx-auto grid max-w-6xl items-stretch gap-8 px-4 py-16 lg:grid-cols-2">
          <div className="flex flex-col justify-center lg:order-1">
            <h2 className="text-3xl font-bold leading-tight">{t('cms.objectives')}</h2>
            <ul className="mt-6 grid gap-3">
              {objectives.map((item, index) => (
                <li key={item.en} className="flex items-start gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-50 text-sm font-bold text-brand-800">{index + 1}</span>
                  <p className="pt-1">{pickText(locale, item.en, item.hi)}</p>
                </li>
              ))}
            </ul>
          </div>
          <img src={publicUrl('/vector/clts-purpose.svg')} alt="" className="h-80 w-full rounded-3xl bg-[#eef3f8] object-contain shadow-lg lg:order-2 lg:h-full lg:min-h-[28rem]" />
        </div>
      </section>

      <section className="parallax-photo relative text-white" style={{ backgroundImage: `url('${publicUrl('/home/slide-fields.jpg')}')` }}>
        <div className="bg-ink/70">
          <div className="mx-auto max-w-6xl px-4 py-16">
            <h2 className="max-w-3xl text-2xl font-bold leading-tight">{t('cms.published')}</h2>
            <dl className="mt-8 grid gap-4 sm:grid-cols-3">
              {publishedStats.map((item) => (
                <div key={item.en} className="rounded-2xl border border-white/20 bg-white/10 px-5 py-4">
                  <dd className="text-4xl font-bold leading-none">{item.value}</dd>
                  <dt className="mt-2 text-sm leading-snug text-white/85">{pickText(locale, item.en, item.hi)}</dt>
                </div>
              ))}
            </dl>
            <p className="mt-6 max-w-3xl text-sm leading-relaxed text-white/80">{t('cms.about3')}</p>
          </div>
        </div>
      </section>

      <section className="bg-white">
        <div className="mx-auto max-w-6xl px-4 py-16">
          <h2 className="text-2xl font-bold">{t('cms.demoStats')}</h2>
          <dl className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <DemoStat label={t('cms.statsRescued')} value={formatNumber(rescued, locale)} />
            <DemoStat label={t('cms.statsCards')} value={formatNumber(cards, locale)} />
            <DemoStat label={t('cms.statsRehab')} value={formatNumber(rehab, locale)} />
            <DemoStat label={t('cms.statsDistricts')} value={formatNumber(districtCount, locale)} />
          </dl>
        </div>
      </section>

      <section className="bg-[#f4f7fb]">
        <div className="mx-auto max-w-6xl px-4 py-16">
          <h2 className="text-2xl font-bold">{t('cms.departments')}</h2>
          <ul className="mt-6 grid items-stretch gap-3 sm:grid-cols-2">
            {departments.map((item, index) => {
              const Icon = deptIcons[index] ?? Landmark
              return (
                <li key={item.en} className="flex h-full items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-ink text-white">
                    <Icon aria-hidden size={20} />
                  </span>
                  <p className="pt-2 leading-snug">{pickText(locale, item.en, item.hi)}</p>
                </li>
              )
            })}
          </ul>
          <h2 className="mt-12 text-2xl font-bold">{t('cms.partners')}</h2>
          <ul className="mt-5 flex flex-wrap gap-2">
            {partners.map((item) => (
              <li key={item.en} className="rounded-full border border-brand-100 bg-white px-4 py-2 font-semibold text-brand-800">
                {pickText(locale, item.en, item.hi)}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section
        className="relative overflow-hidden"
        style={{ backgroundColor: '#e7f3ee', backgroundImage: `url('${publicUrl('/vector/counts-pattern.svg')}')`, backgroundSize: '360px 360px' }}
      >
        <div className="relative mx-auto max-w-6xl px-4 py-16">
          <div className="max-w-3xl">
            <h2 className="text-2xl font-bold">{t('cms.indicators')}</h2>
            <p className="mt-3 leading-relaxed">{t('cms.indicatorsLede')}</p>
          </div>
          <div className="mt-8 grid items-stretch gap-4 lg:grid-cols-3">
            {indicators.map((group) => (
              <article key={group.en} className="flex h-full flex-col rounded-3xl border border-slate-200 bg-white p-5">
                <p className="text-4xl font-bold leading-none text-brand-800">{group.count}</p>
                <h3 className="mt-2 text-lg font-bold leading-snug">{pickText(locale, group.en, group.hi)}</h3>
                <ul className="mt-3 grid gap-2">
                  {group.points.map((point) => (
                    <li key={point.en} className="border-t border-slate-100 pt-2">
                      {pickText(locale, point.en, point.hi)}
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-white">
        <div className="mx-auto max-w-6xl px-4 py-16">
          <h2 className="text-2xl font-bold">{t('cms.how')}</h2>
          <ol className="mt-6 grid items-stretch gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {(['s1', 's2', 's3', 's4'] as const).map((step, index) => {
              const Icon = stepIcons[index] ?? Route
              return (
                <li key={step} className="flex h-full flex-col rounded-3xl border border-slate-200 bg-[#f4f7fb] p-5">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-700 text-white">
                    <Icon aria-hidden size={22} />
                  </span>
                  <p className="mt-4 text-sm font-bold text-brand-800">{String(index + 1).padStart(2, '0')}</p>
                  <p className="mt-1 font-semibold leading-snug">{t(`cms.${step}`)}</p>
                </li>
              )
            })}
          </ol>
        </div>
      </section>

      <section className="border-t border-slate-200 bg-[#f4f7fb]">
        <div className="mx-auto max-w-6xl px-4 py-16">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 className="text-2xl font-bold">{t('cms.resources')}</h2>
            <Link className="font-semibold text-brand-800" to="/resources">
              {t('common.open')}
            </Link>
          </div>
          <ul className="mt-6 grid gap-3 sm:grid-cols-2">
            {resourceList.slice(0, 6).map((item) => (
              <li key={item.id} className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 font-semibold">
                <FileText aria-hidden className="shrink-0 text-brand-800" size={18} />
                {pickText(locale, item.en, item.hi)}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="bg-white">
        <div className="mx-auto grid max-w-6xl items-stretch gap-4 px-4 py-16 lg:grid-cols-3">
          <div className="flex h-full flex-col rounded-3xl border border-slate-200 bg-[#f4f7fb] p-5">
            <h2 className="text-xl font-bold">{t('cms.notices')}</h2>
            <ul className="mt-4 grid flex-1 content-start gap-4">
              {notices.map((item) => (
                <li key={item.id} className="border-t border-slate-200 pt-3 first:border-0 first:pt-0">
                  <p className="text-sm text-slate-600">{formatDate(item.date, locale)}</p>
                  <Link className="font-semibold text-brand-800" to="/notices">
                    {pickText(locale, item.title, item.titleHi)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div id="check" className="flex h-full flex-col rounded-3xl border border-slate-200 bg-[#f4f7fb] p-5">
            <h2 className="text-xl font-bold">{t('cms.verifyCard')}</h2>
            <p className="mt-2">{t('cms.checkHint')}</p>
            <form className="mt-4 grid gap-3" onSubmit={checkCard}>
              <label className="sr-only" htmlFor="card-id">
                {t('cms.verifyCard')}
              </label>
              <input
                id="card-id"
                value={cardId}
                onChange={(event) => setCardId(event.target.value)}
                className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3"
              />
              <button type="submit" className="inline-flex min-h-12 items-center justify-center rounded-xl bg-brand-700 px-5 font-semibold text-white">
                {t('cms.check')}
              </button>
            </form>
          </div>
          <div className="flex h-full flex-col rounded-3xl border border-slate-200 bg-[#f4f7fb] p-5">
            <h2 className="text-xl font-bold">{t('cms.contact')}</h2>
            <p className="mt-3 leading-relaxed">{pickText(locale, cms.contact.address, cms.contact.addressHi)}</p>
            <p className="mt-3 font-semibold">
              {cms.contact.phone}
              <br />
              {cms.contact.email}
            </p>
            <Link className="mt-auto pt-4 font-semibold text-brand-800" to="/contact">
              {t('cms.reportTitle')}
            </Link>
          </div>
        </div>
      </section>
    </PublicShell>
  )
}

export function AboutPage() {
  const { t } = useTranslation()
  return (
    <PublicShell>
      <img src={publicUrl('/child/child-school.jpg')} alt="" className="h-72 w-full rounded-3xl object-cover" />
      <h1 className="mt-6 text-3xl font-bold">{t('cms.visionTitle')}</h1>
      <div className="mt-4 grid max-w-3xl gap-3 text-lg">
        <p>{t('cms.about1')}</p>
        <p>{t('cms.about2')}</p>
        <p>{t('cms.vision')}</p>
      </div>
      <AboutBlocks />
      <IndicatorBlock />
    </PublicShell>
  )
}

function AboutBlocks() {
  const { t } = useTranslation()
  const { locale } = useStore()
  return (
    <>
      <h2 className="mt-8 text-2xl font-bold">{t('cms.objectives')}</h2>
      <ul className="mt-3 grid gap-3">
        {objectives.map((item) => (
          <li key={item.en} className="rounded-2xl border border-slate-200 bg-white p-4 font-semibold">
            {pickText(locale, item.en, item.hi)}
          </li>
        ))}
      </ul>
      <h2 className="mt-8 text-2xl font-bold">{t('cms.departments')}</h2>
      <ul className="mt-3 grid gap-3 sm:grid-cols-2">
        {departments.map((item) => (
          <li key={item.en} className="rounded-2xl border border-slate-200 bg-white p-4">
            {pickText(locale, item.en, item.hi)}
          </li>
        ))}
      </ul>
      <h2 className="mt-8 text-2xl font-bold">{t('cms.partners')}</h2>
      <ul className="mt-3 flex flex-wrap gap-2">
        {partners.map((item) => (
          <li key={item.en} className="rounded-full bg-brand-50 px-4 py-2 font-semibold text-brand-800">
            {pickText(locale, item.en, item.hi)}
          </li>
        ))}
      </ul>
    </>
  )
}

function IndicatorBlock() {
  const { t } = useTranslation()
  const { locale } = useStore()
  return (
    <section className="mt-8">
      <h2 className="text-2xl font-bold">{t('cms.indicators')}</h2>
      <p className="mt-2 max-w-3xl">{t('cms.indicatorsLede')}</p>
      <div className="mt-3 grid gap-3 lg:grid-cols-3">
        {indicators.map((group) => (
          <article key={group.en} className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-3xl font-bold text-brand-800">{group.count}</p>
            <h3 className="font-bold">{pickText(locale, group.en, group.hi)}</h3>
            <ul className="mt-2 grid gap-1">
              {group.points.map((point) => (
                <li key={point.en}>{pickText(locale, point.en, point.hi)}</li>
              ))}
            </ul>
          </article>
        ))}
      </div>
    </section>
  )
}

export function ResourcesPage() {
  const { t } = useTranslation()
  const { locale } = useStore()
  const [group, setGroup] = useState<'' | ResourceGroup>('')
  const [query, setQuery] = useState('')
  const rows = useMemo(() => {
    const text = query.trim().toLowerCase()
    return resourceList.filter((item) => {
      if (group && item.group !== group) return false
      if (!text) return true
      return `${item.en} ${item.hi}`.toLowerCase().includes(text)
    })
  }, [group, query])
  const paged = usePaged(rows, 8)
  const groups: { id: '' | ResourceGroup; label: string }[] = [
    { id: '', label: t('cms.all') },
    { id: 'acts', label: t('cms.acts') },
    { id: 'orders', label: t('cms.orders') },
    { id: 'guides', label: t('cms.guides') },
  ]
  return (
    <PublicShell>
      <h1 className="text-3xl font-bold">{t('cms.resources')}</h1>
      <p className="mt-2 max-w-3xl">{t('cms.sourceNote')}</p>
      <div className="mt-4 grid gap-3">
        <label className="grid gap-1 font-semibold">
          <span className="inline-flex items-center gap-2">
            <Search aria-hidden size={16} />
            {t('common.search')}
          </span>
          <input
            className="min-h-12 rounded-xl border border-slate-300 px-3 font-normal"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <div className="flex flex-wrap gap-2" role="group" aria-label={t('cms.resources')}>
          {groups.map((item) => (
            <button
              key={item.id || 'all'}
              type="button"
              className={`min-h-12 cursor-pointer rounded-xl px-4 font-semibold ${group === item.id ? 'bg-brand-700 text-white' : 'bg-white'}`}
              onClick={() => setGroup(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>
      <ul className="mt-4 grid gap-2">
        {paged.slice.map((item) => (
          <li key={item.id} className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4">
            <GroupIcon group={item.group} />
            <div>
              <p className="text-sm font-semibold text-brand-800">{t(`cms.${item.group}`)}</p>
              <p className="font-semibold">{pickText(locale, item.en, item.hi)}</p>
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-4">
        <Pager page={paged.page} pages={paged.pages} from={paged.from} to={paged.to} total={paged.total} onPage={paged.setPage} />
      </div>
    </PublicShell>
  )
}

function GroupIcon({ group }: { group: ResourceGroup }) {
  const Icon = group === 'orders' ? ScrollText : group === 'guides' ? BookOpen : FileText
  return <Icon aria-hidden className="mt-1 shrink-0 text-brand-800" size={20} />
}

export function NoticesPage() {
  const { t } = useTranslation()
  const { locale } = useStore()
  const [kind, setKind] = useState('')
  const rows = cms.items.filter((item) => !kind || item.kind === kind)
  const paged = usePaged(rows, 3)
  const kinds = [
    ['', t('cms.all')],
    ['notice', t('cms.notices')],
    ['news', t('cms.news')],
    ['tender', t('cms.tenders')],
  ] as const
  return (
    <PublicShell>
      <h1 className="text-3xl font-bold">{t('cms.notices')}</h1>
      <div className="mt-4 flex flex-wrap gap-2">
        {kinds.map(([id, label]) => (
          <button
            key={id || 'all'}
            type="button"
            className={`min-h-12 cursor-pointer rounded-xl px-4 font-semibold ${kind === id ? 'bg-brand-700 text-white' : 'bg-white'}`}
            onClick={() => setKind(id)}
          >
            {label}
          </button>
        ))}
      </div>
      <ul className="mt-4 grid gap-4">
        {paged.slice.map((item) => (
          <li key={item.id} className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="inline-flex items-center gap-2 text-sm font-semibold text-brand-800">
              <FileText aria-hidden size={16} />
              {t(item.kind === 'notice' ? 'cms.notices' : item.kind === 'tender' ? 'cms.tenders' : 'cms.news')}
            </p>
            <p className="text-slate-600">{formatDate(item.date, locale)}</p>
            <h2 className="text-xl font-bold">{pickText(locale, item.title, item.titleHi)}</h2>
            <p className="mt-2">{pickText(locale, item.body, item.bodyHi)}</p>
          </li>
        ))}
      </ul>
      <div className="mt-4">
        <Pager page={paged.page} pages={paged.pages} from={paged.from} to={paged.to} total={paged.total} onPage={paged.setPage} />
      </div>
    </PublicShell>
  )
}

export function ContactPage() {
  const { t } = useTranslation()
  const { locale } = useStore()
  const [place, setPlace] = useState('')
  const [note, setNote] = useState('')
  const [fileName, setFileName] = useState('')
  const [ref, setRef] = useState('')

  function send(event: FormEvent) {
    event.preventDefault()
    if (!place.trim() || !note.trim()) return
    const next = `TIP-${new Date().getFullYear()}-${String(Date.now()).slice(-5)}`
    const stored = JSON.parse(localStorage.getItem('clts-poc-tips') ?? '[]') as unknown[]
    stored.unshift({ ref: next, place, note, fileName, at: new Date().toISOString() })
    localStorage.setItem('clts-poc-tips', JSON.stringify(stored.slice(0, 20)))
    setRef(next)
    setPlace('')
    setNote('')
    setFileName('')
  }

  return (
    <PublicShell>
      <h1 className="text-3xl font-bold">{t('cms.contact')}</h1>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-xl font-bold">{t('cms.offices')}</h2>
          <p className="mt-2">{pickText(locale, cms.contact.address, cms.contact.addressHi)}</p>
          <p className="mt-2">
            {t('cms.phone')}: {cms.contact.phone}
          </p>
          <p>
            {t('cms.email')}: {cms.contact.email}
          </p>
          <p className="mt-3">
            <a className="font-semibold text-brand-800" href="tel:1098">
              1098 · {t('cms.childline')}
            </a>
          </p>
          <p>
            <a className="font-semibold text-brand-800" href="tel:112">
              112 · {t('cms.emergency')}
            </a>
          </p>
        </section>
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-xl font-bold">{t('cms.reportTitle')}</h2>
          <p className="mt-2">{t('cms.reportLede')}</p>
          {ref ? <p className="mt-3 rounded-xl bg-brand-50 px-3 py-2 font-semibold">{t('cms.reportRef', { ref })}</p> : null}
          <form className="mt-4 grid gap-3" onSubmit={send}>
            <label className="block font-semibold">
              {t('cms.reportPlace')}
              <input
                required
                value={place}
                onChange={(event) => setPlace(event.target.value)}
                className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 px-3 font-normal"
              />
            </label>
            <label className="block font-semibold">
              {t('cms.reportNote')}
              <textarea
                required
                value={note}
                onChange={(event) => setNote(event.target.value)}
                className="mt-1 min-h-28 w-full rounded-xl border border-slate-300 px-3 py-2 font-normal"
              />
            </label>
            <label className="block font-semibold">
              {t('files.photo')}
              <span className="mt-1 flex min-h-12 cursor-pointer items-center justify-between gap-3 rounded-xl border border-dashed border-slate-400 px-3 font-normal">
                <span className="min-w-0 truncate">{fileName || t('files.none')}</span>
                <span className="shrink-0 rounded-lg bg-brand-700 px-3 py-2 font-semibold text-white">{t('files.choose')}</span>
                <input type="file" accept="image/*,.pdf" className="sr-only" onChange={(event) => setFileName(event.target.files?.[0]?.name ?? '')} />
              </span>
            </label>
            <button type="submit" className="inline-flex min-h-12 items-center justify-center rounded-xl bg-brand-700 font-semibold text-white">
              {t('cms.reportSend')}
            </button>
          </form>
        </section>
      </div>
    </PublicShell>
  )
}

export function LegalPage({ kind }: { kind: 'terms' | 'privacy' | 'disclaimer' }) {
  const { t } = useTranslation()
  const body = kind === 'terms' ? 'cms.termsBody' : kind === 'privacy' ? 'cms.privacyBody' : 'cms.disclaimerBody'
  const title = kind === 'terms' ? 'cms.terms' : kind === 'privacy' ? 'cms.privacy' : 'cms.disclaimer'
  return (
    <PublicShell>
      <h1 className="text-3xl font-bold">{t(title)}</h1>
      <p className="mt-4 max-w-3xl text-lg">{t(body)}</p>
    </PublicShell>
  )
}

export function SitemapPage() {
  const { t } = useTranslation()
  const pages = [
    ['/', 'cms.navHome'],
    ['/about', 'cms.navAbout'],
    ['/resources', 'cms.resources'],
    ['/notices', 'cms.navNotices'],
    ['/tenders', 'cms.tenders'],
    ['/gallery', 'cms.gallery'],
    ['/faq', 'cms.faq'],
    ['/track', 'cms.track'],
    ['/accessibility', 'cms.accessibility'],
    ['/contact', 'cms.navContact'],
    ['/login', 'cms.enter'],
    ['/terms', 'cms.terms'],
    ['/privacy', 'cms.privacy'],
    ['/disclaimer', 'cms.disclaimer'],
    ['/architecture', 'arch.nav'],
  ] as const
  return (
    <PublicShell>
      <h1 className="text-3xl font-bold">{t('cms.sitemap')}</h1>
      <ul className="mt-4 grid gap-2 sm:grid-cols-2">
        {pages.map(([to, key]) => (
          <li key={to}>
            <Link className="inline-flex min-h-12 items-center font-semibold text-brand-800" to={to}>
              {t(key)}
            </Link>
          </li>
        ))}
      </ul>
    </PublicShell>
  )
}

function DemoStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <dt className="text-sm text-slate-600">{label}</dt>
      <dd className="text-3xl font-bold text-brand-800">{value}</dd>
    </div>
  )
}
