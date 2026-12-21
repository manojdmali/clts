import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRight, MapPin, Maximize2, Minimize2, X } from 'lucide-react'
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

const VIEW_W = MAP.width + 24
const VIEW_H = MAP.height + 24

/** Size of the drawn map: the svg may be capped by height, so the scale comes from both sides. */
function useDrawnSize() {
  const ref = useRef<SVGSVGElement>(null)
  const [size, setSize] = useState({ width: 800, height: 578 })
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const observer = new ResizeObserver(([entry]) => setSize({ width: entry.contentRect.width, height: entry.contentRect.height }))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  return [ref, size] as const
}

export function BiharMap({
  metric,
  onMetric,
  selected,
  onSelect,
  liveCounts,
  size = 'compact',
  onFullscreen,
}: {
  metric: MapMetric
  onMetric: (metric: MapMetric) => void
  selected: string
  onSelect: (id: string) => void
  liveCounts: Record<string, number>
  size?: 'compact' | 'full'
  onFullscreen?: () => void
}) {
  const { t } = useTranslation()
  const { locale } = useStore()
  const uid = useId().replace(/:/g, '')
  const [hover, setHover] = useState<{ id: string; x: number; y: number } | null>(null)
  const hostRef = useRef<HTMLDivElement>(null)
  const [svgRef, drawn] = useDrawnSize()
  const scale = Math.min(drawn.width / VIEW_W, drawn.height / VIEW_H) || 1
  const width = VIEW_W * scale
  const byId = useMemo(() => Object.fromEntries(districts.map((item) => [item.id, item])), [])

  const values = useMemo(() => Object.fromEntries(districts.map((item) => [item.id, metricValue(metric, item, liveCounts)])), [metric, liveCounts])
  const [min, max] = useMemo(() => {
    const list = Object.values(values)
    return [Math.min(...list), Math.max(...list)]
  }, [values])
  const step = (value: number) => (max === min ? (value > 0 ? 4 : 0) : Math.min(4, Math.floor(((value - min) / (max - min)) * 5)))

  // k converts on-screen pixels into map units, so labels and badges keep a readable size at any width.
  const k = 1 / scale
  const showBadges = width >= 300
  const nameFont = 11 * k
  const badgeFont = (width < 560 ? 9.5 : 10.5) * k
  const hovered = hover ? byId[hover.id] : null
  const name = (district: District) => pickText(locale, district.name, district.nameHi)

  return (
    <div className="flex flex-col">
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
        <div className="flex flex-wrap gap-1.5">
          {selected ? (
            <button type="button" onClick={() => onSelect('')} className="inline-flex items-center gap-1 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-slate-200 ring-1 ring-white/15 hover:bg-white/15">
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              {t('dash.mapShowAll')}
            </button>
          ) : null}
          {onFullscreen ? (
            <button type="button" onClick={onFullscreen} className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-bold text-amber-200 ring-1 ring-amber-300/40 hover:bg-white/15">
              {size === 'full' ? <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" /> : <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />}
              {size === 'full' ? t('dash.mapExitFull') : t('dash.mapFull')}
            </button>
          ) : null}
        </div>
      </div>

      <div ref={hostRef} className="relative mt-3" onMouseLeave={() => setHover(null)}>
        <svg
          ref={svgRef}
          viewBox={`-12 -12 ${VIEW_W} ${VIEW_H}`}
          className={`mx-auto block aspect-[1024/746] w-full select-none ${size === 'full' ? 'max-h-[calc(100vh-11rem)]' : 'max-h-[clamp(15rem,calc(100vh-27rem),24rem)]'}`}
          role="img"
          aria-label={t('dash.mapLabel')}
        >
          <defs>
            <filter id={`${uid}-glow`} x="-10%" y="-10%" width="120%" height="120%">
              <feGaussianBlur stdDeviation="9" />
            </filter>
            <filter id={`${uid}-lift`} x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="0" stdDeviation="6" floodColor="#fbbf24" floodOpacity="0.9" />
            </filter>
          </defs>
          {/* glowing state outline: thick saffron strokes under the fills */}
          <g filter={`url(#${uid}-glow)`} opacity="0.85" aria-hidden="true">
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
                  filter={isSel ? `url(#${uid}-lift)` : undefined}
                  className="cursor-pointer outline-none transition-[opacity,fill] duration-300 hover:brightness-125 focus-visible:brightness-150"
                  tabIndex={0}
                  role="button"
                  aria-pressed={isSel}
                  aria-label={`${name(district)}: ${t(`dash.metric_${metric}`)} ${formatMetric(metric, values[shape.id], locale)}`}
                  onMouseMove={(event) => {
                    const box = hostRef.current?.getBoundingClientRect()
                    if (box) setHover({ id: shape.id, x: event.clientX - box.left, y: event.clientY - box.top })
                  }}
                  onFocus={() => {
                    const host = hostRef.current?.getBoundingClientRect()
                    const box = svgRef.current?.getBoundingClientRect()
                    if (!host || !box) return
                    const off = (box.width - VIEW_W * scale) / 2
                    setHover({ id: shape.id, x: box.left - host.left + off + (shape.cx + 12) * scale, y: box.top - host.top + (shape.cy + 12) * scale })
                  }}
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
            style={{ left: Math.min(Math.max(hover.x + 14, 4), Math.max(4, (hostRef.current?.clientWidth ?? width) - 212)), top: Math.max(4, hover.y - 96) }}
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

/** Full-screen map: the whole state with every count, and the district card beside it. */
export function MapFullscreen({
  open,
  onClose,
  metric,
  onMetric,
  selected,
  onSelect,
  liveCounts,
}: {
  open: boolean
  onClose: () => void
  metric: MapMetric
  onMetric: (metric: MapMetric) => void
  selected: string
  onSelect: (id: string) => void
  liveCounts: Record<string, number>
}) {
  const { t } = useTranslation()
  useEffect(() => {
    if (!open) return
    const key = (event: KeyboardEvent) => event.key === 'Escape' && onClose()
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', key)
    return () => {
      document.body.style.overflow = overflow
      window.removeEventListener('keydown', key)
    }
  }, [open, onClose])
  if (!open) return null
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={t('dash.mapLabel')} className="fixed inset-0 z-[80] overflow-auto bg-[#071226]/95 p-3 backdrop-blur sm:p-5">
      <div className="mx-auto grid max-w-[110rem] gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section className="relative isolate overflow-hidden rounded-3xl bg-[#0b1a33] p-4 text-white ring-1 ring-white/10 sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[.18em] text-amber-300">{t('dash.mapKicker')}</p>
              <h2 className="text-lg font-bold">{t('dash.mapLabel')}</h2>
            </div>
            <button type="button" onClick={onClose} aria-label={t('dash.mapExitFull')} className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 ring-1 ring-white/20 hover:bg-white/20">
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          <BiharMap size="full" metric={metric} onMetric={onMetric} selected={selected} onSelect={onSelect} liveCounts={liveCounts} onFullscreen={onClose} />
        </section>
        <div className="grid content-start gap-4">
          <DistrictFocusCard selected={selected} metric={metric} liveCounts={liveCounts} onSelect={onSelect} />
        </div>
      </div>
    </div>,
    document.body,
  )
}
