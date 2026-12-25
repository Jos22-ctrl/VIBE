import type { Notification } from '@/types';
import { getDb, updateDb } from '@/lib/db';
import { emitRefresh } from '@/hooks/useAppData';
import { nowIso, uid } from '@/lib/utils';
import { hasSupabase, requireSupabase } from '@/lib/supabase';

function rowToNotification(r: any): Notification {
  return { id: r.id, userId: r.user_id, actorId: r.actor_id || undefined, type: r.type, postId: r.post_id || undefined, commentId: r.comment_id || undefined, conversationId: r.conversation_id || undefined, message: r.message || '', createdAt: r.created_at, read: !!r.read };
}

export async function listNotifications(userId: string): Promise<Notification[]> {
  if (!hasSupabase()) return getDb().notifications.filter((n) => n.userId === userId).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
  const sb = requireSupabase();
  const { data, error } = await sb.from('notifications').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(100);
  if (error) throw error;
  return (data || []).map(rowToNotification);
}

export async function markNotificationRead(userId: string, id: string) {
  if (!hasSupabase()) { updateDb((d) => { const n = d.notifications.find((x) => x.id === id && x.userId === userId); if (n) n.read = true; }); emitRefresh(); return; }
  const sb = requireSupabase();
  const { error } = await sb.from('notifications').update({ read: true }).eq('id', id).eq('user_id', userId);
  if (error) throw error;
  emitRefresh();
}

export async function markAllNotificationsRead(userId: string) {
  if (!hasSupabase()) { updateDb((d) => { d.notifications.forEach((n) => { if (n.userId === userId) n.read = true; }); }); emitRefresh(); return; }
  const sb = requireSupabase();
  const { error } = await sb.from('notifications').update({ read: true }).eq('user_id', userId).eq('read', false);
  if (error) throw error;
  emitRefresh();
}

export async function unreadNotificationsCount(userId: string): Promise<number> {
  if (!hasSupabase()) return getDb().notifications.filter((n) => n.userId === userId && !n.read).length;
  const sb = requireSupabase();
  const { count, error } = await sb.from('notifications').select('*', { count: 'exact', head: true }).eq('user_id', userId).eq('read', false);
  if (error) throw error;
  return count || 0;
}

export function subscribeToNotifications(userId: string, onChange: () => void) {
  if (!hasSupabase()) return () => {};
  const sb = requireSupabase();
  const channel = sb.channel(`notifications:${userId}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` }, () => onChange())
    .subscribe();
  return () => { void sb.removeChannel(channel); };
}
