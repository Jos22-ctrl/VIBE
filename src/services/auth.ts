import type { User } from '@/types';
import { getDb, updateDb } from '@/lib/db';
import { nowIso, uid, SESSION_KEY, loadJSON, saveJSON } from '@/lib/utils';
import { hasSupabase, requireSupabase } from '@/lib/supabase';

export interface AuthResultOk { ok: true; user: User }
export interface AuthResultErr { ok: false; error: string }
export type AuthResult = AuthResultOk | AuthResultErr;

const SYDIA_ID = '00000000-0000-0000-0000-000000000001';

function profileToUser(p: any): User {
  return {
    id: p.id,
    name: p.name,
    handle: p.handle,
    email: p.email ?? undefined,
    bio: p.bio ?? '',
    avatar: p.avatar ?? '',
    cover: p.cover ?? '',
    location: p.location ?? undefined,
    website: p.website ?? undefined,
    joinedAt: p.joined_at ?? p.joinedAt ?? nowIso(),
    kind: p.kind ?? 'person',
    botBadge: p.bot_badge ?? p.botBadge ?? undefined,
    verified: !!p.verified,
    isPrivate: !!p.is_private || !!p.isPrivate,
  };
}

function emitAuth() { window.dispatchEvent(new CustomEvent('vibe:auth-changed')); }

export function getSessionUserId(): string | null {
  return loadJSON<string | null>(SESSION_KEY, null);
}

export function setSessionUserId(id: string | null) {
  if (id) saveJSON(SESSION_KEY, id);
  else localStorage.removeItem(SESSION_KEY);
}

export async function getCurrentUser(): Promise<User | null> {
  if (hasSupabase()) {
    const sb = requireSupabase();
    const { data: { session } } = await sb.auth.getSession();
    if (!session?.user) return null;
    const { data } = await sb.from('profiles').select('*').eq('id', session.user.id).maybeSingle();
    if (data) return profileToUser(data);
    // profile may not exist yet (trigger delay) - build minimal
    const meta = session.user.user_metadata || {};
    return {
      id: session.user.id,
      name: meta.name || session.user.email?.split('@')[0] || 'Usuario',
      handle: meta.handle || `user_${session.user.id.slice(0, 8)}`,
      email: session.user.email ?? undefined,
      bio: '', avatar: `https://api.dicebear.com/9.x/thumbs/svg?seed=${meta.handle || session.user.id}&backgroundColor=1b2330,243044`,
      cover: `https://picsum.photos/seed/${meta.handle || session.user.id}/1200/420`,
      joinedAt: nowIso(), kind: 'person', isPrivate: false,
    };
  }
  const id = getSessionUserId();
  if (!id) return null;
  return getDb().users.find((u) => u.id === id) ?? null;
}

export async function login(identifier: string, password: string): Promise<AuthResult> {
  if (hasSupabase()) {
    const sb = requireSupabase();
    const ident = identifier.trim();
    let email = ident;
    if (!ident.includes('@')) {
      // resolve handle -> email
      const { data } = await sb.from('profiles').select('email').ilike('handle', ident.replace(/^@/, '')).maybeSingle();
      if (!data?.email) return { ok: false, error: 'Usuario o contraseña incorrectos.' };
      email = data.email;
    }
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error || !data.user) return { ok: false, error: 'Usuario o contraseña incorrectos.' };
    const { data: profile } = await sb.from('profiles').select('*').eq('id', data.user.id).maybeSingle();
    emitAuth();
    return { ok: true, user: profile ? profileToUser(profile) : (await getCurrentUser())! };
  }
  // local fallback
  const db = getDb();
  const ident = identifier.trim().toLowerCase();
  const user = db.users.find((u) => (u.email?.toLowerCase() === ident || u.handle.toLowerCase() === ident) && u.kind === 'person');
  if (!user || !user.password) return { ok: false, error: 'Usuario o contraseña incorrectos.' };
  if (user.password !== password) return { ok: false, error: 'Usuario o contraseña incorrectos.' };
  setSessionUserId(user.id);
  updateDb((d) => { d.sessions.push({ id: uid('sess'), userId: user.id, device: detectDevice(), createdAt: nowIso(), lastActiveAt: nowIso(), current: true }); });
  emitAuth();
  return { ok: true, user };
}

export async function register(data: { name: string; handle: string; email: string; password: string }): Promise<AuthResult> {
  const name = data.name.trim();
  const handle = data.handle.trim().replace(/^@/, '');
  const email = data.email.trim().toLowerCase();
  const password = data.password;
  if (name.length < 2) return { ok: false, error: 'El nombre debe tener al menos 2 caracteres.' };
  if (!/^[a-zA-Z0-9_]{3,20}$/.test(handle)) return { ok: false, error: 'El usuario debe tener 3-20 caracteres (letras, números o _).' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: 'Correo electrónico no válido.' };
  if (password.length < 6) return { ok: false, error: 'La contraseña debe tener al menos 6 caracteres.' };

  if (hasSupabase()) {
    const sb = requireSupabase();
    // check handle uniqueness
    const { data: existing } = await sb.from('profiles').select('id').ilike('handle', handle).maybeSingle();
    if (existing) return { ok: false, error: 'Ese nombre de usuario ya está en uso.' };
    const { data: sign, error } = await sb.auth.signUp({ email, password, options: { data: { name, handle } } });
    if (error) return { ok: false, error: error.message || 'No se pudo crear la cuenta.' };
    const userId = sign.user?.id;
    if (!userId) return { ok: false, error: 'No se pudo crear la cuenta.' };
    // ensure profile exists / upsert with chosen handle+name
    const profile = {
      id: userId, name, handle, email,
      bio: '', avatar: `https://api.dicebear.com/9.x/thumbs/svg?seed=${encodeURIComponent(handle)}&backgroundColor=1b2330,243044`,
      cover: `https://picsum.photos/seed/${encodeURIComponent(handle)}/1200/420`,
      joined_at: nowIso(), kind: 'person', is_private: false, verified: false,
    };
    await sb.from('profiles').upsert(profile, { onConflict: 'id' });
    await sb.from('user_settings').upsert({ user_id: userId }, { onConflict: 'user_id' });
    // follow Sydia and create welcome DM/notification best-effort
    await sb.from('follows').upsert({ follower_id: userId, following_id: SYDIA_ID, status: 'active' });
    await sb.from('follows').upsert({ follower_id: SYDIA_ID, following_id: userId, status: 'active' });
    // welcome notification
    await sb.from('notifications').insert({ user_id: userId, actor_id: SYDIA_ID, type: 'system', message: 'te dio la bienvenida a VIBE' });
    // welcome conversation + message
    const { data: conv } = await sb.from('conversations').insert({ is_bot: true }).select('id').single();
    if (conv) {
      await sb.from('conversation_participants').insert([{ conversation_id: conv.id, user_id: userId }, { conversation_id: conv.id, user_id: SYDIA_ID }]);
      await sb.from('messages').insert({ conversation_id: conv.id, sender_id: SYDIA_ID, content: `¡Hola, ${name}! Soy Sydia, el asistente experimental de VIBE 🤖. Estoy aquí para ayudarte a explorar la plataforma. Pregúntame lo que quieras.`, read_by: [SYDIA_ID] });
    }
    emitAuth();
    const u = await getCurrentUser();
    return { ok: true, user: u || profileToUser(profile) };
  }

  // local fallback
  const db = getDb();
  if (db.users.some((u) => u.handle.toLowerCase() === handle.toLowerCase())) return { ok: false, error: 'Ese nombre de usuario ya está en uso.' };
  if (db.users.some((u) => u.email?.toLowerCase() === email)) return { ok: false, error: 'Ese correo ya está registrado.' };
  const user: User = { id: uid('u'), name, handle, email, password, bio: '', avatar: `https://api.dicebear.com/9.x/thumbs/svg?seed=${encodeURIComponent(handle)}&backgroundColor=1b2330,243044`, cover: `https://picsum.photos/seed/${encodeURIComponent(handle)}/1200/420`, joinedAt: nowIso(), kind: 'person', isPrivate: false };
  updateDb((d) => {
    d.users.push(user);
    d.settings.push({ userId: user.id, appearance: { theme: 'dark', accent: '#3B6FF0', fontSize: 'md' }, notifications: { likes: true, comments: true, follows: true, reposts: true, mentions: true, messages: true }, privacy: { privateProfile: false, allowMessagesFrom: 'everyone', showActivity: true }, content: { sensitiveFilter: true, mutedWords: [] } });
    d.follows.push({ followerId: user.id, followingId: 'u_sydia', createdAt: nowIso(), status: 'active' });
    d.follows.push({ followerId: 'u_sydia', followingId: user.id, createdAt: nowIso(), status: 'active' });
    const convId = uid('conv');
    d.conversations.push({ id: convId, participantIds: [user.id, 'u_sydia'], isBot: true, createdAt: nowIso(), updatedAt: nowIso() });
    d.messages.push({ id: uid('msg'), conversationId: convId, senderId: 'u_sydia', content: `¡Hola, ${name}! Soy Sydia, el asistente experimental de VIBE 🤖. Estoy aquí para ayudarte a explorar la plataforma. Pregúntame lo que quieras.`, createdAt: nowIso(), readBy: ['u_sydia'] });
    d.notifications.push({ id: uid('n'), userId: user.id, actorId: 'u_sydia', type: 'system', message: 'te dio la bienvenida a VIBE', createdAt: nowIso(), read: false });
    d.sessions.push({ id: uid('sess'), userId: user.id, device: detectDevice(), createdAt: nowIso(), lastActiveAt: nowIso(), current: true });
  });
  setSessionUserId(user.id);
  emitAuth();
  return { ok: true, user };
}

export async function logout() {
  if (hasSupabase()) { await requireSupabase().auth.signOut(); emitAuth(); return; }
  const id = getSessionUserId();
  if (id) { updateDb((d) => { d.sessions.forEach((s) => { if (s.userId === id) s.current = false; }); }); }
  setSessionUserId(null);
  emitAuth();
}

export async function recoverPassword(email: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const e = email.trim().toLowerCase();
  if (hasSupabase()) {
    const { error } = await requireSupabase().auth.resetPasswordForEmail(e, { redirectTo: window.location.origin + '/login' });
    if (error) return { ok: false, error: 'No se pudo enviar el correo de recuperación.' };
    return { ok: true };
  }
  const user = getDb().users.find((u) => u.email?.toLowerCase() === e);
  if (!user) return { ok: false, error: 'Si el correo existe, recibirás instrucciones. (Demo: no se envían correos reales).' };
  return { ok: true };
}

function detectDevice(): string {
  const ua = navigator.userAgent;
  if (/Mobi|Android/i.test(ua)) return 'Móvil · Navegador web';
  if (/Tablet|iPad/i.test(ua)) return 'Tablet · Navegador web';
  return 'Escritorio · Navegador web';
}
