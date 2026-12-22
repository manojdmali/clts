// The Bihar map on the tracking dashboard: one shade and one count for each district, from the children's records.

import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { districts } from '../../data/masters.ts'
import mapJson from '../../data/bihar-map.json'
import { formatNumber, pickText } from '../../lib/format.ts'
import { useStore } from '../../store/Store.tsx'

const MAP = mapJson as { width: number; height: number; districts: Array<{ id: string; d: string; cx: number; cy: number; area: number }> }
const VIEW_W = MAP.width + 24
const VIEW_H = MAP.height + 24

const NONE = '#e8edf3'
/** One hue, light to dark: the darker the district, the more children. */
const SHADES = ['#bfe3d3', '#7fc4a6', '#2f9470', '#0a5a41']

export function TrackingMap({
  values,
  metricLabel,
  selected,
  onSelect,
  details,
}: {
  values: Record<string, number>
  metricLabel: string
  selected: string
  onSelect: (id: string) => void
  details: (id: string) => { key: string; label: string; value: number }[]
}) {
  const { t } = useTranslation()
  const { locale } = useStore()
  const hostRef = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState({ width: 560, height: 400 })
  const [hover, setHover] = useState<{ id: string; x: number; y: number } | null>(null)
  const byId = useMemo(() => Object.fromEntries(districts.map((item) => [item.id, item])), [])

  useEffect(() => {
    const el = hostRef.current
    if (!el) return
    const observer = new ResizeObserver(([entry]) => setBox({ width: entry.contentRect.width, height: entry.contentRect.height }))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const max = Math.max(0, ...Object.values(values))
  const levels = Math.min(SHADES.length, max)
  // With few children there are fewer steps, always ending at the darkest shade.
  const shade = (level: number) => SHADES[SHADES.length - levels + level - 1]
  const levelOf = (value: number) => Math.ceil((value / max) * levels)
  const legend = Array.from({ length: levels }, (_, index) => {
    const low = Math.floor((index * max) / levels) + 1
    const high = Math.floor(((index + 1) * max) / levels)
    return { color: shade(index + 1), label: low === high ? formatNumber(low, locale) : `${formatNumber(low, locale)}–${formatNumber(high, locale)}` }
  })

  // k turns screen pixels into map units, so the text keeps its size at any width.
  const scale = Math.min(box.width / VIEW_W, box.height / VIEW_H) || 1
  const k = 1 / scale
  const offX = (box.width - VIEW_W * scale) / 2
  const offY = (box.height - VIEW_H * scale) / 2
  const shapes = MAP.districts.filter((shape) => byId[shape.id])
  const name = (id: string) => pickText(locale, byId[id].name, byId[id].nameHi)
  const badgeHeight = 17.4
  const badgeWidth = (id: string) => Math.max(badgeHeight, formatNumber(values[id] ?? 0, locale).length * 7.4 + 9)

  // Names go in where there is room, the districts with most children first, so none covers another name or a count.
  const named = new Map<string, number>()
  const taken = shapes
    .filter((shape) => values[shape.id])
    .map((shape) => ({ id: shape.id, x: shape.cx * scale, y: shape.cy * scale, w: badgeWidth(shape.id), h: badgeHeight }))
  for (const shape of [...shapes].sort((a, b) => Number(b.id === selected) - Number(a.id === selected) || (values[b.id] ?? 0) - (values[a.id] ?? 0) || b.area - a.area)) {
    // Below the count, or above it when the space below is taken.
    for (const shift of values[shape.id] ? [badgeHeight / 2 + 6, -badgeHeight / 2 - 6] : [0]) {
      const spot = { id: shape.id, x: shape.cx * scale, y: shape.cy * scale + shift, w: name(shape.id).length * 5.4, h: 11 }
      const clash = taken.some((item) => item.id !== shape.id && Math.abs(item.x - spot.x) < (item.w + spot.w) / 2 && Math.abs(item.y - spot.y) < (item.h + spot.h) / 2)
      if (clash) continue
      named.set(shape.id, shift)
      taken.push(spot)
      break
    }
  }
  const toggle = (id: string) => onSelect(selected === id ? '' : id)

  return (
    <div className="mt-2 flex min-h-0 flex-1 flex-col">
      <div ref={hostRef} className="relative aspect-[1024/746] min-h-0 w-full flex-1 xl:aspect-auto" onMouseLeave={() => setHover(null)}>
        <svg viewBox={`-12 -12 ${VIEW_W} ${VIEW_H}`} className="absolute inset-0 h-full w-full select-none" role="group" aria-label={`${t('board.mapTitle')}: ${metricLabel}`}>
          {/* a soft edge around the state */}
          <g aria-hidden="true" opacity="0.7">
            {shapes.map((shape) => (
              <path key={shape.id} d={shape.d} fill="none" stroke="#cbd5e1" strokeWidth={9} strokeLinejoin="round" />
            ))}
          </g>
          {shapes.map((shape) => {
            const value = values[shape.id] ?? 0
            const on = selected === shape.id
            return (
              <path
                key={shape.id}
                d={shape.d}
                fill={value ? shade(levelOf(value)) : NONE}
                stroke="#ffffff"
                strokeWidth={1.5 * k}
                opacity={selected && !on ? 0.5 : 1}
                className="cursor-pointer outline-none hover:brightness-90 focus-visible:brightness-75"
                tabIndex={0}
                role="button"
                aria-pressed={on}
                aria-label={`${name(shape.id)}: ${metricLabel} ${formatNumber(value, locale)}`}
                onMouseMove={(event) => {
                  const host = hostRef.current?.getBoundingClientRect()
                  if (host) setHover({ id: shape.id, x: event.clientX - host.left, y: event.clientY - host.top })
                }}
                onFocus={() => setHover({ id: shape.id, x: offX + (shape.cx + 12) * scale, y: offY + (shape.cy + 12) * scale })}
                onBlur={() => setHover(null)}
                onClick={() => toggle(shape.id)}
                onKeyDown={(event) => {
                  if (event.key !== 'Enter' && event.key !== ' ') return
                  event.preventDefault()
                  toggle(shape.id)
                }}
              />
            )
          })}
          {shapes
            .filter((shape) => shape.id === selected)
            .map((shape) => (
              <path key={shape.id} d={shape.d} fill="none" stroke="#10243f" strokeWidth={2.5 * k} strokeLinejoin="round" pointerEvents="none" />
            ))}
          <g pointerEvents="none" aria-hidden="true">
            {shapes.map((shape) => {
              const value = values[shape.id] ?? 0
              const text = formatNumber(value, locale)
              const size = 12 * k
              const height = badgeHeight * k
              const width = badgeWidth(shape.id) * k
              const shift = named.get(shape.id)
              return (
                <g key={shape.id}>
                  {value ? (
                    <>
                      <rect x={shape.cx - width / 2} y={shape.cy - height / 2} width={width} height={height} rx={height / 2} fill="#ffffff" stroke="#10243f" strokeWidth={k} />
                      <text x={shape.cx} y={shape.cy + size * 0.36} textAnchor="middle" fontSize={size} fontWeight={700} fill="#10243f">
                        {text}
                      </text>
                    </>
                  ) : null}
                  {shift !== undefined ? (
                    <text
                      x={shape.cx}
                      y={shape.cy + (shift + 3.6) * k}
                      textAnchor="middle"
                      fontSize={10 * k}
                      fontWeight={600}
                      fill="#10243f"
                      stroke="#ffffff"
                      strokeWidth={3 * k}
                      paintOrder="stroke"
                    >
                      {name(shape.id)}
                    </text>
                  ) : null}
                </g>
              )
            })}
          </g>
        </svg>
        {hover ? (
          <div
            className="pointer-events-none absolute z-20 w-48 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-700 shadow-xl"
            style={{ left: Math.max(0, Math.min(hover.x + 14, box.width - 194)), top: Math.max(0, Math.min(hover.y + 14, box.height - 116)) }}
          >
            <p className="mb-1 text-sm font-bold text-ink">{name(hover.id)}</p>
            {details(hover.id).map((item) => (
              <p key={item.key} className="flex justify-between gap-2">
                {item.label}
                <b className="tabular-nums text-ink">{formatNumber(item.value, locale)}</b>
              </p>
            ))}
          </div>
        ) : null}
      </div>
      <div className="mt-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-slate-600">
        <ul className="flex flex-wrap items-center gap-x-3 gap-y-1" aria-label={metricLabel}>
          {[{ color: NONE, label: formatNumber(0, locale) }, ...legend].map((item) => (
            <li key={item.color} className="flex items-center gap-1.5 tabular-nums">
              <span className="h-2.5 w-4 border border-slate-300" style={{ background: item.color }} aria-hidden="true" />
              {item.label}
            </li>
          ))}
        </ul>
        <span>{t('board.mapHint')}</span>
      </div>
    </div>
  )
}
