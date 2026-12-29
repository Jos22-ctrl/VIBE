import type { Conversation, Message, User } from '@/types';
import { getDb, updateDb } from '@/lib/db';
import { emitRefresh } from '@/hooks/useAppData';
import { hasSupabase, requireSupabase } from '@/lib/supabase';
import { nowIso, uid } from '@/lib/utils';
import { uploadMedia } from '@/lib/storage';
import { getSettings } from '@/services/settings';
import { isFollowing } from '@/services/users';

// Respects the recipient's privacy preference ("Quién puede enviarte mensajes").
export async function canUserMessage(recipientId: string, senderId: string): Promise<boolean> {
  if (!recipientId || !senderId || recipientId === senderId) return true;
  if (!hasSupabase()) {
    const s = await getSettings(recipientId);
    const pref = s.privacy.allowMessagesFrom;
    if (pref === 'none') return false;
    if (pref === 'following') return isFollowing(recipientId, senderId);
    return true;
  }
  const sb = requireSupabase();
  const { data, error } = await sb.rpc('can_send_message', { p_sender: senderId, p_recipient: recipientId });
  if (error) {
    const m = (error.message || '').toLowerCase();
    const missing = error.code === 'PGRST202' || (m.includes('function') && m.includes('can_send_message') && m.includes('does not exist'));
    if (!missing) throw error;
    // Until supabase/settings_safety.sql is applied, enforce for own settings only.
    const { data: auth } = await sb.auth.getUser();
    if (auth.user?.id !== recipientId) return true;
    const s = await getSettings(recipientId);
    if (s.privacy.allowMessagesFrom === 'none') return false;
    if (s.privacy.allowMessagesFrom === 'following') return isFollowing(recipientId, senderId);
    return true;
  }
  return !!data;
}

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
  const { data: convs, error: cErr } = await sb.from('conversations').select('id,is_bot,created_at,updated_at').in('id', ids).order('updated_at', { ascending: false });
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
  const { data, error } = await sb.from('conversations').select('id,is_bot,created_at,updated_at').eq('id', id).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const { data: parts, error: pErr } = await sb.from('conversation_participants').select('user_id').eq('conversation_id', id);
  if (pErr) throw pErr;
  return rowToConversation(data, (parts || []).map((p: any) => p.user_id));
}

export async function getConversationMessages(conversationId: string): Promise<Message[]> {
  if (!hasSupabase()) return getDb().messages.filter((m) => m.conversationId === conversationId).sort((a,b)=>a.createdAt.localeCompare(b.createdAt));
  const sb = requireSupabase();
  const { data, error } = await sb.from('messages').select('id,conversation_id,sender_id,content,image_url,created_at,read_by').eq('conversation_id', conversationId).order('created_at', { ascending: true });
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
  if (!(await canUserMessage(userB, userA))) throw new Error('Esta persona no permite mensajes en este momento.');
  if (!hasSupabase()) {
    const db = getDb();
    const existing = db.conversations.find((c) => c.participantIds.length === 2 && c.participantIds.includes(userA) && c.participantIds.includes(userB));
    if (existing) return existing;
    const conv: Conversation = { id: uid('c'), participantIds: [userA, userB], createdAt: nowIso(), updatedAt: nowIso(), isBot: false };
    updateDb((d) => { d.conversations.push(conv); }); emitRefresh(); return conv;
  }
  const sb = requireSupabase();
  const { data, error } = await sb.rpc('start_conversation', { other: userB });
  let convId: string | null = null;
  if (error) {
    const m = (error.message || '').toLowerCase();
    const missing = error.code === 'PGRST202' || (m.includes('function') && m.includes('start_conversation') && m.includes('does not exist'));
    if (!missing) throw error;
    // Fallback for projects that haven't applied security_fixes.sql yet.
    const { data: myConvs } = await sb.from('conversation_participants').select('conversation_id').eq('user_id', userA);
    const ids = (myConvs || []).map((c: any) => c.conversation_id);
    if (ids.length) {
      const { data: otherConvs } = await sb.from('conversation_participants').select('conversation_id').in('conversation_id', ids).eq('user_id', userB);
      const common = (otherConvs || []).map((c: any) => c.conversation_id);
      if (common.length) {
        const { data: convRows } = await sb.from('conversations').select('id,is_bot,conversation_participants(user_id)').in('id', common);
        const direct = (convRows || []).find((c: any) => !c.is_bot && (c.conversation_participants || []).length === 2);
        if (direct) convId = direct.id as string;
      }
    }
    if (!convId) {
      const { data: convRow, error: cErr } = await sb.from('conversations').insert({ is_bot: false }).select('id').single();
      if (cErr) throw cErr;
      const { error: pErr } = await sb.from('conversation_participants').insert([{ conversation_id: convRow.id, user_id: userA }, { conversation_id: convRow.id, user_id: userB }]);
      if (pErr) throw pErr;
      convId = convRow.id as string;
    }
  } else {
    convId = String(data);
  }
  const conv = await getConversation(String(convId));
  if (!conv) throw new Error('No se pudo abrir la conversación.');
  emitRefresh();
  return conv;
}

export async function sendMessage(conversationId: string, senderId: string, content: string, imageFileOrUrl?: File | string | null) {
  const clean = content.trim();
  if (!clean && !imageFileOrUrl) throw new Error('Mensaje vacío.');
  const conv = await getConversation(conversationId);
  if (conv) {
    for (const recipientId of conv.participantIds) {
      if (recipientId !== senderId && !(await canUserMessage(recipientId, senderId))) {
        throw new Error('Esta persona no permite mensajes en este momento.');
      }
    }
  }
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
  const { data, error } = await sb.from('messages').insert({ conversation_id: conversationId, sender_id: senderId, content: clean || (imageUrl ? 'Imagen' : ''), image_url: imageUrl || null, read_by: [senderId] }).select('id,conversation_id,sender_id,content,image_url,created_at,read_by').single();
  if (error) throw error;
  emitRefresh();
  return rowToMessage(data);
}

export async function markConversationRead(conversationId: string, userId: string) {
  if (!hasSupabase()) {
    updateDb((d) => { d.messages.forEach((m) => { if (m.conversationId === conversationId && !m.readBy.includes(userId)) m.readBy.push(userId); }); });
    emitRefresh(); return;
  }
  const sb = requireSupabase();
  const { error } = await sb.rpc('mark_read', { conv: conversationId });
  if (error) {
    const m = (error.message || '').toLowerCase();
    const missing = error.code === 'PGRST202' || (m.includes('function') && m.includes('mark_read') && m.includes('does not exist'));
    if (!missing) throw error;
    // Fallback for projects that haven't applied security_fixes.sql yet.
    const { data } = await sb.from('messages').select('id,read_by').eq('conversation_id', conversationId);
    const rows = (data || []).filter((r: any) => !(r.read_by || []).includes(userId));
    await Promise.all(rows.map((r: any) => sb.from('messages').update({ read_by: Array.from(new Set([...(r.read_by || []), userId])) }).eq('id', r.id)));
  }
  emitRefresh();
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
  if (!hasSupabase()) return () => {};
  const sb = requireSupabase();
  const channel = sb.channel(`user-messages:${userId}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, () => onChange())
    .subscribe();
  return () => { void sb.removeChannel(channel); };
}


