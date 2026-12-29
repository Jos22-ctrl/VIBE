import type { UserSettings } from '@/types';
import { getDb, updateDb } from '@/lib/db';
import { emitRefresh } from '@/hooks/useAppData';
import { hasSupabase, requireSupabase } from '@/lib/supabase';

const defaultsFor = (userId: string): UserSettings => ({
  userId,
  appearance: { theme: 'dark', accent: '#FFFFFF', fontSize: 'md' },
  notifications: { likes: true, comments: true, follows: true, reposts: true, mentions: true, messages: true },
  privacy: { privateProfile: false, allowMessagesFrom: 'everyone', showActivity: true },
  content: { sensitiveFilter: true, mutedWords: [], isAdult: false, underReview: false },
});

function mergeSettings(userId: string, data: any): UserSettings {
  const d = defaultsFor(userId);
  return {
    userId,
    appearance: { ...d.appearance, ...(data?.appearance || {}) },
    notifications: { ...d.notifications, ...(data?.notifications || {}) },
    privacy: { ...d.privacy, ...(data?.privacy || {}) },
    content: { ...d.content, ...(data?.content || {}) },
  };
}

export async function getSettings(userId: string): Promise<UserSettings> {
  if (!hasSupabase()) {
    const db = getDb();
    const found = db.settings.find((s) => s.userId === userId);
    if (found) return mergeSettings(userId, found);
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
  return mergeSettings(userId, data);
}

export async function updateSettings(userId: string, patch: Partial<UserSettings>): Promise<UserSettings> {
  if (!hasSupabase()) {
    updateDb((d) => {
      let s = d.settings.find((x) => x.userId === userId);
      if (!s) { s = defaultsFor(userId); d.settings.push(s); }
      if (patch.appearance) s.appearance = { ...s.appearance, ...patch.appearance };
      if (patch.notifications) s.notifications = { ...s.notifications, ...patch.notifications };
      if (patch.privacy) s.privacy = { ...s.privacy, ...patch.privacy };
      if (patch.content) {
        const { isAdult: _a, underReview: _u, ...safeContent } = patch.content;
        s.content = { ...s.content, ...safeContent };
      }
      const u = d.users.find((x) => x.id === userId);
      if (u) {
        if (patch.privacy) u.isPrivate = !!s.privacy.privateProfile;
        if (patch.content && (patch.content.isAdult || patch.content.underReview)) {
          u.isAdult = !!s.content.isAdult;
          u.underReview = !!s.content.underReview;
        }
      }
    });
    emitRefresh();
    return getSettings(userId);
  }
  const current = await getSettings(userId);
  const { isAdult: _a, underReview: _u, ...safeContentPatch } = patch.content || {};
  const merged = {
    appearance: { ...current.appearance, ...(patch.appearance || {}) },
    notifications: { ...current.notifications, ...(patch.notifications || {}) },
    privacy: { ...current.privacy, ...(patch.privacy || {}) },
    content: { ...current.content, ...safeContentPatch },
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

// Called only after the user explicitly confirms the +18 / under-review warning in Composer.
export async function confirmAdultContent(userId: string): Promise<UserSettings> {
  if (!hasSupabase()) {
    updateDb((d) => {
      let s = d.settings.find((x) => x.userId === userId);
      if (!s) { s = defaultsFor(userId); d.settings.push(s); }
      s.content = { ...s.content, isAdult: true, underReview: true };
      const u = d.users.find((x) => x.id === userId);
      if (u) { u.isAdult = true; u.underReview = true; }
    });
    emitRefresh();
    return getSettings(userId);
  }
  const sb = requireSupabase();
  const { error } = await sb.rpc('confirm_sensitive_account');
  if (error) {
    const m = (error.message || '').toLowerCase();
    const missing = error.code === 'PGRST202' || (m.includes('function') && m.includes('confirm_sensitive_account') && m.includes('does not exist'));
    if (!missing) throw error;
    // Fallback until supabase/settings_safety.sql is applied.
    const current = await getSettings(userId);
    return updateSettings(userId, { content: { ...current.content, isAdult: true, underReview: true } });
  }
  emitRefresh();
  return getSettings(userId);
}
