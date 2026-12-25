import type { UserSettings } from '@/types';
import { getDb, updateDb } from '@/lib/db';
import { emitRefresh } from '@/hooks/useAppData';
import { hasSupabase, requireSupabase } from '@/lib/supabase';

const defaultsFor = (userId: string): UserSettings => ({
  userId,
  appearance: { theme: 'dark', accent: '#FFFFFF', fontSize: 'md' },
  notifications: { likes: true, comments: true, follows: true, reposts: true, mentions: true, messages: true },
  privacy: { privateProfile: false, allowMessagesFrom: 'everyone', showActivity: true },
  content: { sensitiveFilter: true, mutedWords: [] },
});

export async function getSettings(userId: string): Promise<UserSettings> {
  if (!hasSupabase()) {
    const db = getDb();
    const found = db.settings.find((s) => s.userId === userId);
    if (found) return found;
    const d = defaultsFor(userId);
    updateDb((x) => { x.settings.push(d); });
    return d;
  }
  const sb = requireSupabase();
  const { data, error } = await sb.from('user_settings').select('*').eq('user_id', userId).maybeSingle();
  if (error) throw error;
  if (!data) {
    const d = defaultsFor(userId);
    const { error: insErr } = await sb.from('user_settings').insert({ user_id: userId, appearance: d.appearance, notifications: d.notifications, privacy: d.privacy, content: d.content });
    if (insErr) throw insErr;
    return d;
  }
  return {
    userId,
    appearance: { ...defaultsFor(userId).appearance, ...(data.appearance || {}) },
    notifications: { ...defaultsFor(userId).notifications, ...(data.notifications || {}) },
    privacy: { ...defaultsFor(userId).privacy, ...(data.privacy || {}) },
    content: { ...defaultsFor(userId).content, ...(data.content || {}) },
  };
}

export async function updateSettings(userId: string, patch: Partial<UserSettings>): Promise<UserSettings> {
  if (!hasSupabase()) {
    updateDb((d) => {
      let s = d.settings.find((x) => x.userId === userId);
      if (!s) { s = defaultsFor(userId); d.settings.push(s); }
      if (patch.appearance) s.appearance = { ...s.appearance, ...patch.appearance };
      if (patch.notifications) s.notifications = { ...s.notifications, ...patch.notifications };
      if (patch.privacy) s.privacy = { ...s.privacy, ...patch.privacy };
      if (patch.content) s.content = { ...s.content, ...patch.content };
      const u = d.users.find((x) => x.id === userId);
      if (u && patch.privacy) u.isPrivate = !!s.privacy.privateProfile;
    });
    emitRefresh();
    return getSettings(userId);
  }
  const current = await getSettings(userId);
  const merged = {
    appearance: { ...current.appearance, ...(patch.appearance || {}) },
    notifications: { ...current.notifications, ...(patch.notifications || {}) },
    privacy: { ...current.privacy, ...(patch.privacy || {}) },
    content: { ...current.content, ...(patch.content || {}) },
  };
  const sb = requireSupabase();
  const { error } = await sb.from('user_settings').upsert({ user_id: userId, ...merged }, { onConflict: 'user_id' });
  if (error) throw error;
  if (patch.privacy && typeof patch.privacy.privateProfile === 'boolean') {
    await sb.from('profiles').update({ is_private: patch.privacy.privateProfile }).eq('id', userId);
  }
  emitRefresh();
  return { userId, ...merged };
}
