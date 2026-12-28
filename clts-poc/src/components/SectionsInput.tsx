// Several law sections in one field: type one and press Enter, or tap a common one. Each becomes a chip that can be removed.

import { useId, useState } from 'react'
import { Plus, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useStore } from '../store/Store.tsx'
import { joinSections, splitSections, type CommonSection } from '../data/lawSections.ts'

export function SectionsInput({
  label,
  placeholder,
  common,
  value,
  onChange,
}: {
  label: string
  placeholder: string
  common: CommonSection[]
  /** Sections with a comma between them, as they are stored. */
  value: string
  onChange: (value: string) => void
}) {
  const { t } = useTranslation()
  const { locale } = useStore()
  const id = useId()
  const [text, setText] = useState('')
  const chosen = splitSections(value)
  const has = (section: string) => chosen.some((item) => item.toLowerCase() === section.toLowerCase())
  const add = (typed: string) => {
    if (typed.trim()) onChange(joinSections([...chosen, ...splitSections(typed)]))
    setText('')
  }
  return (
    <div className="grid content-start gap-1.5">
      <label htmlFor={id} className="text-xs font-semibold tracking-wide text-slate-700">{label}</label>
      <div className="flex flex-wrap items-center gap-1 rounded-sm border border-ink/30 bg-white px-1 py-0.5 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand-700">
        {chosen.length > 0 ? (
          <ul className="contents" aria-label={label}>
            {chosen.map((section) => (
              <li key={section} className="inline-flex max-w-full items-center rounded-md bg-brand-700 pl-2.5 text-sm font-semibold text-white">
                <span className="min-w-0 break-words py-0.5">{section}</span>
                <button
                  type="button"
                  aria-label={t('form.removeSection', { name: section })}
                  onClick={() => onChange(joinSections(chosen.filter((item) => item !== section)))}
                  className="inline-flex min-h-8 min-w-8 shrink-0 cursor-pointer items-center justify-center hover:bg-brand-800"
                >
                  <X aria-hidden size={14} />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        <input
          id={id}
          value={text}
          placeholder={placeholder}
          enterKeyHint="done"
          autoComplete="off"
          className="sections-text min-h-8 min-w-32 flex-1 bg-transparent px-1.5 text-sm text-ink"
          onChange={(event) => (/[,;\n]/.test(event.target.value) ? add(event.target.value) : setText(event.target.value))}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' || event.nativeEvent.isComposing) return
            event.preventDefault()
            add(text)
          }}
          // Text left in the box is kept as a chip, so nothing typed is lost on the next step.
          onBlur={() => add(text)}
        />
        <button type="button" disabled={!text.trim()} onClick={() => add(text)} className="inline-flex min-h-8 shrink-0 cursor-pointer items-center gap-1 px-2 text-sm font-semibold text-brand-800 disabled:cursor-default disabled:text-slate-500">
          <Plus aria-hidden size={15} /> {t('form.addSection')}
        </button>
      </div>
      <ul className="flex flex-wrap gap-1.5" aria-label={t('form.commonSections')}>
        {common.filter((item) => !has(item.section)).map((item) => (
          <li key={item.section}>
            <button type="button" onClick={() => add(item.section)} className="inline-flex min-h-9 cursor-pointer items-center gap-0.5 rounded-full border border-dashed border-slate-400 bg-white px-1.5 text-left text-xs sm:min-h-7 hover:border-brand-600 hover:bg-brand-50">
              <Plus aria-hidden size={13} className="shrink-0" />
              <span><b>{item.section}</b> {locale === 'hi' ? item.aboutHi : item.about}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
