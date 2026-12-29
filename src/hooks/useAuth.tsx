import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import type { User, UserSettings } from '@/types';
import { getCurrentUser, login as loginSvc, logout as logoutSvc, register as registerSvc, type AuthResult } from '@/services/auth';
import { getSettings, updateSettings as updateSettingsSvc, confirmAdultContent as confirmAdultContentSvc } from '@/services/settings';

type AuthCtx = {
  user: User | null;
  settings: UserSettings | null;
  loading: boolean;
  refresh: () => Promise<void>;
  login: (identifier: string, password: string) => Promise<AuthResult>;
  register: (data: { name: string; handle: string; email: string; password: string }) => Promise<AuthResult>;
  logout: () => Promise<void>;
  updateSettings: (patch: Partial<UserSettings>) => Promise<void>;
  confirmAdultContent: () => Promise<void>;
};

const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const u = await getCurrentUser();
      setUser(u);
      setSettings(u ? await getSettings(u.id) : null);
    } catch (e) {
      console.error('[VIBE] refresh auth error', e);
      setUser(null);
      setSettings(null);
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  // Apply appearance settings globally (dark/light theme + font size).
  useEffect(() => {
    const root = document.documentElement;
    if (settings?.appearance?.theme) root.dataset.theme = settings.appearance.theme;
    if (settings?.appearance?.fontSize) root.dataset.fontSize = settings.appearance.fontSize;
  }, [settings?.appearance?.theme, settings?.appearance?.fontSize]);

  useEffect(() => {
    const h = () => { void refresh(); };
    window.addEventListener('vibe:auth-changed', h);
    return () => window.removeEventListener('vibe:auth-changed', h);
  }, [refresh]);

  const login = async (identifier: string, password: string) => {
    const r = await loginSvc(identifier, password);
    if (r.ok) { setUser(r.user); setSettings(await getSettings(r.user.id)); }
    return r;
  };
  const register = async (data: { name: string; handle: string; email: string; password: string }) => {
    const r = await registerSvc(data);
    if (r.ok) { setUser(r.user); setSettings(await getSettings(r.user.id)); }
    return r;
  };
  const logout = async () => { await logoutSvc(); setUser(null); setSettings(null); };
  const updateSettings = async (patch: Partial<UserSettings>) => {
    if (!user) return;
    const next = await updateSettingsSvc(user.id, patch);
    setSettings(next);
  };
  const confirmAdultContent = async () => {
    if (!user) return;
    const next = await confirmAdultContentSvc(user.id);
    setSettings(next);
  };

  return <Ctx.Provider value={{ user, settings, loading, refresh, login, register, logout, updateSettings, confirmAdultContent }}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth must be used within AuthProvider');
  return v;
}
