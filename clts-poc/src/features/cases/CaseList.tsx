import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useStore } from '../../store/Store.tsx'
import { canViewCase } from '../../store/workflow.ts'
import { CaseTable } from '../../components/caseUi.tsx'
import { ScreenBar, Stat } from '../../components/ui.tsx'

export function CaseList() {
  const { t } = useTranslation()
  const { user, cases } = useStore()
  const rows = useMemo(() => (user ? cases.filter((item) => canViewCase(user, item)) : []), [cases, user])
  if (!user) return null
  const withPhoto = rows.filter((item) => item.photoFileName || item.photoDataUrl).length
  const withCard = rows.filter((item) => item.cwc?.cardApproved).length
  const open = rows.filter((item) => item.status !== 'closed').length
  return (
    <div className="grid gap-3">
      <ScreenBar title={t('case.title')} note={t('case.lede')}>
        {user.role === 'leo' ? (
          <Link to="/app/cases/new" className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-brand-700 px-4 text-sm font-bold text-white hover:bg-brand-800">
            <Plus aria-hidden size={16} /> {t('nav.register')}
          </Link>
        ) : null}
      </ScreenBar>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        <Stat label={t('search.matches')} value={String(rows.length)} valueClass="text-brand-800" />
        <Stat label={t('search.stillOpen')} value={String(open)} valueClass="text-amber-700" />
        <Stat label={t('files.photo')} value={String(withPhoto)} />
        <Stat label={t('dash.cards')} value={String(withCard)} />
      </div>
      <CaseTable rows={rows} />
    </div>
  )
}
