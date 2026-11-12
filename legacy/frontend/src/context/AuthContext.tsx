import React, { createContext, useContext, useState, useEffect } from 'react';
import { User, UserRole } from '../types';
import { api, setAuthToken, removeAuthToken, getAuthToken } from '../api';

interface AuthContextType {
  user: User | null;
  role: UserRole;
  token: string | null;
  isLoading: boolean;
  login: (email: string, pass: string) => Promise<void>;
  logout: () => void;
  switchRoleQuick: (role: UserRole) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setTokenState] = useState<string | null>(getAuthToken());
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    async function loadUser() {
      const storedToken = getAuthToken();
      if (!storedToken) {
        // Auto-login as Owner by default for development/eval
        try {
          const res = await api.login({ username: 'owner@shreeramconstructions.in', password: 'Owner@2026!' });
          setAuthToken(res.access_token);
          setTokenState(res.access_token);
          setUser(res.user);
        } catch (e) {
          console.error("Auto login failed", e);
        } finally {
          setIsLoading(false);
        }
        return;
      }

      try {
        const u = await api.getMe();
        setUser(u);
      } catch (err) {
        removeAuthToken();
        setTokenState(null);
        setUser(null);
      } finally {
        setIsLoading(false);
      }
    }
    loadUser();
  }, []);

  const login = async (email: string, pass: string) => {
    setIsLoading(true);
    try {
      const res = await api.login({ username: email, password: pass });
      setAuthToken(res.access_token);
      setTokenState(res.access_token);
      setUser(res.user);
    } finally {
      setIsLoading(false);
    }
  };

  const logout = () => {
    removeAuthToken();
    setTokenState(null);
    setUser(null);
  };

  const switchRoleQuick = async (newRole: UserRole) => {
    const roleMap: Record<UserRole, { email: string; pass: string }> = {
      owner: { email: 'owner@shreeramconstructions.in', pass: 'Owner@2026!' },
      engineer: { email: 'engineer@shreeramconstructions.in', pass: 'Engineer@2026!' },
      supervisor: { email: 'supervisor@shreeramconstructions.in', pass: 'Supervisor@2026!' },
      accounts: { email: 'accounts@shreeramconstructions.in', pass: 'Accounts@2026!' },
    };
    const cred = roleMap[newRole];
    if (cred) {
      await login(cred.email, cred.pass);
    }
  };

  const role: UserRole = user?.role || 'owner';

  return (
    <AuthContext.Provider value={{ user, role, token, isLoading, login, logout, switchRoleQuick }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};
