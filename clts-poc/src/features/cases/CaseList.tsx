import { useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { districts } from '../../data/masters.ts'
import { useStore } from '../../store/Store.tsx'
import { canViewCase } from '../../store/workflow.ts'
import { pickText } from '../../lib/format.ts'
import { STATUS_ORDER } from '../../store/types.ts'
import { CaseTable } from '../../components/caseUi.tsx'
import { ScreenBar, SelectInput, Stat } from '../../components/ui.tsx'

export function CaseList() {
  const { t } = useTranslation()
  const { user, cases, locale } = useStore()
  const [query, setQuery] = useState('')
  const [districtId, setDistrictId] = useState('')
  const [status, setStatus] = useState('')
  const rows = useMemo(() => {
    if (!user) return []
    const text = query.trim().toLowerCase()
    return cases.filter((item) => {
      if (!canViewCase(user, item)) return false
      if (districtId && item.districtId !== districtId) return false
      if (status && item.status !== status) return false
      if (!text) return true
      return [item.childId, item.name, item.nameHi, item.firNo, item.employerName].join(' ').toLowerCase().includes(text)
    })
  }, [cases, districtId, query, status, user])
  if (!user) return null
  const districtOptions = user.districtId ? districts.filter((item) => item.id === user.districtId) : districts
  const withPhoto = rows.filter((item) => item.photoFileName || item.photoDataUrl).length
  const withCard = rows.filter((item) => item.cwc?.cardApproved).length
  return (
    <div className="grid gap-3">
      <ScreenBar title={t('case.title')} note={t('case.lede')}>
        <label className="relative">
          <span className="sr-only">{t('common.search')}</span>
          <Search aria-hidden size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            className="min-h-10 w-44 rounded-xl border border-slate-300 bg-white pl-9 pr-3 text-sm sm:w-56"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <label>
          <span className="sr-only">{t('case.district')}</span>
          <SelectInput value={districtId} onChange={(event) => setDistrictId(event.target.value)}>
            <option value="">{t('search.allDistricts')}</option>
            {districtOptions.map((item) => (
              <option key={item.id} value={item.id}>
                {pickText(locale, item.name, item.nameHi)}
              </option>
            ))}
          </SelectInput>
        </label>
        <label>
          <span className="sr-only">{t('search.stage')}</span>
          <SelectInput value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="">{t('search.anyStage')}</option>
            {STATUS_ORDER.map((item) => (
              <option key={item} value={item}>
                {t(`status.${item}`)}
              </option>
            ))}
          </SelectInput>
        </label>
      </ScreenBar>
      <div className="grid grid-cols-3 gap-2">
        <Stat label={t('search.matches')} value={String(rows.length)} />
        <Stat label={t('files.photo')} value={String(withPhoto)} />
        <Stat label={t('dash.cards')} value={String(withCard)} />
      </div>
      <CaseTable rows={rows} />
    </div>
  )
}
