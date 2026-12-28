import { ArrowDown, CheckCircle2, ShieldCheck } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { alignment, enforcement, layers, stack, vision, type Text } from '../../data/architecture.ts'
import { useStore } from '../../store/Store.tsx'
import { FlowMap } from '../cases/FlowMap.tsx'
import { PublicShell } from '../../components/PublicBar.tsx'

export function ArchitecturePage() {
  const { t } = useTranslation()
  const { locale } = useStore()
  const tx = (text: Text) => (locale === 'hi' ? text.hi : text.en)

  return (
    <PublicShell>
      <div className="grid gap-6">
        <header>
          <h1 className="text-3xl font-bold">{t('arch.title')}</h1>
          <p className="mt-2 max-w-3xl">{t('arch.lede')}</p>
        </header>

        <section className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-xl font-bold">{t('arch.vision')}</h2>
          {vision.map((item) => (
            <p key={item.en}>{tx(item)}</p>
          ))}
        </section>

        <FlowMap />

        <section aria-labelledby="arch-diagram" className="grid gap-3">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 id="arch-diagram" className="text-xl font-bold">
              {t('arch.diagram')}
            </h2>
            <p className="flex items-center gap-2 text-sm">
              <span className="inline-block h-3 w-3 rounded-full bg-brand-600" aria-hidden />
              {t('arch.demoKey')}
            </p>
          </div>
          <div className="grid gap-3 lg:grid-cols-[1fr_11rem]">
            <ol className="grid gap-1">
              {layers.map((layer, index) => (
                <li key={layer.id} className="grid gap-1">
                  <div className={`rounded-2xl border-2 p-4 ${layer.tone}`}>
                    <h3 className="font-bold">{tx(layer.title)}</h3>
                    <ul className="mt-3 flex flex-wrap gap-2">
                      {layer.chips.map((chip) => (
                        <li
                          key={chip.label.en}
                          className={`inline-flex min-h-9 items-center gap-2 rounded-lg border bg-white px-3 py-1 text-sm font-semibold ${
                            chip.demo ? 'border-brand-600' : 'border-slate-300'
                          }`}
                        >
                          {chip.demo ? <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-brand-600" aria-label={t('arch.inDemo')} /> : null}
                          {tx(chip.label)}
                        </li>
                      ))}
                    </ul>
                  </div>
                  {index < layers.length - 1 ? (
                    <ArrowDown aria-hidden className="mx-auto text-slate-400" size={18} />
                  ) : null}
                </li>
              ))}
            </ol>
            <aside className="grid content-start gap-2 self-start rounded-2xl border-2 border-dashed border-slate-300 bg-white p-4 lg:sticky lg:top-4">
              <p className="flex items-center gap-2 font-bold">
                <ShieldCheck aria-hidden size={18} />
                {t('arch.crossTitle')}
              </p>
              <ul className="grid gap-2 text-sm">
                {(['audit', 'encryption', 'owasp', 'dpdp', 'sla'] as const).map((key) => (
                  <li key={key}>{t(`arch.cross.${key}`)}</li>
                ))}
              </ul>
            </aside>
          </div>
          <p className="text-sm text-slate-700">{t('arch.caption')}</p>
        </section>

        <section className="grid gap-3">
          <h2 className="text-xl font-bold">{t('arch.layersTitle')}</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {layers.map((layer) => (
              <article key={layer.id} className="rounded-2xl border border-slate-200 bg-white p-4">
                <h3 className="font-bold">{tx(layer.title)}</h3>
                <p className="mt-2">{tx(layer.detail)}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4">
          <h2 className="text-xl font-bold">{t('arch.stackTitle')}</h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[40rem] text-left">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-3 py-2">{t('arch.tier')}</th>
                  <th className="px-3 py-2">{t('arch.tools')}</th>
                  <th className="px-3 py-2">{t('arch.benefit')}</th>
                </tr>
              </thead>
              <tbody>
                {stack.map((row) => (
                  <tr key={row.tier.en} className="border-t border-slate-100 align-top">
                    <td className="px-3 py-2 font-semibold">{tx(row.tier)}</td>
                    <td className="px-3 py-2 font-mono text-sm">{row.tools}</td>
                    <td className="px-3 py-2">{tx(row.benefit)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4">
          <h2 className="text-xl font-bold">{t('arch.rbacTitle')}</h2>
          <p>{t('arch.rbacLede')}</p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[40rem] text-left">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-3 py-2">{t('arch.role')}</th>
                  <th className="px-3 py-2">{t('arch.scope')}</th>
                  <th className="px-3 py-2">{t('arch.can')}</th>
                </tr>
              </thead>
              <tbody>
                {enforcement.map((row) => (
                  <tr key={row.role.en} className="border-t border-slate-100 align-top">
                    <td className="px-3 py-2 font-semibold">{tx(row.role)}</td>
                    <td className="px-3 py-2">{tx(row.scope)}</td>
                    <td className="px-3 py-2">{tx(row.can)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="grid gap-3 rounded-2xl border border-brand-100 bg-brand-50 p-4">
          <h2 className="text-xl font-bold">{t('arch.alignTitle')}</h2>
          <ul className="grid gap-2">
            {alignment.map((item) => (
              <li key={item.en} className="flex gap-2">
                <CheckCircle2 aria-hidden className="mt-0.5 shrink-0 text-brand-700" size={18} />
                <span>{tx(item)}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </PublicShell>
  )
}
