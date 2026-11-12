import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { db } from '../../lib/supabase';

type AuthState = {
  session: Session | null;
  loading: boolean;
  /** True after arriving from a password-recovery or invitation link. */
  mustSetPassword: boolean;
  clearMustSetPassword: () => void;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

function arrivedFromInviteOrRecovery() {
  const params = new URLSearchParams(window.location.hash.slice(1) || window.location.search);
  const type = params.get('type');
  return type === 'invite' || type === 'recovery';
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [mustSetPassword, setMustSetPassword] = useState(arrivedFromInviteOrRecovery);

  useEffect(() => {
    const client = db();
    let active = true;
    client.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session);
      setLoading(false);
    });
    const { data: sub } = client.auth.onAuthStateChange((event, next) => {
      if (event === 'PASSWORD_RECOVERY') setMustSetPassword(true);
      if (event === 'SIGNED_OUT') setMustSetPassword(false);
      setSession(next);
      setLoading(false);
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      session,
      loading,
      mustSetPassword,
      clearMustSetPassword: () => setMustSetPassword(false),
      signOut: async () => {
        await db().auth.signOut();
      },
    }),
    [session, loading, mustSetPassword],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
