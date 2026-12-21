import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

export function usePaged<T>(rows: T[], size: number) {
  const [page, setPage] = useState(1)
  const pages = Math.max(1, Math.ceil(rows.length / size))
  const current = Math.min(page, pages)
  const start = (current - 1) * size
  return {
    page: current,
    pages,
    slice: rows.slice(start, start + size),
    setPage,
    from: rows.length === 0 ? 0 : start + 1,
    to: Math.min(start + size, rows.length),
    total: rows.length,
  }
}

export function Pager({
  page,
  pages,
  from,
  to,
  total,
  onPage,
}: {
  page: number
  pages: number
  from: number
  to: number
  total: number
  onPage: (page: number) => void
}) {
  const { t } = useTranslation()
  if (total === 0) return null
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="font-semibold">{t('common.showing', { from, to, total })}</p>
      {pages > 1 ? (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="inline-flex min-h-12 items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 font-semibold disabled:opacity-40"
            disabled={page <= 1}
            onClick={() => onPage(page - 1)}
          >
            <ChevronLeft aria-hidden size={18} />
            {t('common.prev')}
          </button>
          <span className="px-2 font-semibold">{t('common.page', { page, pages })}</span>
          <button
            type="button"
            className="inline-flex min-h-12 items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 font-semibold disabled:opacity-40"
            disabled={page >= pages}
            onClick={() => onPage(page + 1)}
          >
            {t('common.next')}
            <ChevronRight aria-hidden size={18} />
          </button>
        </div>
      ) : null}
    </div>
  )
}
