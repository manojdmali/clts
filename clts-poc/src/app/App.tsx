import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useStore } from '../store/Store.tsx'
import { Shell } from './Shell.tsx'
import { AboutPage, ContactPage, LegalPage, NoticesPage, ResourcesPage, SitemapPage } from '../features/cms/HomePage.tsx'
import { PortalHome } from '../features/cms/PortalHome.tsx'
import { AccessibilityPage, FaqPage, TendersPage, TrackPage } from '../features/cms/MorePages.tsx'
import { LoginPage } from '../features/auth/LoginPage.tsx'
import { VerifyPage } from '../features/card/CardPages.tsx'
import { RoleHome } from '../features/dashboard/Dashboards.tsx'
import { ChartsPage, DistrictRoute } from '../features/dashboard/Dashboards.tsx'
import { TrackingBoard } from '../features/dashboard/TrackingBoard.tsx'
import { CaseList } from '../features/cases/CaseList.tsx'
import { CaseForm } from '../features/cases/CaseForm.tsx'
import { CaseDetail } from '../features/cases/CaseDetail.tsx'
import { CardPage } from '../features/card/CardPages.tsx'
import { ArchitecturePage } from '../features/cms/ArchitecturePage.tsx'
import { FieldApp } from '../features/field/FieldApp.tsx'
import { ReportsHome, ReportsPage } from '../features/reports/ReportsPage.tsx'
import { OfficersPage } from '../features/admin/OfficersPage.tsx'
import { AlertsPage } from '../features/alerts/AlertsPage.tsx'
import { AuditPage } from '../features/audit/AuditPage.tsx'
import { ProfilePage } from '../features/admin/AdminPages.tsx'
import { UsersPage } from '../features/admin/UsersPage.tsx'
import { SettingsPage } from '../features/admin/SettingsPage.tsx'
import { MastersPage } from '../features/admin/MastersPage.tsx'
import { CmsPage } from '../features/admin/CmsPage.tsx'
import { RegistersPage } from '../features/registers/RegistersPage.tsx'
import { useEffect, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ShieldAlert } from 'lucide-react'
import { canOpen, type Screen } from './access.ts'
import { publicUrl } from '../lib/publicUrl.ts'

/** /mobile without the slash (or a deep link) lands here: hand over to the mobile app's own page. */
function GoToMobile() {
  useEffect(() => {
    // If the server answered /mobile/ with the portal page, going there again would loop; go home instead.
    const mobileHome = publicUrl('/mobile/')
    window.location.replace(window.location.pathname === mobileHome ? publicUrl('/') : mobileHome)
  }, [])
  return null
}

/** Opens a screen only for the roles the access map allows; others see why, and a way back. */
function Guard({ screen, children }: { screen: Screen; children: ReactNode }) {
  const { t } = useTranslation()
  const { user } = useStore()
  if (!user) return <Navigate to="/login" replace />
  if (canOpen(user.role, screen)) return <>{children}</>
  return (
    <div className="mx-auto mt-10 grid max-w-lg justify-items-center gap-3 rounded-2xl border border-amber-200 bg-white p-8 text-center shadow-sm">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-amber-700"><ShieldAlert aria-hidden size={24} /></span>
      <h1 className="text-lg font-bold text-ink">{t('access.blockedTitle')}</h1>
      <p className="text-sm text-slate-600">{t('access.blockedBody', { role: t(`roles.${user.role}`), screen: t(`nav.${screen}`) })}</p>
      <Link to="/app" className="inline-flex h-10 items-center rounded-lg bg-brand-700 px-4 text-sm font-bold text-white hover:bg-brand-800">{t('nav.home')}</Link>
    </div>
  )
}

/** Search is now part of Children; old links keep their query. */
function SearchMoved() {
  const { search } = useLocation()
  return <Navigate to={`/app/cases${search}`} replace />
}

function RequireAuth() {
  const { user } = useStore()
  if (!user) return <Navigate to="/login" replace />
  return <Shell />
}

export function App() {
  return (
    <Routes>
      <Route path="/" element={<PortalHome />} />
      <Route path="/about" element={<AboutPage />} />
      <Route path="/resources" element={<ResourcesPage />} />
      <Route path="/notices" element={<NoticesPage />} />
      <Route path="/tenders" element={<TendersPage />} />
      {/* The photo gallery is hidden for now: to bring it back, show GalleryPage here and restore its links. */}
      <Route path="/gallery" element={<Navigate to="/" replace />} />
      <Route path="/faq" element={<FaqPage />} />
      <Route path="/accessibility" element={<AccessibilityPage />} />
      <Route path="/track" element={<TrackPage />} />
      <Route path="/contact" element={<ContactPage />} />
      <Route path="/terms" element={<LegalPage kind="terms" />} />
      <Route path="/privacy" element={<LegalPage kind="privacy" />} />
      <Route path="/disclaimer" element={<LegalPage kind="disclaimer" />} />
      <Route path="/sitemap" element={<SitemapPage />} />
      <Route path="/architecture" element={<ArchitecturePage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/mobile/*" element={<GoToMobile />} />
      <Route path="/verify/:childId" element={<VerifyPage />} />
      <Route path="/app" element={<RequireAuth />}>
        <Route index element={<RoleHome />} />
        <Route path="tracking" element={<Guard screen="tracking"><TrackingBoard /></Guard>} />
        <Route path="officers" element={<Guard screen="officers"><OfficersPage /></Guard>} />
        <Route path="cases" element={<Guard screen="cases"><CaseList /></Guard>} />
        <Route path="cases/new" element={<Guard screen="register"><CaseForm /></Guard>} />
        <Route path="cases/:id" element={<Guard screen="cases"><CaseDetail /></Guard>} />
        <Route path="cases/:id/edit" element={<Guard screen="cases"><CaseForm /></Guard>} />
        <Route path="cases/:id/card" element={<Guard screen="cases"><CardPage /></Guard>} />
        <Route path="district/:districtId" element={<DistrictRoute />} />
        <Route path="search" element={<SearchMoved />} />
        <Route path="reports" element={<Guard screen="reports"><ReportsHome /></Guard>} />
        <Route path="reports/charts" element={<Guard screen="reports"><ChartsPage /></Guard>} />
        <Route path="reports/:reportId" element={<Guard screen="reports"><ReportsPage /></Guard>} />
        <Route path="field" element={<Guard screen="field"><FieldApp /></Guard>} />
        <Route path="alerts" element={<Guard screen="alerts"><AlertsPage /></Guard>} />
        <Route path="audit" element={<Guard screen="audit"><AuditPage /></Guard>} />
        <Route path="registers" element={<Guard screen="registers"><RegistersPage /></Guard>} />
        <Route path="masters" element={<Guard screen="masters"><MastersPage /></Guard>} />
        <Route path="cms" element={<Guard screen="cms"><CmsPage /></Guard>} />
        <Route path="users" element={<Guard screen="users"><UsersPage /></Guard>} />
        <Route path="settings" element={<Guard screen="settings"><SettingsPage /></Guard>} />
        <Route path="access" element={<Navigate to="/app/users?tab=access" replace />} />
        <Route path="profile" element={<Guard screen="profile"><ProfilePage /></Guard>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
