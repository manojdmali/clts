import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowRight, MapPin, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { districts } from '../../data/masters.ts'
import mapJson from '../../data/bihar-map.json'
import { pickText } from '../../lib/format.ts'
import { useStore } from '../../store/Store.tsx'
import type { District } from '../../store/types.ts'

/** Map geometry: the 38 districts projected to a 1000 × 722 box (scripts/build_bihar_map.py). */
const MAP = mapJson as { width: number; height: number; districts: Array<{ id: string; d: string; cx: number; cy: number; area: number }> }
/** Same navy-to-saffron ramp as the public portal map, so both read alike. */
export const RAMP = ['#1d3559', '#33506f', '#6e5c3a', '#a77d31', '#e3a42c']
const HQ = 'patna'

export type MapMetric = 'pending' | 'rescues' | 'live' | 'rehab'
export const MAP_METRICS: MapMetric[] = ['pending', 'rescues', 'live', 'rehab']

export function metricValue(metric: MapMetric, district: District, live: Record<string, number>) {
  if (metric === 'pending') return district.samplePendingCwc
  if (metric === 'rescues') return district.sampleRescues
  if (metric === 'live') return live[district.id] ?? 0
  return district.sampleRehabRate
}

export function formatMetric(metric: MapMetric, value: number, locale: string) {
  return metric === 'rehab' ? `${value}%` : value.toLocaleString(locale === 'hi' ? 'hi-IN' : 'en-IN')
}

function useWidth() {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(800)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  return [ref, width] as const
}

export function BiharMap({
  metric,
  onMetric,
  selected,
  onSelect,
  liveCounts,
}: {
  metric: MapMetric
  onMetric: (metric: MapMetric) => void
  selected: string
  onSelect: (id: string) => void
  liveCounts: Record<string, number>
}) {
  const { t } = useTranslation()
  const { locale } = useStore()
  const [hover, setHover] = useState<{ id: string; x: number; y: number } | null>(null)
  const [hostRef, width] = useWidth()
  const byId = useMemo(() => Object.fromEntries(districts.map((item) => [item.id, item])), [])

  const values = useMemo(() => Object.fromEntries(districts.map((item) => [item.id, metricValue(metric, item, liveCounts)])), [metric, liveCounts])
  const [min, max] = useMemo(() => {
    const list = Object.values(values)
    return [Math.min(...list), Math.max(...list)]
  }, [values])
  const step = (value: number) => (max === min ? (value > 0 ? 4 : 0) : Math.min(4, Math.floor(((value - min) / (max - min)) * 5)))

  // k converts on-screen pixels into map units, so labels and badges keep a readable size at any width.
  const k = MAP.width / Math.max(width, 1)
  const showBadges = width >= 300
  const nameFont = 11 * k
  const badgeFont = (width < 560 ? 9.5 : 10.5) * k
  const hovered = hover ? byId[hover.id] : null
  const name = (district: District) => pickText(locale, district.name, district.nameHi)

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div role="radiogroup" aria-label={t('dash.mapShow')} className="flex flex-wrap gap-1.5">
          {MAP_METRICS.map((item) => (
            <button
              key={item}
              type="button"
              role="radio"
              aria-checked={metric === item}
              onClick={() => onMetric(item)}
              className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
                metric === item ? 'bg-amber-400 text-[#0b1a33] shadow-[0_0_16px_rgba(245,158,11,.45)]' : 'bg-white/10 text-slate-200 ring-1 ring-white/15 hover:bg-white/15'
              }`}
            >
              {t(`dash.metric_${item}`)}
            </button>
          ))}
        </div>
        {selected ? (
          <button type="button" onClick={() => onSelect('')} className="inline-flex items-center gap-1 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-slate-200 ring-1 ring-white/15 hover:bg-white/15">
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            {t('dash.mapShowAll')}
          </button>
        ) : null}
      </div>

      <div ref={hostRef} className="relative mt-3 min-h-0 flex-1" onMouseLeave={() => setHover(null)}>
        <svg
          viewBox={`-12 -12 ${MAP.width + 24} ${MAP.height + 24}`}
          className="block h-auto w-full select-none"
          role="img"
          aria-label={t('dash.mapLabel')}
        >
          <defs>
            <filter id="bm-glow" x="-10%" y="-10%" width="120%" height="120%">
              <feGaussianBlur stdDeviation="9" />
            </filter>
            <filter id="bm-lift" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="0" stdDeviation="6" floodColor="#fbbf24" floodOpacity="0.9" />
            </filter>
          </defs>
          {/* glowing state outline: thick saffron strokes under the fills */}
          <g filter="url(#bm-glow)" opacity="0.85" aria-hidden="true">
            {MAP.districts.map((shape) => (
              <path key={shape.id} d={shape.d} fill="#f59e0b" stroke="#f59e0b" strokeWidth={14} strokeLinejoin="round" />
            ))}
          </g>
          <g aria-hidden="true">
            {MAP.districts.map((shape) => (
              <path key={shape.id} d={shape.d} fill="none" stroke="#fcd34d" strokeWidth={5} strokeLinejoin="round" />
            ))}
          </g>
          <g>
            {MAP.districts.map((shape) => {
              const district = byId[shape.id]
              if (!district) return null
              const isSel = selected === shape.id
              const dim = selected !== '' && !isSel
              return (
                <path
                  key={shape.id}
                  d={shape.d}
                  fill={RAMP[step(values[shape.id])]}
                  stroke={isSel ? '#fde68a' : 'rgba(253,230,138,.55)'}
                  strokeWidth={isSel ? 3.2 : 1.1}
                  strokeDasharray={isSel ? undefined : '4 3'}
                  opacity={dim ? 0.55 : 1}
                  filter={isSel ? 'url(#bm-lift)' : undefined}
                  className="cursor-pointer outline-none transition-[opacity,fill] duration-300 hover:brightness-125 focus-visible:brightness-150"
                  tabIndex={0}
                  role="button"
                  aria-pressed={isSel}
                  aria-label={`${name(district)}: ${t(`dash.metric_${metric}`)} ${formatMetric(metric, values[shape.id], locale)}`}
                  onMouseMove={(event) => {
                    const box = hostRef.current?.getBoundingClientRect()
                    if (box) setHover({ id: shape.id, x: event.clientX - box.left, y: event.clientY - box.top })
                  }}
                  onFocus={() => setHover({ id: shape.id, x: shape.cx / k, y: shape.cy / k })}
                  onBlur={() => setHover(null)}
                  onClick={() => onSelect(isSel ? '' : shape.id)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault()
                      onSelect(isSel ? '' : shape.id)
                    }
                  }}
                />
              )
            })}
          </g>
          {/* labels and count badges, sized in screen pixels */}
          <g pointerEvents="none" aria-hidden="true">
            {MAP.districts.map((shape) => {
              const district = byId[shape.id]
              if (!district) return null
              const screenArea = shape.area / (k * k)
              const isSel = selected === shape.id
              const showName = isSel || screenArea > 2400
              const showBadge = showBadges && (isSel || screenArea > 650)
              const text = formatMetric(metric, values[shape.id], locale)
              const bw = (text.length * 6.4 + 12) * k * (badgeFont / (10.5 * k))
              const bh = badgeFont * 1.7
              const live = (liveCounts[shape.id] ?? 0) > 0
              return (
                <g key={shape.id}>
                  {showBadge ? (
                    <>
                      <rect
                        x={shape.cx - bw / 2}
                        y={shape.cy - bh / 2}
                        width={bw}
                        height={bh}
                        rx={bh / 2}
                        fill={isSel ? '#fbbf24' : 'rgba(7,18,38,.82)'}
                        stroke={live ? '#fbbf24' : 'rgba(253,230,138,.45)'}
                        strokeWidth={1.2 * k}
                      />
                      <text x={shape.cx} y={shape.cy + badgeFont * 0.36} textAnchor="middle" fontSize={badgeFont} fontWeight={800} fill={isSel ? '#0b1a33' : '#fff7e0'}>
                        {text}
                      </text>
                    </>
                  ) : null}
                  {showName ? (
                    <text
                      x={shape.cx}
                      y={shape.cy + (showBadge ? bh / 2 + nameFont * 1.05 : nameFont * 0.35)}
                      textAnchor="middle"
                      fontSize={nameFont}
                      fontWeight={600}
                      fill={isSel ? '#fde68a' : '#dbe5f2'}
                      paintOrder="stroke"
                      stroke="rgba(7,18,38,.7)"
                      strokeWidth={2.4 * k}
                    >
                      {name(district)}
                    </text>
                  ) : null}
                </g>
              )
            })}
            {(() => {
              const hq = MAP.districts.find((item) => item.id === HQ)
              if (!hq) return null
              const r = 4.5 * k
              return (
                <g transform={`translate(${hq.cx + 26 * k} ${hq.cy - 16 * k})`}>
                  <circle r={r * 2.6} fill="#f59e0b" opacity="0.25">
                    <animate attributeName="r" values={`${r * 1.4};${r * 3.4};${r * 1.4}`} dur="2.6s" repeatCount="indefinite" />
                    <animate attributeName="opacity" values="0.45;0;0.45" dur="2.6s" repeatCount="indefinite" />
                  </circle>
                  <circle r={r} fill="#fbbf24" stroke="#fff" strokeWidth={1.4 * k} />
                </g>
              )
            })()}
          </g>
        </svg>

        {hovered && hover ? (
          <div
            className="pointer-events-none absolute z-10 w-52 rounded-xl bg-white p-3 text-xs text-slate-700 shadow-2xl ring-1 ring-slate-200"
            style={{ left: Math.min(Math.max(hover.x + 14, 4), Math.max(4, width - 212)), top: Math.max(4, hover.y - 96) }}
          >
            <p className="text-sm font-bold text-ink">{name(hovered)}</p>
            <p className="text-[11px] text-slate-500">{t('dash.division')}: {pickText(locale, hovered.division, hovered.divisionHi)}</p>
            <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1">
              {MAP_METRICS.map((item) => (
                <div key={item} className={item === metric ? 'font-bold text-amber-700' : ''}>
                  <dt className="truncate text-[10px] uppercase tracking-wide text-slate-500">{t(`dash.metric_${item}`)}</dt>
                  <dd className="tabular-nums">{formatMetric(item, metricValue(item, hovered, liveCounts), locale)}</dd>
                </div>
              ))}
            </dl>
          </div>
        ) : null}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-5 gap-y-2 text-[11px] text-slate-300">
        <span className="inline-flex items-center gap-2">
          <span className="font-semibold text-slate-200">{t(`dash.metric_${metric}`)}</span>
          {formatMetric(metric, min, locale)}
          <span className="flex gap-0.5" aria-hidden="true">
            {RAMP.map((color) => (
              <span key={color} className="h-2.5 w-6 rounded-sm ring-1 ring-amber-200/40" style={{ background: color }} />
            ))}
          </span>
          {formatMetric(metric, max, locale)}
        </span>
        <span className="inline-flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full border-2 border-amber-400" />{t('dash.mapLiveRing')}</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-amber-400 shadow-[0_0_8px_#f59e0b]" />{t('dash.mapHq')}</span>
        </span>
      </div>
    </div>
  )
}

/** The district card beside the map: the selected district, or the state with its top districts. */
export function DistrictFocusCard({
  selected,
  metric,
  liveCounts,
  onSelect,
}: {
  selected: string
  metric: MapMetric
  liveCounts: Record<string, number>
  onSelect: (id: string) => void
}) {
  const { t } = useTranslation()
  const { locale } = useStore()
  const district = districts.find((item) => item.id === selected)
  const top = [...districts]
    .sort((a, b) => metricValue(metric, b, liveCounts) - metricValue(metric, a, liveCounts))
    .slice(0, 5)
  const topMax = Math.max(1, ...top.map((item) => metricValue(metric, item, liveCounts)))
  const stat = (label: string, value: string, tone: string) => (
    <div className="rounded-xl bg-slate-50 px-3 py-2 ring-1 ring-slate-200/70">
      <dt className="truncate text-[11px] font-semibold text-slate-500" title={label}>{label}</dt>
      <dd className={`text-lg font-bold tabular-nums leading-tight ${tone}`}>{value}</dd>
    </div>
  )
  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm" aria-live="polite">
      {district ? (
        <>
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-widest text-amber-700">
                {t('dash.division')} · {pickText(locale, district.division, district.divisionHi)}
              </p>
              <h2 className="mt-0.5 flex items-center gap-1.5 text-lg font-bold text-ink">
                <MapPin className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
                {pickText(locale, district.name, district.nameHi)}
              </h2>
            </div>
            <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${(liveCounts[district.id] ?? 0) > 0 ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-600'}`}>
              {(liveCounts[district.id] ?? 0) > 0 ? t('dash.mapHasLive') : t('dash.mapNoLive')}
            </span>
          </div>
          <dl className="mt-3 grid grid-cols-2 gap-2">
            {stat(t('dash.metric_rescues'), formatMetric('rescues', district.sampleRescues, locale), 'text-sky-900')}
            {stat(t('dash.metric_pending'), formatMetric('pending', district.samplePendingCwc, locale), 'text-amber-800')}
            {stat(t('dash.metric_rehab'), `${district.sampleRehabRate}%`, 'text-brand-800')}
            {stat(t('dash.metric_live'), formatMetric('live', liveCounts[district.id] ?? 0, locale), 'text-violet-900')}
          </dl>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
            <div className="h-full rounded-full bg-gradient-to-r from-brand-600 to-emerald-400" style={{ width: `${district.sampleRehabRate}%` }} />
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link to={`/app/district/${district.id}`} className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-brand-700 px-4 text-sm font-bold text-white hover:bg-brand-800">
              {t('dash.openDistrict')} <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <button type="button" onClick={() => onSelect('')} className="min-h-9 rounded-full px-3 text-sm font-semibold text-slate-600 ring-1 ring-slate-300 hover:bg-slate-50">
              {t('dash.mapShowAll')}
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="text-[11px] font-bold uppercase tracking-widest text-amber-700">{t('dash.mapTopTitle')}</p>
          <h2 className="mt-0.5 text-lg font-bold text-ink">{t(`dash.metric_${metric}`)}</h2>
          <ol className="mt-3 grid gap-2">
            {top.map((item, index) => {
              const value = metricValue(metric, item, liveCounts)
              return (
                <li key={item.id}>
                  <button type="button" onClick={() => onSelect(item.id)} className="group grid w-full gap-1 text-left">
                    <span className="flex items-center justify-between gap-2 text-sm">
                      <span className="flex min-w-0 items-center gap-2">
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[10px] font-bold text-slate-600">{index + 1}</span>
                        <span className="truncate font-semibold text-ink group-hover:text-brand-800">{pickText(locale, item.name, item.nameHi)}</span>
                      </span>
                      <span className="font-bold tabular-nums">{formatMetric(metric, value, locale)}</span>
                    </span>
                    <span className="h-1.5 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
                      <span className="block h-full rounded-full bg-gradient-to-r from-amber-500 to-amber-300" style={{ width: `${(value / topMax) * 100}%` }} />
                    </span>
                  </button>
                </li>
              )
            })}
          </ol>
          <p className="mt-3 text-[11px] text-slate-500">{t('dash.mapPickHint')}</p>
        </>
      )}
    </section>
  )
}
