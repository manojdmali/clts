// Counts above a grouped list. A click shows only that group; a second click shows everything again.

import { useStore } from '../store/Store.tsx'
import { formatNumber } from '../lib/format.ts'
import type { GroupLook } from './slaLook.ts'

export interface GroupTile<K extends string> {
  key: K
  label: string
  count: number
  look: GroupLook
  on: boolean
}

export function GroupTiles<K extends string>({ label, tiles, className, onPick }: { label: string; tiles: Array<GroupTile<K>>; className: string; onPick: (key: K) => void }) {
  const { locale } = useStore()
  return (
    <div role="group" aria-label={label} className={`grid grid-cols-2 gap-2 ${className}`}>
      {tiles.map((tile) => (
        <button
          key={tile.key}
          type="button"
          aria-pressed={tile.on}
          onClick={() => onPick(tile.key)}
          className={`cursor-pointer rounded-lg border border-l-4 border-slate-200 bg-white px-3 py-2 text-left hover:bg-slate-50 ${tile.look.edge} ${tile.on ? 'ring-2 ring-ink' : ''}`}
        >
          <span className={`block text-2xl font-bold leading-tight tabular-nums ${tile.look.text}`}>{formatNumber(tile.count, locale)}</span>
          <span className="block text-sm font-semibold">{tile.label}</span>
        </button>
      ))}
    </div>
  )
}
