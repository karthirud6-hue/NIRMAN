import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { BarChart3, Building2, ClipboardList, FolderKanban, HardHat, Home, IndianRupee, Menu, Store, X, KeyRound, LogOut, ShieldCheck, UserCircle, Users, type LucideIcon } from 'lucide-react';
import { useAuth } from '../features/auth/AuthProvider';
import { useWorkspace } from '../features/workspace/WorkspaceProvider';
import { cx } from '../components/ui';
import { useOnlineStatus } from '../lib/useOnlineStatus';

type NavItem = { to: string; label: string; icon: LucideIcon; show: boolean };

export function AppLayout() {
  const { signOut, session } = useAuth();
  const { current, memberships, switchBusiness, can, isPlatformAdmin } = useWorkspace();
  const online = useOnlineStatus();

  const items: NavItem[] = [
    { to: '/', label: 'Home', icon: Home, show: !!current },
    { to: '/projects', label: 'Projects', icon: FolderKanban, show: !!current },
    { to: '/site-reports', label: 'Site reports', icon: ClipboardList, show: can('site_updates.view') || can('site_updates.create') },
    { to: '/finance', label: 'Finance', icon: IndianRupee, show: !!current },
    { to: '/vendors', label: 'Vendors', icon: Store, show: can('vendors.view') || can('vendors.manage') || can('finance.view_all') },
    { to: '/reports', label: 'Reports', icon: BarChart3, show: can('reports.view') || can('finance.view_all') },
    { to: '/settings/members', label: 'Members', icon: Users, show: can('members.view') || can('members.manage') },
    { to: '/settings/roles', label: 'Roles', icon: KeyRound, show: can('roles.manage') },
    { to: '/settings/business', label: 'Business', icon: Building2, show: can('business.manage_settings') },
    { to: '/admin', label: 'Platform', icon: ShieldCheck, show: isPlatformAdmin },
    { to: '/profile', label: 'Profile', icon: UserCircle, show: true },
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
      'flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium',
      isActive ? 'bg-amber-500/15 text-amber-300' : 'text-slate-300 hover:bg-white/5 hover:text-white',
    );

  return (
    <div className="min-h-dvh bg-slate-50 lg:pl-64">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col bg-slate-900 p-4 lg:flex">
        <div className="mb-6 flex items-center gap-2 px-2 text-white">
          <HardHat className="size-7 text-amber-500" aria-hidden />
          <span className="text-xl font-bold">Nirman</span>
        </div>
        <nav aria-label="Main" className="flex flex-1 flex-col gap-1">
          {visible.map((i) => (
            <NavLink key={i.to} to={i.to} end={i.to === '/'} className={linkClass}>
              <i.icon className="size-5" aria-hidden />
              {i.label}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-white/10 pt-4">
          <p className="truncate px-2 text-xs text-slate-400">{session?.user.email}</p>
          <button
            type="button"
            onClick={() => void signOut()}
            className="mt-2 flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-sm text-slate-300 hover:bg-white/5 hover:text-white"
          >
            <LogOut className="size-5" aria-hidden /> Sign out
          </button>
        </div>
      </aside>

      {/* Top bar */}
      <header className="sticky top-0 z-10 flex min-h-14 items-center gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur">
        <HardHat className="size-6 text-amber-600 lg:hidden" aria-hidden />
        {memberships.length > 1 ? (
          <select
            aria-label="Business"
            value={current?.businessId ?? ''}
            onChange={(e) => switchBusiness(e.target.value)}
            className="min-h-10 max-w-[60vw] rounded-lg border border-slate-300 bg-white px-2 text-sm font-semibold"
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
        <button
          type="button"
          onClick={() => void signOut()}
          className="ml-auto flex min-h-10 items-center gap-1 rounded-lg px-2 text-sm text-slate-600 hover:bg-slate-100 lg:hidden"
        >
          <LogOut className="size-4" aria-hidden /> Sign out
        </button>
      </header>

      {!online && (
        <div role="status" className="bg-slate-800 px-4 py-2 text-center text-sm text-white">
          You are offline. Changes cannot be saved until your connection returns.
        </div>
      )}
      {current?.isDemo && (
        <div role="note" className="bg-violet-100 px-4 py-2 text-center text-sm font-medium text-violet-900">
          DEMO WORKSPACE: sample data only, not real business records.
        </div>
      )}

      <main className="mx-auto max-w-6xl px-4 pb-24 pt-6 lg:pb-10">
        <Outlet />
      </main>

      {/* Mobile bottom navigation */}
      {moreOpen && (
        <div className="fixed inset-0 z-20 lg:hidden" role="dialog" aria-modal="true" aria-label="More">
          <button type="button" aria-label="Close menu" className="absolute inset-0 bg-slate-900/40" onClick={() => setMoreOpen(false)} />
          <nav
            aria-label="More"
            className="absolute inset-x-0 bottom-0 rounded-t-2xl bg-white p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-xl"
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
                      cx('flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl text-xs font-medium', isActive ? 'bg-amber-50 text-amber-800' : 'text-slate-700 hover:bg-slate-50')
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
        className="fixed inset-x-0 bottom-0 z-10 flex border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {primary.map((i) => (
          <NavLink
            key={i.to}
            to={i.to}
            end={i.to === '/'}
            className={({ isActive }) =>
              cx(
                'flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-xs font-medium',
                isActive ? 'text-amber-700' : 'text-slate-500',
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
            className={cx('flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-xs font-medium', overflowActive ? 'text-amber-700' : 'text-slate-500')}
          >
            <Menu className="size-5" aria-hidden />
            More
          </button>
        )}
      </nav>
    </div>
  );
}
