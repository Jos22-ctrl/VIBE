import type { Conversation, Message, User } from '@/types';
import { getDb, updateDb } from '@/lib/db';
import { emitRefresh } from '@/hooks/useAppData';
import { hasSupabase, requireSupabase } from '@/lib/supabase';
import { nowIso, uid } from '@/lib/utils';
import { uploadMedia } from '@/lib/storage';

function rowToConversation(r: any, participantIds: string[] = []): Conversation {
  return { id: r.id, participantIds, isBot: !!r.is_bot, createdAt: r.created_at, updatedAt: r.updated_at };
}
function rowToMessage(r: any): Message {
  return { id: r.id, conversationId: r.conversation_id, senderId: r.sender_id, content: r.content || '', createdAt: r.created_at, imageUrl: r.image_url || undefined, readBy: Array.isArray(r.read_by) ? r.read_by : [] };
}
function profileToUser(p: any): User {
  return { id: p.id, name: p.name || '', handle: p.handle || '', bio: p.bio || '', avatar: p.avatar || '', cover: p.cover || '', location: p.location || undefined, website: p.website || undefined, joinedAt: p.joined_at || nowIso(), kind: p.kind || 'person', botBadge: p.bot_badge || undefined, verified: !!p.verified, isPrivate: !!p.is_private };
}

export async function listConversations(userId: string): Promise<Conversation[]> {
  if (!hasSupabase()) return getDb().conversations.filter((c) => c.participantIds.includes(userId)).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));
  const sb = requireSupabase();
  const { data: parts, error } = await sb.from('conversation_participants').select('conversation_id').eq('user_id', userId);
  if (error) throw error;
  const ids = (parts || []).map((p: any) => p.conversation_id);
  if (ids.length === 0) return [];
  const { data: convs, error: cErr } = await sb.from('conversations').select('*').in('id', ids).order('updated_at', { ascending: false });
  if (cErr) throw cErr;
  const { data: allParts, error: pErr } = await sb.from('conversation_participants').select('conversation_id,user_id').in('conversation_id', ids);
  if (pErr) throw pErr;
  const map = new Map<string, string[]>();
  for (const p of allParts || []) { const arr = map.get(p.conversation_id) || []; arr.push(p.user_id); map.set(p.conversation_id, arr); }
  return (convs || []).map((c: any) => rowToConversation(c, map.get(c.id) || []));
}

export async function getConversation(id: string): Promise<Conversation | null> {
  if (!hasSupabase()) return getDb().conversations.find((c) => c.id === id) ?? null;
  const sb = requireSupabase();
  const { data, error } = await sb.from('conversations').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const { data: parts, error: pErr } = await sb.from('conversation_participants').select('user_id').eq('conversation_id', id);
  if (pErr) throw pErr;
  return rowToConversation(data, (parts || []).map((p: any) => p.user_id));
}

export async function getConversationMessages(conversationId: string): Promise<Message[]> {
  if (!hasSupabase()) return getDb().messages.filter((m) => m.conversationId === conversationId).sort((a,b)=>a.createdAt.localeCompare(b.createdAt));
  const sb = requireSupabase();
  const { data, error } = await sb.from('messages').select('*').eq('conversation_id', conversationId).order('created_at', { ascending: true });
  if (error) throw error;
  return (data || []).map(rowToMessage);
}

export async function getOtherParticipant(conversation: Conversation, userId: string): Promise<User | null> {
  const otherId = conversation.participantIds.find((id) => id !== userId);
  if (!otherId) return null;
  if (!hasSupabase()) return getDb().users.find((u) => u.id === otherId) ?? null;
  const sb = requireSupabase();
  const { data, error } = await sb.from('profiles').select('id,name,handle,bio,avatar,cover,location,website,joined_at,kind,bot_badge,verified,is_private').eq('id', otherId).maybeSingle();
  if (error) throw error;
  return data ? profileToUser(data) : null;
}

export async function getOrCreateConversation(userA: string, userB: string): Promise<Conversation> {
  if (!hasSupabase()) {
    const db = getDb();
    const existing = db.conversations.find((c) => c.participantIds.length === 2 && c.participantIds.includes(userA) && c.participantIds.includes(userB));
    if (existing) return existing;
    const conv: Conversation = { id: uid('c'), participantIds: [userA, userB], createdAt: nowIso(), updatedAt: nowIso(), isBot: userA === 'u_sydia' || userB === 'u_sydia' };
    updateDb((d) => { d.conversations.push(conv); }); emitRefresh(); return conv;
  }
  const sb = requireSupabase();
  // find existing shared conversation
  const { data: myParts, error: e1 } = await sb.from('conversation_participants').select('conversation_id').eq('user_id', userA);
  if (e1) throw e1;
  const ids = (myParts || []).map((p: any) => p.conversation_id);
  if (ids.length) {
    const { data: otherParts, error: e2 } = await sb.from('conversation_participants').select('conversation_id').eq('user_id', userB).in('conversation_id', ids);
    if (e2) throw e2;
    const shared = (otherParts || [])[0]?.conversation_id;
    if (shared) {
      const conv = await getConversation(shared);
      if (conv) return conv;
    }
  }
  const { data: conv, error: cErr } = await sb.from('conversations').insert({ is_bot: userA === '00000000-0000-0000-0000-000000000001' || userB === '00000000-0000-0000-0000-000000000001' }).select('*').single();
  if (cErr) throw cErr;
  const { error: pErr } = await sb.from('conversation_participants').insert([{ conversation_id: conv.id, user_id: userA }, { conversation_id: conv.id, user_id: userB }]);
  if (pErr) throw pErr;
  emitRefresh();
  return { id: conv.id, participantIds: [userA, userB], createdAt: conv.created_at, updatedAt: conv.updated_at, isBot: !!conv.is_bot };
}

export async function sendMessage(conversationId: string, senderId: string, content: string, imageFileOrUrl?: File | string | null) {
  const clean = content.trim();
  if (!clean && !imageFileOrUrl) throw new Error('Mensaje vacío.');
  if (!hasSupabase()) {
    const msg: Message = { id: uid('m'), conversationId, senderId, content: clean || 'Imagen', createdAt: nowIso(), imageUrl: typeof imageFileOrUrl === 'string' ? imageFileOrUrl : undefined, readBy: [senderId] };
    updateDb((d) => { d.messages.push(msg); const c = d.conversations.find((x) => x.id === conversationId); if (c) c.updatedAt = msg.createdAt; });
    emitRefresh(); return msg;
  }
  const sb = requireSupabase();
  let imageUrl: string | undefined;
  if (imageFileOrUrl instanceof File) {
    imageUrl = await uploadMedia(imageFileOrUrl, senderId, 'messages');
  } else if (typeof imageFileOrUrl === 'string') {
    imageUrl = imageFileOrUrl;
  }
  const { data, error } = await sb.from('messages').insert({ conversation_id: conversationId, sender_id: senderId, content: clean || (imageUrl ? 'Imagen' : ''), image_url: imageUrl || null, read_by: [senderId] }).select('*').single();
  if (error) throw error;
  await sb.from('conversations').update({ updated_at: nowIso() }).eq('id', conversationId);
  emitRefresh();
  return rowToMessage(data);
}

export async function markConversationRead(conversationId: string, userId: string) {
  if (!hasSupabase()) {
    updateDb((d) => { d.messages.forEach((m) => { if (m.conversationId === conversationId && !m.readBy.includes(userId)) m.readBy.push(userId); }); });
    emitRefresh(); return;
  }
  const sb = requireSupabase();
  // fetch unread and append userId (simple approach)
  const { data: msgs, error } = await sb.from('messages').select('id,read_by').eq('conversation_id', conversationId);
  if (error) throw error;
  const toUpdate = (msgs || []).filter((m: any) => !(m.read_by || []).includes(userId));
  for (const m of toUpdate) {
    const readBy = Array.from(new Set([...(m.read_by || []), userId]));
    await sb.from('messages').update({ read_by: readBy }).eq('id', m.id);
  }
  if (toUpdate.length) emitRefresh();
}

export function subscribeToConversationMessages(conversationId: string, onChange: () => void) {
  if (!hasSupabase()) return () => {};
  const sb = requireSupabase();
  const channel = sb.channel(`messages:${conversationId}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'messages', filter: `conversation_id=eq.${conversationId}` }, () => onChange())
    .subscribe();
  return () => { void sb.removeChannel(channel); };
}

export function subscribeToUserMessages(userId: string, onChange: () => void) {
  // Simple fallback subscription: listen to all message inserts; UI filters. (RLS limits rows)
  if (!hasSupabase()) return () => {};
  const sb = requireSupabase();
  const channel = sb.channel(`user-messages:${userId}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, () => onChange())
    .subscribe();
  return () => { void sb.removeChannel(channel); };
}
