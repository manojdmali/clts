// One listing component for the inner pages: search, filters, sortable columns, rows per page and
// numbered pagination. Wide tables scroll sideways on a phone with the first column kept in view.

import { Fragment, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronDown, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Inbox, Search, X } from 'lucide-react'

export interface Column<T> {
  key: string
  header: ReactNode
  cell: (row: T) => ReactNode
  /** Value used to sort; leave out to make the column unsortable. */
  sort?: (row: T) => string | number
  /** Text the search box looks in; defaults to the sort value. */
  search?: (row: T) => string
  className?: string
  /** Hide on narrow screens to keep the table readable. */
  hideBelow?: 'sm' | 'md' | 'lg'
}

export interface Filter<T> {
  key: string
  label: string
  options: Array<{ value: string; label: string }>
  test: (row: T, value: string) => boolean
}

export interface RowGroup {
  key: string
  label: string
  icon?: ReactNode
  /** Border and background of the heading. */
  className: string
}

/** Rows shown at first in each group when there are several. */
const GROUP_ROWS = 5
const GROUP_STEP = 10

const HIDE = { sm: 'hidden sm:table-cell', md: 'hidden md:table-cell', lg: 'hidden lg:table-cell' } as const

function pageList(page: number, pages: number): Array<number | '…'> {
  if (pages <= 7) return Array.from({ length: pages }, (_, index) => index + 1)
  const set = new Set([1, pages, page - 1, page, page + 1].filter((value) => value >= 1 && value <= pages))
  const sorted = [...set].sort((a, b) => a - b)
  const out: Array<number | '…'> = []
  sorted.forEach((value, index) => {
    if (index > 0 && value - sorted[index - 1] > 1) out.push('…')
    out.push(value)
  })
  return out
}

export function DataTable<T>({
  rows,
  columns,
  rowKey,
  filters = [],
  searchable = true,
  searchPlaceholder,
  pageSizes = [10, 25, 50],
  pageSize: initialSize,
  initialSort,
  empty,
  toolbar,
  initialQuery = '',
  initialFilters = {},
  rowClassName,
  minWidth = '44rem',
  title,
  groups,
  groupOf,
}: {
  rows: T[]
  columns: Array<Column<T>>
  rowKey: (row: T) => string
  filters?: Array<Filter<T>>
  searchable?: boolean
  searchPlaceholder?: string
  pageSizes?: number[]
  pageSize?: number
  initialSort?: { key: string; dir: 'asc' | 'desc' }
  empty?: ReactNode
  /** Extra controls; a function receives the rows left after search and filters. */
  toolbar?: ReactNode | ((shown: T[]) => ReactNode)
  initialQuery?: string
  initialFilters?: Record<string, string>
  rowClassName?: (row: T) => string
  minWidth?: string
  title?: ReactNode
  /** Headings that divide the list, in order. Sorting then works inside each group. */
  groups?: RowGroup[]
  groupOf?: (row: T) => string
}) {
  const { t } = useTranslation()
  const [query, setQuery] = useState(initialQuery)
  const [values, setValues] = useState<Record<string, string>>(initialFilters)
  const [sort, setSort] = useState(initialSort ?? null)
  const [size, setSize] = useState(initialSize ?? pageSizes[0] ?? 10)
  const [page, setPage] = useState(1)
  const [folded, setFolded] = useState<string[]>([])
  /** Rows opened beyond the first ones, for each group. */
  const [more, setMore] = useState<Record<string, number>>({})

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return rows.filter((row) => {
      for (const filter of filters) {
        const value = values[filter.key]
        if (value && !filter.test(row, value)) return false
      }
      if (!q) return true
      return columns.some((column) => {
        const text = column.search ? column.search(row) : column.sort ? String(column.sort(row)) : ''
        return text.toLowerCase().includes(q)
      })
    })
  }, [rows, filters, values, query, columns])

  const sorted = useMemo(() => {
    const column = sort ? columns.find((item) => item.key === sort.key) : undefined
    const rank = groups && groupOf ? new Map(groups.map((group, index) => [group.key, index])) : null
    const byGroup = (a: T, b: T) => (rank && groupOf ? (rank.get(groupOf(a)) ?? 0) - (rank.get(groupOf(b)) ?? 0) : 0)
    if (!sort || !column?.sort) return rank ? [...filtered].sort(byGroup) : filtered
    const get = column.sort
    const dir = sort.dir === 'asc' ? 1 : -1
    return [...filtered].sort((a, b) => {
      const first = byGroup(a, b)
      if (first !== 0) return first
      const x = get(a)
      const y = get(b)
      if (typeof x === 'number' && typeof y === 'number') return (x - y) * dir
      return String(x).localeCompare(String(y), undefined, { numeric: true }) * dir
    })
  }, [filtered, sort, columns, groups, groupOf])

  // A grouped list has no pages: every group stays in view with its first rows, and opens further on request.
  const pages = Math.max(1, Math.ceil(sorted.length / size))
  const current = Math.min(page, pages)
  const start = (current - 1) * size
  const sections: Array<{ group: RowGroup | null; total: number; rows: T[] }> = []
  if (groups && groupOf) {
    const filled = groups.map((group) => ({ group, all: sorted.filter((row) => groupOf(row) === group.key) })).filter((item) => item.all.length > 0)
    const first = filled.length > 1 ? GROUP_ROWS : size
    for (const { group, all } of filled) sections.push({ group, total: all.length, rows: folded.includes(group.key) ? [] : all.slice(0, first + (more[group.key] ?? 0)) })
  } else sections.push({ group: null, total: sorted.length, rows: sorted.slice(start, start + size) })
  const active = Boolean(query) || Object.values(values).some(Boolean)

  useEffect(() => setPage(1), [query, values, size, rows.length])

  const toggleSort = (key: string) =>
    setSort((now) => (now?.key !== key ? { key, dir: 'asc' } : now.dir === 'asc' ? { key, dir: 'desc' } : null))

  const button = 'inline-flex h-9 min-w-9 items-center justify-center rounded-lg border border-slate-200 bg-white px-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40'

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
      {searchable || filters.length > 0 || toolbar || title ? (
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 bg-slate-50/70 px-3 py-2.5">
          {title ? <h2 className="mr-auto text-sm font-bold text-ink">{title}</h2> : null}
          {searchable ? (
            <label className="relative min-w-[12rem] flex-1 sm:max-w-xs">
              <span className="sr-only">{t('table.dtSearch')}</span>
              <Search aria-hidden size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={searchPlaceholder ?? t('table.dtSearch')}
                className="h-9 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm"
              />
            </label>
          ) : null}
          {filters.map((filter) => (
            <label key={filter.key} className="min-w-0">
              <span className="sr-only">{filter.label}</span>
              <select
                value={values[filter.key] ?? ''}
                onChange={(event) => setValues((all) => ({ ...all, [filter.key]: event.target.value }))}
                className={`h-9 max-w-[12rem] rounded-lg border bg-white px-2 text-sm ${values[filter.key] ? 'border-brand-600 font-semibold text-brand-800' : 'border-slate-300'}`}
              >
                <option value="">{filter.label}: {t('table.dtAll')}</option>
                {filter.options.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          ))}
          {active ? (
            <button
              type="button"
              onClick={() => {
                setQuery('')
                setValues({})
              }}
              className="inline-flex h-9 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-slate-600 hover:bg-slate-100"
            >
              <X aria-hidden size={14} /> {t('table.dtClear')}
            </button>
          ) : null}
          {toolbar ? <div className="flex flex-wrap items-center gap-2 sm:ml-auto">{typeof toolbar === 'function' ? toolbar(sorted) : toolbar}</div> : null}
        </div>
      ) : null}

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm" style={{ minWidth }}>
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
              {columns.map((column, index) => {
                const sorted = sort?.key === column.key ? sort.dir : null
                const sticky = index === 0 ? 'sticky left-0 z-[1] bg-slate-50' : ''
                return (
                  <th
                    key={column.key}
                    scope="col"
                    aria-sort={sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : undefined}
                    className={`whitespace-nowrap px-3 py-2.5 font-bold ${sticky} ${column.hideBelow ? HIDE[column.hideBelow] : ''} ${column.className ?? ''}`}
                  >
                    {column.sort ? (
                      <button type="button" onClick={() => toggleSort(column.key)} className="inline-flex items-center gap-1 uppercase hover:text-ink">
                        {column.header}
                        {sorted === 'asc' ? <ArrowUp aria-hidden size={13} /> : sorted === 'desc' ? <ArrowDown aria-hidden size={13} /> : <ArrowUpDown aria-hidden size={13} className="opacity-40" />}
                      </button>
                    ) : (
                      column.header
                    )}
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {sections.map((section) => (
              <Fragment key={section.group?.key ?? 'all'}>
                {section.group ? (
                  <tr>
                    <th colSpan={columns.length} scope="colgroup" className={`border-y p-0 text-left ${section.group.className}`}>
                      <button
                        type="button"
                        aria-expanded={!folded.includes(section.group.key)}
                        onClick={() => setFolded((all) => (all.includes(section.group!.key) ? all.filter((key) => key !== section.group!.key) : [...all, section.group!.key]))}
                        className="sticky left-0 inline-flex min-h-11 cursor-pointer items-center gap-2 px-3 text-sm font-bold text-ink"
                      >
                        <ChevronRight aria-hidden size={16} className={`shrink-0 transition-transform ${folded.includes(section.group.key) ? '' : 'rotate-90'}`} />
                        {section.group.icon}
                        {section.group.label}
                        <span className="rounded-full bg-white px-2 py-0.5 text-xs tabular-nums">{section.total}</span>
                      </button>
                    </th>
                  </tr>
                ) : null}
                {section.rows.map((row) => (
                  <tr key={rowKey(row)} className={`group border-b border-slate-100 last:border-0 hover:bg-brand-50/50 ${rowClassName?.(row) ?? ''}`}>
                    {columns.map((column, index) => (
                      <td
                        key={column.key}
                        className={`px-3 py-2.5 align-middle ${index === 0 ? 'sticky left-0 z-[1] bg-white group-hover:bg-[#f3faf6]' : ''} ${column.hideBelow ? HIDE[column.hideBelow] : ''} ${column.className ?? ''}`}
                      >
                        {column.cell(row)}
                      </td>
                    ))}
                  </tr>
                ))}
                {section.group && section.rows.length > 0 && section.total > section.rows.length ? (
                  <tr>
                    <td colSpan={columns.length} className="p-0">
                      <button
                        type="button"
                        onClick={() => setMore((all) => ({ ...all, [section.group!.key]: (all[section.group!.key] ?? 0) + GROUP_STEP }))}
                        className="sticky left-0 inline-flex min-h-11 cursor-pointer items-center gap-1.5 px-3 text-sm font-semibold text-brand-800 underline-offset-2 hover:underline"
                      >
                        <ChevronDown aria-hidden size={16} /> {t('table.dtMore', { count: Math.min(GROUP_STEP, section.total - section.rows.length), total: section.total })}
                      </button>
                    </td>
                  </tr>
                ) : null}
              </Fragment>
            ))}
          </tbody>
        </table>
        {sorted.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-4 py-10 text-center text-sm text-slate-600">
            <Inbox aria-hidden size={28} className="text-slate-300" />
            {rows.length === 0 ? empty ?? t('table.dtEmpty') : t('table.dtNoMatch')}
          </div>
        ) : null}
      </div>

      {sorted.length > 0 && !groups ? (
        <div className="flex flex-col gap-2 border-t border-slate-100 px-3 py-2.5 text-sm sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3 text-slate-600">
            <span>{t('common.showing', { from: start + 1, to: Math.min(start + size, sorted.length), total: sorted.length })}</span>
            {pageSizes.length > 1 ? (
              <label className="inline-flex items-center gap-1.5">
                {t('table.dtRows')}
                <select value={size} onChange={(event) => setSize(Number(event.target.value))} className="h-8 rounded-lg border border-slate-300 bg-white px-1.5">
                  {pageSizes.map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
          </div>
          {pages > 1 ? (
            <nav className="flex flex-wrap items-center gap-1" aria-label={t('table.dtPages')}>
              <button type="button" className={`${button} hidden sm:inline-flex`} disabled={current <= 1} onClick={() => setPage(1)} aria-label={t('table.dtFirst')}>
                <ChevronsLeft aria-hidden size={16} />
              </button>
              <button type="button" className={button} disabled={current <= 1} onClick={() => setPage(current - 1)} aria-label={t('common.prev')}>
                <ChevronLeft aria-hidden size={16} />
              </button>
              {pageList(current, pages).map((value, index) =>
                value === '…' ? (
                  <span key={`gap-${index}`} className="px-1 text-slate-400">…</span>
                ) : (
                  <button
                    key={value}
                    type="button"
                    aria-current={value === current ? 'page' : undefined}
                    onClick={() => setPage(value)}
                    className={value === current ? 'inline-flex h-9 min-w-9 items-center justify-center rounded-lg bg-brand-700 px-2 text-sm font-bold text-white' : button}
                  >
                    {value}
                  </button>
                ),
              )}
              <button type="button" className={button} disabled={current >= pages} onClick={() => setPage(current + 1)} aria-label={t('common.next')}>
                <ChevronRight aria-hidden size={16} />
              </button>
              <button type="button" className={`${button} hidden sm:inline-flex`} disabled={current >= pages} onClick={() => setPage(pages)} aria-label={t('table.dtLast')}>
                <ChevronsRight aria-hidden size={16} />
              </button>
            </nav>
          ) : null}
        </div>
      ) : null}
    </section>
  )
}
