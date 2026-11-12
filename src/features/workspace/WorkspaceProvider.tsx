import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { db } from '../../lib/supabase';
import { friendlyError } from '../../lib/errors';
import { useAuth } from '../auth/AuthProvider';

export type Membership = {
  memberId: string;
  businessId: string;
  businessName: string;
  isDemo: boolean;
  roleKey: string;
  roleName: string;
};

type WorkspaceState = {
  status: 'loading' | 'ready' | 'error';
  error: string | null;
  isPlatformAdmin: boolean;
  memberships: Membership[];
  current: Membership | null;
  permissions: ReadonlySet<string>;
  can: (permission: string) => boolean;
  switchBusiness: (businessId: string) => void;
  reload: () => void;
};

const WorkspaceContext = createContext<WorkspaceState | null>(null);
const STORAGE_KEY = 'nirman.currentBusiness';

function readStoredBusiness() {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const [status, setStatus] = useState<WorkspaceState['status']>('loading');
  const [error, setError] = useState<string | null>(null);
  const [isPlatformAdmin, setIsPlatformAdmin] = useState(false);
  const [memberships, setMemberships] = useState<Membership[]>([]);
  const [currentId, setCurrentId] = useState<string | null>(readStoredBusiness);
  const [permissions, setPermissions] = useState<ReadonlySet<string>>(new Set());
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    (async () => {
      setStatus('loading');
      try {
        const client = db();
        // Activates any pending invitations for this user (audited server-side).
        const accepted = await client.rpc('accept_invitations');
        if (accepted.error) throw accepted.error;

        const [admin, rows] = await Promise.all([
          client.rpc('am_i_platform_admin'),
          client
            .from('business_members')
            .select('id, status, business_id, businesses(name, is_demo), roles(key, name)')
            .eq('user_id', userId)
            .eq('status', 'active'),
        ]);
        if (admin.error) throw admin.error;
        if (rows.error) throw rows.error;

        const list: Membership[] = (rows.data ?? []).flatMap((r) =>
          r.businesses && r.roles
            ? [
                {
                  memberId: r.id,
                  businessId: r.business_id,
                  businessName: r.businesses.name,
                  isDemo: r.businesses.is_demo,
                  roleKey: r.roles.key,
                  roleName: r.roles.name,
                },
              ]
            : [],
        );
        list.sort((a, b) => a.businessName.localeCompare(b.businessName));
        if (cancelled) return;
        setIsPlatformAdmin(admin.data === true);
        setMemberships(list);
        setCurrentId((prev) => (list.some((m) => m.businessId === prev) ? prev : (list[0]?.businessId ?? null)));
        setError(null);
        setStatus('ready');
      } catch (e) {
        if (cancelled) return;
        setError(friendlyError(e));
        setStatus('error');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [userId, version]);

  const current = memberships.find((m) => m.businessId === currentId) ?? null;

  useEffect(() => {
    if (!current) {
      setPermissions(new Set());
      return;
    }
    let cancelled = false;
    db()
      .rpc('my_permissions', { p_business_id: current.businessId })
      .then(({ data, error: err }) => {
        if (cancelled) return;
        if (err) {
          setError(friendlyError(err));
          setStatus('error');
          return;
        }
        setPermissions(new Set(data ?? []));
      });
    try {
      localStorage.setItem(STORAGE_KEY, current.businessId);
    } catch {
      /* storage unavailable: selection just won't persist */
    }
    return () => {
      cancelled = true;
    };
  }, [current, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);

  const value = useMemo<WorkspaceState>(
    () => ({
      status,
      error,
      isPlatformAdmin,
      memberships,
      current,
      permissions,
      can: (p) => permissions.has(p),
      switchBusiness: setCurrentId,
      reload,
    }),
    [status, error, isPlatformAdmin, memberships, current, permissions, reload],
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used inside WorkspaceProvider');
  return ctx;
}
