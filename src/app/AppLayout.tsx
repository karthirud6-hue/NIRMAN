import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Award, BarChart3, Building2, ClipboardList, FolderKanban, Home, IndianRupee, KeyRound, LogOut, Menu, MessageSquareText, ShieldCheck, Store, TrendingUp, UserCircle, Users, X, type LucideIcon } from 'lucide-react';
import { useAuth } from '../features/auth/AuthProvider';
import { useWorkspace } from '../features/workspace/WorkspaceProvider';
import { BrandLockup, BrandMark, ThemeToggle } from '../components/Brand';
import { cx } from '../components/ui';
import { DEVELOPER } from '../lib/brand';
import { useOnlineStatus } from '../lib/useOnlineStatus';

type NavGroup = 'Work' | 'Insight' | 'Manage';
type NavItem = { to: string; label: string; icon: LucideIcon; show: boolean; group: NavGroup };
const GROUPS: NavGroup[] = ['Work', 'Insight', 'Manage'];

export function AppLayout() {
  const { signOut, session } = useAuth();
  const { current, memberships, switchBusiness, can, isPlatformAdmin } = useWorkspace();
  const online = useOnlineStatus();

  const items: NavItem[] = [
    { group: 'Work', to: '/', label: 'Home', icon: Home, show: !!current },
    { group: 'Work', to: '/projects', label: 'Projects', icon: FolderKanban, show: !!current },
    { group: 'Work', to: '/site-reports', label: 'Site reports', icon: ClipboardList, show: can('site_updates.view') || can('site_updates.create') },
    { group: 'Work', to: '/finance', label: 'Finance', icon: IndianRupee, show: !!current },
    { group: 'Work', to: '/vendors', label: 'Vendors', icon: Store, show: can('vendors.view') || can('vendors.manage') || can('finance.view_all') },
    { group: 'Insight', to: '/assistant', label: 'Assistant', icon: MessageSquareText, show: can('finance.view_all') },
    { group: 'Insight', to: '/analytics', label: 'Analytics', icon: TrendingUp, show: can('finance.view_all') },
    { group: 'Insight', to: '/reports', label: 'Reports', icon: BarChart3, show: can('reports.view') || can('finance.view_all') },
    { group: 'Manage', to: '/settings/members', label: 'Members', icon: Users, show: can('members.view') || can('members.manage') },
    { group: 'Manage', to: '/settings/roles', label: 'Roles', icon: KeyRound, show: can('roles.manage') },
    { group: 'Manage', to: '/settings/business', label: 'Business', icon: Building2, show: can('business.manage_settings') },
    { group: 'Manage', to: '/admin', label: 'Platform', icon: ShieldCheck, show: isPlatformAdmin },
    { group: 'Manage', to: '/profile', label: 'Profile', icon: UserCircle, show: true },
    { group: 'Manage', to: '/credits', label: 'Credits', icon: Award, show: true },
  ];
  const visible = items.filter((i) => i.show);
  const primary = visible.length <= 5 ? visible : visible.slice(0, 4);
  const overflow = visible.length <= 5 ? [] : visible.slice(4);
  const [moreOpen, setMoreOpen] = useState(false);
  const location = useLocation();
  useEffect(() => setMoreOpen(false), [location.pathname]);
  const overflowActive = overflow.some((i) => location.pathname.startsWith(i.to));

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    cx(
      'flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium',
      isActive ? 'bg-white/10 text-white [&_svg]:text-marigold' : 'text-white/70 hover:bg-white/5 hover:text-white',
    );

  return (
    <div className="flex min-h-dvh flex-col bg-page lg:pl-64">
      {/* Desktop sidebar */}
      <aside className="drafting-grid fixed inset-y-0 left-0 hidden w-64 flex-col bg-ink px-3 pt-5 pb-3 text-white lg:flex">
        <BrandLockup className="mb-5 px-3" />
        <nav aria-label="Main" className="flex-1 space-y-5 overflow-y-auto">
          {GROUPS.map((group) => {
            const links = visible.filter((i) => i.group === group);
            return (
              links.length > 0 && (
                <div key={group} className="space-y-0.5">
                  <p className="px-3 pb-1 text-xs text-white/55">{group}</p>
                  {links.map((i) => (
                    <NavLink key={i.to} to={i.to} end={i.to === '/'} className={linkClass}>
                      <i.icon className="size-5" aria-hidden />
                      {i.label}
                    </NavLink>
                  ))}
                </div>
              )
            );
          })}
        </nav>
        <div className="mt-3 border-t border-white/10 pt-3">
          <p className="truncate px-3 text-xs text-white/60">{session?.user.email}</p>
          <button
            type="button"
            onClick={() => void signOut()}
            className="mt-1 flex min-h-10 w-full items-center gap-3 rounded-lg px-3 text-sm text-white/70 hover:bg-white/5 hover:text-white"
          >
            <LogOut className="size-5" aria-hidden /> Sign out
          </button>
        </div>
      </aside>

      {/* Top bar */}
      <header className="sticky top-0 z-10 flex min-h-14 items-center gap-3 border-b border-slate-200 bg-surface/95 px-4 backdrop-blur">
        <BrandMark className="size-7 shrink-0 text-slate-900 lg:hidden" />
        {memberships.length > 1 ? (
          <select
            aria-label="Business"
            value={current?.businessId ?? ''}
            onChange={(e) => switchBusiness(e.target.value)}
            className="min-h-10 max-w-[60vw] rounded-lg border border-slate-300 bg-surface px-2 text-sm font-semibold"
          >
            {memberships.map((m) => (
              <option key={m.businessId} value={m.businessId}>
                {m.businessName}
              </option>
            ))}
          </select>
        ) : (
          <span className="truncate font-semibold text-slate-900">{current?.businessName ?? 'Platform administration'}</span>
        )}
        {current && <span className="hidden text-sm text-slate-500 sm:inline">· {current.roleName}</span>}
        <ThemeToggle className="ml-auto text-slate-600 hover:bg-slate-100" />
        <button
          type="button"
          onClick={() => void signOut()}
          className="flex min-h-10 items-center gap-1 rounded-lg px-2 text-sm text-slate-600 hover:bg-slate-100 lg:hidden"
        >
          <LogOut className="size-4" aria-hidden /> Sign out
        </button>
      </header>

      {!online && (
        <div role="status" className="bg-ink px-4 py-2 text-center text-sm text-white">
          You are offline. Changes cannot be saved until your connection returns.
        </div>
      )}
      {current?.isDemo && (
        <div role="note" className="bg-violet-100 px-4 py-2 text-center text-sm font-medium text-violet-900">
          DEMO WORKSPACE: sample data only, not real business records.
        </div>
      )}

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 lg:px-8">
        <Outlet />
      </main>
      <footer className="mx-auto w-full max-w-6xl px-4 pt-10 pb-24 text-xs text-slate-500 lg:px-8 lg:pb-6">
        Designed and developed by{' '}
        <Link to="/credits" className="font-medium text-slate-700 hover:underline">
          {DEVELOPER}
        </Link>
      </footer>

      {/* Mobile bottom navigation */}
      {moreOpen && (
        <div className="fixed inset-0 z-20 lg:hidden" role="dialog" aria-modal="true" aria-label="More">
          <button type="button" aria-label="Close menu" className="absolute inset-0 bg-black/50" onClick={() => setMoreOpen(false)} />
          <nav
            aria-label="More"
            className="absolute inset-x-0 bottom-0 rounded-t-2xl bg-surface p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-xl"
          >
            <div className="mb-2 flex items-center justify-between">
              <span className="font-semibold">More</span>
              <button type="button" onClick={() => setMoreOpen(false)} className="flex size-11 items-center justify-center rounded-lg hover:bg-slate-100" aria-label="Close">
                <X className="size-5" aria-hidden />
              </button>
            </div>
            <ul className="grid grid-cols-3 gap-2">
              {overflow.map((i) => (
                <li key={i.to}>
                  <NavLink
                    to={i.to}
                    className={({ isActive }) =>
                      cx('flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl text-xs font-medium', isActive ? 'bg-brand-50 text-link' : 'text-slate-700 hover:bg-slate-50')
                    }
                  >
                    <i.icon className="size-5" aria-hidden />
                    {i.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      )}
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-10 flex border-t border-slate-200 bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {primary.map((i) => (
          <NavLink
            key={i.to}
            to={i.to}
            end={i.to === '/'}
            className={({ isActive }) =>
              cx(
                'flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-xs font-medium',
                isActive ? 'text-link' : 'text-slate-500',
              )
            }
          >
            <i.icon className="size-5" aria-hidden />
            {i.label}
          </NavLink>
        ))}
        {overflow.length > 0 && (
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            aria-expanded={moreOpen}
            className={cx('flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-xs font-medium', overflowActive ? 'text-link' : 'text-slate-500')}
          >
            <Menu className="size-5" aria-hidden />
            More
          </button>
        )}
      </nav>
    </div>
  );
}
