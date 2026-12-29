import type { User } from '@/types';
import { getDb, updateDb } from '@/lib/db';
import { nowIso, uid, SESSION_KEY, loadJSON, saveJSON } from '@/lib/utils';
import { hasSupabase, requireSupabase } from '@/lib/supabase';

export interface AuthResultOk { ok: true; user: User }
export interface AuthResultErr { ok: false; error: string }
export type AuthResult = AuthResultOk | AuthResultErr;

function profileToUser(p: any): User {
  return {
    id: p.id,
    name: p.name || '',
    handle: p.handle || '',
    // email intentionally not exposed in UI model
    bio: p.bio || '',
    avatar: p.avatar || '',
    cover: p.cover || '',
    location: p.location ?? undefined,
    website: p.website ?? undefined,
    joinedAt: p.joined_at ?? p.joinedAt ?? nowIso(),
    kind: p.kind ?? 'person',
    botBadge: p.bot_badge ?? p.botBadge ?? undefined,
    verified: !!p.verified,
    isPrivate: !!(p.is_private ?? p.isPrivate),
    isAdult: !!(p.is_adult ?? p.isAdult),
    underReview: !!(p.under_review ?? p.underReview),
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

export function getSessionUser(): User | null {
  const id = getSessionUserId();
  if (!id) return null;
  const db = getDb();
  return db.users.find((u) => u.id === id) || null;
}

export async function getCurrentUser(): Promise<User | null> {
  if (!hasSupabase()) return getSessionUser();
  const supabase = requireSupabase();
  const { data: { session } } = await supabase.auth.getSession();
  const authUser = session?.user;
  if (!authUser) return null;
  const { data, error } = await supabase
    .from('profiles')
    .select('id,name,handle,bio,avatar,cover,location,website,joined_at,kind,bot_badge,verified,is_private,is_adult,under_review')
    .eq('id', authUser.id)
    .maybeSingle();
  if (error) {
    console.error('[VIBE] getCurrentUser profile error', error);
    return null;
  }
  return data ? profileToUser(data) : null;
}

async function resolveLoginEmail(identifierRaw: string): Promise<{ email: string | null; error?: string }> {
  const ident = identifierRaw.trim().toLowerCase();
  if (!ident) return { email: null, error: 'Completa tu usuario o correo y contraseña.' };
  if (ident.includes('@')) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ident)) return { email: null, error: 'Introduce un correo válido.' };
    return { email: ident };
  }
  const handle = ident.replace(/^@/, '');
  if (!/^[a-z0-9_]{3,20}$/.test(handle)) return { email: null, error: 'Usuario o correo incorrectos.' };

  if (!hasSupabase()) {
    const db = getDb();
    const user = db.users.find((u) => (u.handle || '').toLowerCase() === handle);
    return { email: user?.email?.toLowerCase() || null };
  }

  const supabase = requireSupabase();
  // Uses a DB-side lookup function (security definer) so login can resolve handle -> email without exposing profiles.email publicly.
  const { data, error } = await supabase.rpc('get_login_email_by_handle', { p_handle: handle });
  if (error) {
    const m = (error.message || '').toLowerCase();
    if (error.code === 'PGRST202' || (m.includes('function') && m.includes('get_login_email_by_handle'))) {
      return { email: null, error: 'Iniciar sesión con usuario requiere actualizar la base de datos (SQL de soporte/login). Usa tu correo por ahora.' };
    }
    console.error('[VIBE] resolveLoginEmail error', error);
    return { email: null, error: 'No se pudo iniciar sesión con usuario en este momento.' };
  }
  const email = typeof data === 'string' ? data : (data as any)?.email;
  return { email: email ? String(email).toLowerCase() : null };
}

export async function login(identifier: string, password: string): Promise<AuthResult> {
  if (!identifier.trim() || !password) return { ok: false, error: 'Completa tu usuario/correo y contraseña.' };

  if (hasSupabase()) {
    const supabase = requireSupabase();
    const resolved = await resolveLoginEmail(identifier);
    if (resolved.error) return { ok: false, error: resolved.error };
    if (!resolved.email) return { ok: false, error: 'Usuario/correo o contraseña incorrectos.' };
    const { data, error } = await supabase.auth.signInWithPassword({ email: resolved.email, password });
    if (error || !data.user) return { ok: false, error: 'Usuario/correo o contraseña incorrectos.' };
    const user = await getCurrentUser();
    if (!user) return { ok: false, error: 'Tu cuenta existe, pero no se pudo cargar el perfil.' };
    emitAuth();
    return { ok: true, user };
  }

  const db = getDb();
  const ident = identifier.trim().toLowerCase().replace(/^@/, '');
  const user = db.users.find((u) => (u.email || '').toLowerCase() === ident || (u.handle || '').toLowerCase() === ident);
  if (!user || (user.password && user.password !== password)) {
    return { ok: false, error: 'Usuario/correo o contraseña incorrectos.' };
  }
  setSessionUserId(user.id);
  emitAuth();
  return { ok: true, user };
}

export async function register(data: { name: string; handle: string; email: string; password: string }): Promise<AuthResult> {
  const name = data.name.trim();
  const handle = data.handle.trim().replace(/^@/, '').toLowerCase();
  const email = data.email.trim().toLowerCase();
  const password = data.password;

  if (name.length < 2) return { ok: false, error: 'Tu nombre debe tener al menos 2 caracteres.' };
  if (!/^[a-z0-9_]{3,20}$/.test(handle)) return { ok: false, error: 'El usuario debe tener 3-20 caracteres (letras, números o _).' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: 'Introduce un correo válido.' };
  if (password.length < 6) return { ok: false, error: 'La contraseña debe tener al menos 6 caracteres.' };

  if (hasSupabase()) {
    const supabase = requireSupabase();
    // Pre-check handle availability (case-insensitive) to avoid trigger failure / generic errors.
    const { data: existingHandle, error: handleErr } = await supabase
      .from('profiles')
      .select('id')
      .ilike('handle', handle)
      .maybeSingle();
    if (handleErr) {
      console.error('[VIBE] handle pre-check error', handleErr);
      // continue; DB unique constraint will still protect
    }
    if (existingHandle) return { ok: false, error: 'Ese nombre de usuario ya está en uso.' };

    const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { name, handle } },
    });
    if (signUpError) {
      const msg = signUpError.message.toLowerCase();
      if (msg.includes('already') || msg.includes('registered') || msg.includes('exists')) return { ok: false, error: 'Ese correo ya está en uso.' };
      if (msg.includes('duplicate') || msg.includes('unique') || msg.includes('handle')) return { ok: false, error: 'Ese nombre de usuario ya está en uso.' };
      return { ok: false, error: signUpError.message || 'No se pudo crear la cuenta.' };
    }
    const authUser = signUpData.user;
    if (!authUser) return { ok: false, error: 'No se pudo crear la cuenta.' };

    // If email confirmation is disabled, session exists and trigger created profile.
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      return { ok: false, error: 'Cuenta creada. Revisa tu correo para confirmar y luego inicia sesión.' };
    }
    const user = await getCurrentUser();
    if (!user) return { ok: false, error: 'Cuenta creada, pero no se pudo cargar el perfil. Inicia sesión.' };
    emitAuth();
    return { ok: true, user };
  }

  const db = getDb();
  if (db.users.some((u) => u.handle.toLowerCase() === handle)) return { ok: false, error: 'Ese nombre de usuario ya está en uso.' };
  if (db.users.some((u) => (u.email || '').toLowerCase() === email)) return { ok: false, error: 'Ese correo ya está en uso.' };

  const user: User = {
    id: uid('u'),
    name,
    handle,
    email,
    password,
    bio: '',
    avatar: `https://api.dicebear.com/9.x/thumbs/svg?seed=${encodeURIComponent(handle)}&backgroundColor=2a2a2a,3a3a3a`,
    cover: `https://picsum.photos/seed/${encodeURIComponent(handle)}/1200/420?grayscale`,
    joinedAt: nowIso(),
    kind: 'person',
    verified: false,
    isPrivate: false,
  };
  updateDb((d) => {
    d.users.push(user);
    d.settings.push({
      userId: user.id,
      appearance: { theme: 'dark', accent: '#FFFFFF', fontSize: 'md' },
      notifications: { likes: true, comments: true, follows: true, reposts: true, mentions: true, messages: true },
      privacy: { privateProfile: false, allowMessagesFrom: 'everyone', showActivity: true },
      content: { sensitiveFilter: true, mutedWords: [] },
    });
    // local demo welcome from Sydia (local mode only)
    const sydia = d.users.find((u) => u.id === 'u_sydia');
    if (sydia) {
      d.follows.push({ followerId: user.id, followingId: sydia.id, createdAt: nowIso(), status: 'active' });
      const convId = uid('c');
      d.conversations.push({ id: convId, participantIds: [user.id, sydia.id], isBot: true, createdAt: nowIso(), updatedAt: nowIso() });
      d.messages.push({ id: uid('m'), conversationId: convId, senderId: sydia.id, content: `Hola ${name}, soy Sydia. Soy una cuenta automatizada de prueba dentro de VIBE.`, createdAt: nowIso(), readBy: [sydia.id] });
      d.notifications.push({ id: uid('n'), userId: user.id, actorId: sydia.id, type: 'system', conversationId: convId, message: 'te dio la bienvenida a VIBE.', createdAt: nowIso(), read: false });
    }
  });
  setSessionUserId(user.id);
  emitAuth();
  return { ok: true, user };
}

export async function logout(): Promise<void> {
  if (hasSupabase()) {
    const supabase = requireSupabase();
    await supabase.auth.signOut();
  }
  setSessionUserId(null);
  emitAuth();
}

export async function recoverPassword(email: string): Promise<{ ok: boolean; message: string }> {
  const e = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return { ok: false, message: 'Introduce un correo válido.' };
  if (hasSupabase()) {
    const supabase = requireSupabase();
    const redirectTo = `${window.location.origin}/reset-password`;
    const { error } = await supabase.auth.resetPasswordForEmail(e, { redirectTo });
    if (error) return { ok: false, message: error.message || 'No se pudo enviar el correo de recuperación.' };
    return { ok: true, message: 'Si el correo existe, recibirás un enlace para restablecer tu contraseña.' };
  }
  const db = getDb();
  const exists = db.users.some((u) => (u.email || '').toLowerCase() === e);
  if (!exists) return { ok: true, message: 'Si el correo existe, recibirás instrucciones para recuperar tu cuenta. (Demo local)' };
  return { ok: true, message: 'Hemos enviado un enlace de recuperación (simulado en esta demo local).' };
}

export async function updatePassword(newPassword: string): Promise<{ ok: boolean; message: string }> {
  if (newPassword.length < 6) return { ok: false, message: 'La contraseña debe tener al menos 6 caracteres.' };
  if (hasSupabase()) {
    const supabase = requireSupabase();
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) return { ok: false, message: error.message || 'No se pudo actualizar la contraseña.' };
    return { ok: true, message: 'Contraseña actualizada correctamente.' };
  }
  const db = getDb();
  const id = getSessionUserId();
  if (!id) return { ok: false, message: 'No hay sesión activa.' };
  updateDb((d) => { const u = d.users.find((x) => x.id === id); if (u) u.password = newPassword; });
  return { ok: true, message: 'Contraseña actualizada (modo local).' };
}
