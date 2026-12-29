import type { UserSettings } from '@/types';

const TYPE_TO_SETTING: Record<string, keyof UserSettings['notifications']> = {
  like: 'likes',
  comment: 'comments',
  follow: 'follows',
  repost: 'reposts',
  mention: 'mentions',
  message: 'messages',
};

export function isNotificationEnabled(type: string, settings: UserSettings | null): boolean {
  if (type === 'system') return settings?.privacy.showActivity !== false;
  const key = TYPE_TO_SETTING[type];
  if (!key || !settings) return true;
  return settings.notifications[key] !== false;
}
