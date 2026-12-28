// The dark strip above the page, the same as on the home page: help lines, text size and language.

import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { BadgeCheck, PhoneCall, Siren } from 'lucide-react'
import { FONT_STEPS, useFontSize } from '../lib/fontSize.ts'
import { useStore } from '../store/Store.tsx'

const group = 'flex overflow-hidden rounded-full ring-1 ring-white/25'
const languages = [
  { id: 'hi', label: 'हिन्दी' },
  { id: 'en', label: 'English' },
] as const

export function TopStrip({ skipTo }: { skipTo: string }) {
  const { t } = useTranslation()
  const { locale, setLocale } = useStore()
  const [step, setStep] = useFontSize()
  return (
    <div className="no-print bg-[#050f22] text-[13px] text-white">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-1.5 sm:px-6">
        <a href={skipTo} className="shrink-0 rounded px-1 font-semibold whitespace-nowrap underline-offset-2 hover:underline">
          {t('strip.skip')}
        </a>
        <Link to="/accessibility" className="hidden shrink-0 rounded px-1 whitespace-nowrap underline-offset-2 hover:underline sm:inline">
          {t('strip.screenReader')}
        </Link>
        <span className="hidden items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 font-semibold whitespace-nowrap text-emerald-300 ring-1 ring-emerald-400/40 lg:inline-flex">
          <BadgeCheck aria-hidden size={14} /> {t('login.gigw')}
        </span>
        <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
          <a href="tel:1098" className="inline-flex min-h-7 items-center gap-1.5 rounded-full bg-[#F59E0B] px-3 font-bold text-[#050f22]">
            <PhoneCall aria-hidden size={14} /> 1098 · {t('cms.childline')}
          </a>
          <a href="tel:112" className="inline-flex min-h-7 items-center gap-1.5 rounded-full bg-white/10 px-3 font-semibold ring-1 ring-white/25">
            <Siren aria-hidden size={14} /> 112 · {t('cms.emergency')}
          </a>
          <div className={group} role="group" aria-label={t('cms.font')}>
            {FONT_STEPS.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-label={t(`strip.font.${item.id}`)}
                aria-pressed={step === item.id}
                className={`min-h-7 min-w-8 cursor-pointer px-2 ${step === item.id ? 'bg-white/25 font-bold' : 'hover:bg-white/10'}`}
                onClick={() => setStep(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className={group} role="group" aria-label={t('common.language')}>
            {languages.map((item) => (
              <button
                key={item.id}
                type="button"
                lang={item.id}
                aria-pressed={locale === item.id}
                className={`min-h-7 cursor-pointer px-2.5 font-semibold ${locale === item.id ? 'bg-white text-[#0B1F3A]' : 'hover:bg-white/10'}`}
                onClick={() => setLocale(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
