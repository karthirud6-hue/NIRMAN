import { lazy, Suspense, type ComponentType } from 'react';
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { Spinner } from './components/ui';
import { configError } from './lib/supabase';
import { AppLayout } from './app/AppLayout';
import { ErrorBoundary } from './app/ErrorBoundary';
import { AuthProvider } from './features/auth/AuthProvider';
import { ForgotPasswordPage, LoginPage, SetPasswordPage } from './features/auth/AuthPages';
import { CreditsPage } from './features/credits/CreditsPage';
import { AdminPage } from './features/admin/AdminPage';
import { HomePage } from './features/home/HomePage';
import { ProjectDetailPage } from './features/projects/ProjectDetailPage';
import { ProjectsPage } from './features/projects/ProjectsPage';
import { EntryDetailPage } from './features/finance/EntryDetailPage';
import { FinancePage } from './features/finance/FinancePage';
import { NewEntryPage } from './features/finance/NewEntryPage';
import { NewSiteReportPage } from './features/site-reports/NewSiteReportPage';
import { SiteReportDetailPage } from './features/site-reports/SiteReportDetailPage';
import { SiteReportsPage } from './features/site-reports/SiteReportsPage';
import { VendorDetailPage } from './features/vendors/VendorDetailPage';
import { VendorsPage } from './features/vendors/VendorsPage';
import { ProfilePage } from './features/profile/ProfilePage';
import { BusinessSettingsPage } from './features/settings/BusinessSettingsPage';
import { MembersPage } from './features/settings/MembersPage';
import { RolesPage } from './features/settings/RolesPage';
import { WorkspaceProvider } from './features/workspace/WorkspaceProvider';
import {
  HomeRedirect,
  RequireAuth,
  RequirePermission,
  RequirePlatformAdmin,
  WorkspaceGate,
} from './features/workspace/guards';

// Charts and models are heavy; load them only when someone opens those pages.
// If a new version was deployed while this tab was open, the old chunk no longer exists: reload once.
function lazyPage(load: () => Promise<{ default: ComponentType }>) {
  return lazy(() =>
    load().then(
      (m) => {
        sessionStorage.removeItem('chunk-reload');
        return m;
      },
      (err: unknown) => {
        if (navigator.onLine && !sessionStorage.getItem('chunk-reload')) {
          sessionStorage.setItem('chunk-reload', '1');
          window.location.reload();
          return new Promise<never>(() => {});
        }
        throw err;
      },
    ),
  );
}
const ReportsPage = lazyPage(() => import('./features/reports/ReportsPage').then((m) => ({ default: m.ReportsPage })));
const AnalyticsPage = lazyPage(() => import('./features/analytics/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage })));
const AssistantPage = lazyPage(() => import('./features/assistant/AssistantPage').then((m) => ({ default: m.AssistantPage })));

export default function App() {
  if (configError) return <ConfigError missing={configError} />;
  return (
    <ErrorBoundary>
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/set-password" element={<SetPasswordPage />} />
          <Route path="/credits" element={<CreditsPage />} />
          <Route element={<RequireAuth />}>
            <Route
              element={
                <WorkspaceProvider>
                  <WorkspaceGate />
                </WorkspaceProvider>
              }
            >
              <Route element={<AppLayout />}>
                <Route
                  index
                  element={
                    <HomeRedirect>
                      <HomePage />
                    </HomeRedirect>
                  }
                />
                <Route
                  path="settings/members"
                  element={
                    <RequirePermission anyOf={['members.view', 'members.manage']}>
                      <MembersPage />
                    </RequirePermission>
                  }
                />
                <Route
                  path="settings/roles"
                  element={
                    <RequirePermission anyOf={['roles.manage']}>
                      <RolesPage />
                    </RequirePermission>
                  }
                />
                <Route
                  path="settings/business"
                  element={
                    <RequirePermission anyOf={['business.manage_settings']}>
                      <BusinessSettingsPage />
                    </RequirePermission>
                  }
                />
                <Route
                  path="admin"
                  element={
                    <RequirePlatformAdmin>
                      <AdminPage />
                    </RequirePlatformAdmin>
                  }
                />
                <Route path="projects" element={<ProjectsPage />} />
                <Route path="projects/:projectId" element={<ProjectDetailPage />} />
                <Route
                  path="site-reports"
                  element={
                    <RequirePermission anyOf={['site_updates.view', 'site_updates.create']}>
                      <SiteReportsPage />
                    </RequirePermission>
                  }
                />
                <Route path="site-reports/new" element={<NewSiteReportPage />} />
                <Route
                  path="site-reports/:reportId"
                  element={
                    <RequirePermission anyOf={['site_updates.view']}>
                      <SiteReportDetailPage />
                    </RequirePermission>
                  }
                />
                <Route path="finance" element={<FinancePage />} />
                <Route path="finance/new" element={<NewEntryPage />} />
                <Route path="finance/:entryId" element={<EntryDetailPage />} />
                <Route
                  path="vendors"
                  element={
                    <RequirePermission anyOf={['vendors.view', 'vendors.manage', 'finance.view_all']}>
                      <VendorsPage />
                    </RequirePermission>
                  }
                />
                <Route
                  path="vendors/:vendorId"
                  element={
                    <RequirePermission anyOf={['vendors.view', 'vendors.manage', 'finance.view_all']}>
                      <VendorDetailPage />
                    </RequirePermission>
                  }
                />
                <Route
                  path="reports"
                  element={
                    <RequirePermission anyOf={['reports.view', 'finance.view_all']}>
                      <Suspense fallback={<Spinner />}>
                        <ReportsPage />
                      </Suspense>
                    </RequirePermission>
                  }
                />
                <Route
                  path="analytics"
                  element={
                    <RequirePermission anyOf={['finance.view_all']}>
                      <Suspense fallback={<Spinner />}>
                        <AnalyticsPage />
                      </Suspense>
                    </RequirePermission>
                  }
                />
                <Route
                  path="assistant"
                  element={
                    <RequirePermission anyOf={['finance.view_all']}>
                      <Suspense fallback={<Spinner />}>
                        <AssistantPage />
                      </Suspense>
                    </RequirePermission>
                  }
                />
                <Route path="profile" element={<ProfilePage />} />
                <Route path="*" element={<NotFound />} />
              </Route>
            </Route>
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
    </ErrorBoundary>
  );
}

function NotFound() {
  return (
    <div className="py-16 text-center">
      <h1 className="text-lg font-semibold">Page not found</h1>
      <Link to="/" className="mt-2 inline-block text-link hover:underline">
        Go home
      </Link>
    </div>
  );
}

function ConfigError({ missing }: { missing: string[] }) {
  return (
    <main className="mx-auto max-w-lg p-6">
      <h1 className="text-xl font-semibold">Configuration required</h1>
      <p className="mt-2 text-slate-600">
        The app cannot connect to its backend. Set these variables in <code>.env.local</code> (see <code>.env.example</code>):
      </p>
      <ul className="mt-3 list-disc pl-6 font-mono text-sm">
        {missing.map((name) => (
          <li key={name}>{name}</li>
        ))}
      </ul>
    </main>
  );
}
