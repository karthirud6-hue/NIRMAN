import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { Alert, Button, FullPageSpinner } from '../../components/ui';
import { useAuth } from '../auth/AuthProvider';
import { useWorkspace } from './WorkspaceProvider';

/** Redirects to /login when there is no session. */
export function RequireAuth() {
  const { session, loading, mustSetPassword } = useAuth();
  const location = useLocation();
  if (loading) return <FullPageSpinner />;
  if (!session) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (mustSetPassword) return <Navigate to="/set-password" replace />;
  return <Outlet />;
}

/** Waits for the workspace and blocks users with no active membership. */
export function WorkspaceGate() {
  const { status, error, memberships, isPlatformAdmin, reload } = useWorkspace();
  const { signOut, session } = useAuth();
  if (status === 'loading') return <FullPageSpinner />;
  if (status === 'error') {
    return (
      <CenteredMessage>
        <Alert tone="error">{error}</Alert>
        <Button variant="secondary" onClick={reload}>
          Try again
        </Button>
      </CenteredMessage>
    );
  }
  if (memberships.length === 0 && !isPlatformAdmin) {
    return (
      <CenteredMessage>
        <h1 className="text-lg font-semibold">No business access</h1>
        <p className="text-sm text-slate-600">
          {session?.user.email} is not an active member of any business. If you were invited, ask the CEO to check your
          invitation. If your access was removed, contact the CEO.
        </p>
        <Button variant="secondary" onClick={() => void signOut()}>
          Sign out
        </Button>
      </CenteredMessage>
    );
  }
  return <Outlet />;
}

function CenteredMessage({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-dvh items-center justify-center px-4">
      <div className="w-full max-w-md space-y-4 text-center">{children}</div>
    </main>
  );
}

export function Unauthorized() {
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <ShieldAlert className="mx-auto size-10 text-slate-400" aria-hidden />
      <h1 className="mt-3 text-lg font-semibold">You don't have access to this page</h1>
      <p className="mt-1 text-sm text-slate-600">Ask the CEO if you need this permission.</p>
    </div>
  );
}

/**
 * UI-level gate only. The database independently enforces every permission;
 * this just avoids showing screens the user cannot use.
 */
export function RequirePermission({ anyOf, children }: { anyOf: string[]; children: ReactNode }) {
  const { can } = useWorkspace();
  return anyOf.some(can) ? <>{children}</> : <Unauthorized />;
}

export function RequirePlatformAdmin({ children }: { children: ReactNode }) {
  const { isPlatformAdmin } = useWorkspace();
  return isPlatformAdmin ? <>{children}</> : <Unauthorized />;
}

/** Sends platform admins without any business membership to /admin. */
export function HomeRedirect({ children }: { children: ReactNode }) {
  const { current, isPlatformAdmin } = useWorkspace();
  if (!current && isPlatformAdmin) return <Navigate to="/admin" replace />;
  return <>{children}</>;
}
