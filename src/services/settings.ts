import type { UserSettings } from '@/types';
import { getDb, updateDb } from '@/lib/db';

export function getSettings(userId: string): UserSettings {
  const db = getDb();
  const found = db.settings.find((s) => s.userId === userId);
  if (found) return found;
  const defaults: UserSettings = {
    userId,
    appearance: { theme: 'dark', accent: '#3B6FF0', fontSize: 'md' },
    notifications: { likes: true, comments: true, follows: true, reposts: true, mentions: true, messages: true },
    privacy: { privateProfile: false, allowMessagesFrom: 'everyone', showActivity: true },
    content: { sensitiveFilter: true, mutedWords: [] },
  };
  updateDb((d) => { d.settings.push(defaults); });
  return defaults;
}

export function updateSettings(userId: string, patch: Partial<UserSettings>) {
  updateDb((d) => {
    const s = d.settings.find((x) => x.userId === userId);
    if (!s) return;
    if (patch.appearance) s.appearance = { ...s.appearance, ...patch.appearance };
    if (patch.notifications) s.notifications = { ...s.notifications, ...patch.notifications };
    if (patch.privacy) s.privacy = { ...s.privacy, ...patch.privacy };
    if (patch.content) s.content = { ...s.content, ...patch.content };
    // sync private flag
    const u = d.users.find((x) => x.id === userId);
    if (u && patch.privacy?.privateProfile !== undefined) u.isPrivate = patch.privacy.privateProfile;
  });
}
