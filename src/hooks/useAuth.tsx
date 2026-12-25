import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import type { User, UserSettings } from '@/types';
import { getCurrentUser, login as loginSvc, logout as logoutSvc, register as registerSvc, type AuthResult } from '@/services/auth';
import { getSettings, updateSettings as updateSettingsSvc } from '@/services/settings';

type AuthCtx = {
  user: User | null;
  settings: UserSettings | null;
  refresh: () => void;
  login: (identifier: string, password: string) => Promise<AuthResult>;
  register: (data: { name: string; handle: string; email: string; password: string }) => Promise<AuthResult>;
  logout: () => Promise<void>;
  updateSettings: (patch: Partial<UserSettings>) => void;
};

const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [settings, setSettings] = useState<UserSettings | null>(null);

  const refresh = useCallback(() => {
    void (async () => {
      const u = await getCurrentUser();
      setUser(u);
      setSettings(u ? getSettings(u.id) : null);
    })();
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  useEffect(() => {
    const h = () => refresh();
    window.addEventListener('vibe:auth-changed', h);
    return () => window.removeEventListener('vibe:auth-changed', h);
  }, [refresh]);

  const login = async (identifier: string, password: string) => {
    const r = await loginSvc(identifier, password);
    if (r.ok) { setUser(r.user); setSettings(getSettings(r.user.id)); }
    return r;
  };
  const register = async (data: { name: string; handle: string; email: string; password: string }) => {
    const r = await registerSvc(data);
    if (r.ok) { setUser(r.user); setSettings(getSettings(r.user.id)); }
    return r;
  };
  const logout = async () => { await logoutSvc(); setUser(null); setSettings(null); };
  const updateSettings = (patch: Partial<UserSettings>) => {
    if (!user) return;
    updateSettingsSvc(user.id, patch);
    setSettings(getSettings(user.id));
  };

  return <Ctx.Provider value={{ user, settings, refresh, login, register, logout, updateSettings }}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth must be used within AuthProvider');
  return v;
}
