import type { User } from '@/types';
import { getDb, updateDb } from '@/lib/db';
import { nowIso } from '@/lib/utils';
import { createNotification } from './notifications';

export function getUserByHandle(handle: string): User | undefined {
  const h = handle.replace(/^@/, '').toLowerCase();
  return getDb().users.find((u) => u.handle.toLowerCase() === h);
}

export function getUserById(id: string): User | undefined {
  return getDb().users.find((u) => u.id === id);
}

export function searchUsers(query: string): User[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return getDb().users.filter((u) =>
    u.name.toLowerCase().includes(q) || u.handle.toLowerCase().includes(q) || u.bio.toLowerCase().includes(q)
  );
}

export function isFollowing(followerId: string, followingId: string): boolean {
  return getDb().follows.some((f) => f.followerId === followerId && f.followingId === followingId && f.status === 'active');
}

export function followCounts(userId: string) {
  const db = getDb();
  return {
    followers: db.follows.filter((f) => f.followingId === userId && f.status === 'active').length,
    following: db.follows.filter((f) => f.followerId === userId && f.status === 'active').length,
  };
}

export function toggleFollow(followerId: string, followingId: string) {
  if (followerId === followingId) return { following: false };
  const db = getDb();
  const existing = db.follows.find((f) => f.followerId === followerId && f.followingId === followingId);
  if (existing) {
    updateDb((d) => { d.follows = d.follows.filter((f) => !(f.followerId === followerId && f.followingId === followingId)); });
    return { following: false };
  }
  updateDb((d) => { d.follows.push({ followerId, followingId, createdAt: nowIso(), status: 'active' }); });
  createNotification({ userId: followingId, actorId: followerId, type: 'follow', message: 'empezó a seguirte' });
  return { following: true };
}

export function updateProfile(userId: string, data: Partial<Pick<User, 'name' | 'bio' | 'location' | 'website' | 'avatar' | 'cover' | 'isPrivate'>>) {
  updateDb((d) => {
    const u = d.users.find((x) => x.id === userId);
    if (!u) return;
    if (typeof data.name === 'string') u.name = data.name.trim().slice(0, 50);
    if (typeof data.bio === 'string') u.bio = data.bio.trim().slice(0, 160);
    if (typeof data.location === 'string') u.location = data.location.trim().slice(0, 40);
    if (typeof data.website === 'string') u.website = data.website.trim().slice(0, 100);
    if (typeof data.avatar === 'string' && data.avatar) u.avatar = data.avatar;
    if (typeof data.cover === 'string' && data.cover) u.cover = data.cover;
    if (typeof data.isPrivate === 'boolean') {
      u.isPrivate = data.isPrivate;
      const s = d.settings.find((x) => x.userId === userId);
      if (s) s.privacy.privateProfile = data.isPrivate;
    }
  });
}

export function listUsers(): User[] {
  return getDb().users;
}
