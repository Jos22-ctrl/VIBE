import type { User } from '@/types';
import { getDb, updateDb } from '@/lib/db';
import { emitRefresh } from '@/hooks/useAppData';
import { nowIso } from '@/lib/utils';
import { hasSupabase, requireSupabase } from '@/lib/supabase';
import { uploadMedia } from '@/lib/storage';

const SYDIA_ID = '00000000-0000-0000-0000-000000000001';
const PROFILE_COLS = 'id,name,handle,bio,avatar,cover,location,website,joined_at,kind,bot_badge,verified,is_private,is_adult,under_review';

function profileRowToUser(p: any): User {
  return {
    id: p.id,
    name: p.name || '',
    handle: p.handle || '',
    // email intentionally omitted
    bio: p.bio || '',
    avatar: p.avatar || '',
    cover: p.cover || '',
    location: p.location ?? undefined,
    website: p.website ?? undefined,
    joinedAt: p.joined_at ?? p.joinedAt ?? nowIso(),
    kind: p.kind ?? 'person',
    botBadge: p.bot_badge ?? undefined,
    verified: !!p.verified,
    isPrivate: !!p.is_private,
    isAdult: !!p.is_adult,
    underReview: !!p.under_review,
  };
}

function requireId(id?: string) {
  if (!id) throw new Error('Sesión no válida.');
  return id;
}

export async function getUserByHandle(handle: string): Promise<User | null> {
  const h = handle.replace(/^@/, '').toLowerCase();
  if (!h) return null;
  if (!hasSupabase()) return getDb().users.find((u) => u.handle.toLowerCase() === h) ?? null;
  const sb = requireSupabase();
  const { data, error } = await sb.from('profiles').select(PROFILE_COLS).ilike('handle', h).maybeSingle();
  if (error) throw error;
  return data ? profileRowToUser(data) : null;
}

export async function getUserById(id: string): Promise<User | null> {
  if (!id) return null;
  if (!hasSupabase()) return getDb().users.find((u) => u.id === id) ?? null;
  const sb = requireSupabase();
  const { data, error } = await sb.from('profiles').select(PROFILE_COLS).eq('id', id).maybeSingle();
  if (error) throw error;
  return data ? profileRowToUser(data) : null;
}

export async function listSuggestedUsers(currentUserId?: string): Promise<User[]> {
  if (!hasSupabase()) return getDb().users.filter((u) => u.id !== currentUserId).slice(0, 8);
  const sb = requireSupabase();
  let q = sb.from('profiles').select(PROFILE_COLS).order('joined_at', { ascending: false }).limit(10);
  if (currentUserId) q = q.neq('id', currentUserId);
  const { data, error } = await q;
  if (error) throw error;
  return (data || []).map(profileRowToUser).filter((u) => u.id !== SYDIA_ID).slice(0, 8);
}

export async function searchUsers(query: string): Promise<User[]> {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  if (!hasSupabase()) {
    return getDb().users.filter((u) => u.name.toLowerCase().includes(q) || u.handle.toLowerCase().includes(q) || u.bio.toLowerCase().includes(q));
  }
  const sb = requireSupabase();
  const pattern = `%${q}%`;
  const { data, error } = await sb.from('profiles').select(PROFILE_COLS).or(`handle.ilike.${pattern},name.ilike.${pattern},bio.ilike.${pattern}`).limit(30);
  if (error) throw error;
  return (data || []).map(profileRowToUser);
}

export async function isFollowing(followerId: string, followingId: string): Promise<boolean> {
  if (!followerId || !followingId) return false;
  if (!hasSupabase()) return getDb().follows.some((f) => f.followerId === followerId && f.followingId === followingId && f.status === 'active');
  const sb = requireSupabase();
  const { data, error } = await sb.from('follows').select('follower_id').eq('follower_id', followerId).eq('following_id', followingId).eq('status', 'active').maybeSingle();
  if (error) throw error;
  return !!data;
}

export async function followCounts(userId: string): Promise<{ followers: number; following: number }> {
  if (!userId) return { followers: 0, following: 0 };
  if (!hasSupabase()) {
    const db = getDb();
    return { followers: db.follows.filter((f) => f.followingId === userId && f.status === 'active').length, following: db.follows.filter((f) => f.followerId === userId && f.status === 'active').length };
  }
  const sb = requireSupabase();
  const [followersRes, followingRes] = await Promise.all([
    sb.from('follows').select('*', { count: 'exact', head: true }).eq('following_id', userId).eq('status', 'active'),
    sb.from('follows').select('*', { count: 'exact', head: true }).eq('follower_id', userId).eq('status', 'active'),
  ]);
  if (followersRes.error) throw followersRes.error;
  if (followingRes.error) throw followingRes.error;
  return { followers: followersRes.count || 0, following: followingRes.count || 0 };
}

export async function toggleFollow(followerId: string, followingId: string): Promise<{ following: boolean; pending: boolean }> {
  requireId(followerId);
  if (followerId === followingId) return { following: false, pending: false };
  if (!hasSupabase()) {
    const db = getDb();
    const existing = db.follows.find((f) => f.followerId === followerId && f.followingId === followingId);
    if (existing) {
      updateDb((d) => { d.follows = d.follows.filter((f) => !(f.followerId === followerId && f.followingId === followingId)); });
      emitRefresh(); return { following: false, pending: false };
    }
    updateDb((d) => { d.follows.push({ followerId, followingId, createdAt: nowIso(), status: 'active' }); });
    emitRefresh(); return { following: true, pending: false };
  }
  const sb = requireSupabase();
  const { data: existing, error: exErr } = await sb.from('follows').select('follower_id,status').eq('follower_id', followerId).eq('following_id', followingId).maybeSingle();
  if (exErr) throw exErr;
  if (existing) {
    const { error } = await sb.from('follows').delete().eq('follower_id', followerId).eq('following_id', followingId);
    if (error) throw error;
    emitRefresh();
    return { following: false, pending: false };
  }
  const { data, error } = await sb.from('follows').insert({ follower_id: followerId, following_id: followingId }).select('status').single();
  if (error) throw error;
  emitRefresh();
  const pending = data?.status === 'pending';
  return { following: !pending, pending };
}

export async function approveFollowRequest(followerId: string) {
  if (!hasSupabase()) return;
  const sb = requireSupabase();
  const { error } = await sb.rpc('approve_follow', { follower: followerId });
  if (error) {
    const m = (error.message || '').toLowerCase();
    const missing = error.code === 'PGRST202' || (m.includes('function') && m.includes('approve_follow') && m.includes('does not exist'));
    if (!missing) throw error;
    const { error: e2 } = await sb.from('follows').update({ status: 'active' }).eq('follower_id', followerId).eq('following_id', (await sb.auth.getUser()).data.user?.id || '');
    if (e2) throw e2;
  }
  emitRefresh();
}
export async function rejectFollowRequest(followerId: string) {
  if (!hasSupabase()) return;
  const sb = requireSupabase();
  const { error } = await sb.rpc('reject_follow', { follower: followerId });
  if (error) {
    const m = (error.message || '').toLowerCase();
    const missing = error.code === 'PGRST202' || (m.includes('function') && m.includes('reject_follow') && m.includes('does not exist'));
    if (!missing) throw error;
    const myId = (await sb.auth.getUser()).data.user?.id || '';
    const { error: e2 } = await sb.from('follows').delete().eq('follower_id', followerId).eq('following_id', myId).eq('status', 'pending');
    if (e2) throw e2;
  }
  emitRefresh();
}

export async function updateProfile(userId: string, updates: Partial<Pick<User, 'name' | 'bio' | 'location' | 'website' | 'avatar' | 'cover' | 'isPrivate' | 'handle'>>) {
  requireId(userId);
  if (updates.handle !== undefined) {
    const clean = updates.handle.trim().replace(/^@/, '').toLowerCase();
    if (!/^[a-z0-9_]{3,20}$/.test(clean)) throw new Error('El usuario debe tener 3-20 caracteres (letras, números o _).');
    updates = { ...updates, handle: clean };
  }
  if (!hasSupabase()) {
    updateDb((d) => {
      const u = d.users.find((x) => x.id === userId);
      if (!u) return;
      if (updates.handle && d.users.some((x) => x.id !== userId && x.handle.toLowerCase() === updates.handle!.toLowerCase())) {
        throw new Error('Ese nombre de usuario ya está en uso.');
      }
      Object.assign(u, updates);
      if (typeof updates.isPrivate === 'boolean') {
        const s = d.settings.find((x) => x.userId === userId);
        if (s) s.privacy.privateProfile = updates.isPrivate;
      }
    });
    emitRefresh();
    return;
  }
  const sb = requireSupabase();
  const payload: any = {};
  if (updates.name !== undefined) payload.name = updates.name;
  if (updates.bio !== undefined) payload.bio = updates.bio;
  if (updates.location !== undefined) payload.location = updates.location;
  if (updates.website !== undefined) payload.website = updates.website;
  if (updates.avatar !== undefined) payload.avatar = updates.avatar;
  if (updates.cover !== undefined) payload.cover = updates.cover;
  if (updates.isPrivate !== undefined) payload.is_private = updates.isPrivate;
  if (updates.handle !== undefined) payload.handle = updates.handle;
  const { error } = await sb.from('profiles').update(payload).eq('id', userId);
  if (error) {
    const m = (error.message || '').toLowerCase();
    if (m.includes('duplicate') || m.includes('unique') || error.code === '23505') throw new Error('Ese nombre de usuario ya está en uso.');
    throw error;
  }
  emitRefresh();
}

export async function uploadProfileImage(userId: string, file: File, kind: 'avatar' | 'cover'): Promise<string> {
  if (!hasSupabase()) {
    const { fileToDataUrl } = await import('@/lib/utils');
    return fileToDataUrl(file);
  }
  return uploadMedia(file, userId, kind === 'avatar' ? 'avatars' : 'covers');
}

export function getSydiaId() { return SYDIA_ID; }

