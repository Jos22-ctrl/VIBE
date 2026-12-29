import { useEffect, useState, useRef } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { Calendar, MapPin, Link2, BadgeCheck, Bot, Mail, Camera, AlertCircle, Settings, ShieldAlert } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { emitRefresh, useRefresh } from '@/hooks/useAppData';
import { getUserByHandle, followCounts, isFollowing, toggleFollow, updateProfile, uploadProfileImage } from '@/services/users';
import { formatDate } from '@/lib/utils';
import { PostCard } from '@/components/PostCard';
import { getOrCreateConversation } from '@/services/messaging';
import { listPosts } from '@/services/posts';
import type { Post, User } from '@/types';

export default function ProfilePage() {
  const { handle } = useParams();
  const { user: me, refresh } = useAuth();
  const refreshTick = useRefresh();
  const navigate = useNavigate();
  const [user, setUser] = useState<User | null>(null);
  const [counts, setCounts] = useState({ followers: 0, following: 0 });
  const [following, setFollowing] = useState(false);
  const [followPending, setFollowPending] = useState(false);
  const [posts, setPosts] = useState<Post[]>([]);
  const [tab, setTab] = useState<'posts' | 'replies' | 'media' | 'likes'>('posts');
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ name: '', bio: '', location: '', website: '' });
  const [loading, setLoading] = useState(true);
  const hasLoadedRef = useRef(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const avatarRef = useRef<HTMLInputElement>(null);
  const coverRef = useRef<HTMLInputElement>(null);

  const load = async () => {
    if (!handle) return;
    const silent = hasLoadedRef.current;
    if (!silent) setLoading(true);
    setError('');
    try {
      const u = await getUserByHandle(handle);
      setUser(u);
      if (u) {
        const [c, allPosts, isF] = await Promise.all([followCounts(u.id), listPosts(), (me ? isFollowing(me.id, u.id) : Promise.resolve(false))]);
        setCounts(c); setPosts(allPosts.filter((p) => p.authorId === u.id)); setFollowing(isF);
      }
    } catch (e: any) { if (!silent) setError(e?.message || 'No se pudo cargar el perfil.'); }
    finally { setLoading(false); hasLoadedRef.current = true; }
  };

  useEffect(() => { void load(); }, [handle, me?.id, refreshTick]);

  const isMe = me?.id === user?.id;
  const visiblePosts = posts.filter((p) => {
    if (tab === 'posts') return !p.replyToPostId;
    if (tab === 'replies') return !!p.replyToPostId;
    if (tab === 'media') return p.media && p.media.length > 0;
    return !p.replyToPostId;
  });

  if (loading) return <div style={{ padding: 20 }}><div className="skeleton" style={{ height: 180 }} /></div>;
  if (error) return <div style={{ padding: 24, color: 'var(--text-muted)', display:'flex', gap:8 }}><AlertCircle size={16}/><span>{error}</span></div>;
  if (!user) return <div style={{ padding: 40, textAlign: 'center' }}><h2 style={{ margin: 0 }}>Perfil no encontrado</h2><p style={{ color: 'var(--text-muted)' }}>No existe una cuenta con este usuario.</p><Link to="/explore" style={{ color: 'var(--text)', textDecoration:'underline' }}>Ir a Explorar</Link></div>;

  const openEdit = () => { setForm({ name: user.name, bio: user.bio || '', location: user.location || '', website: user.website || '' }); setEditing(true); };
  const saveEdit = async () => { setSaving(true); setError(''); try { await updateProfile(user.id, { name: form.name, bio: form.bio, location: form.location, website: form.website }); setEditing(false); await refresh(); await load(); emitRefresh(); } catch (e: any) { setError(e?.message || 'No se pudo guardar.'); } finally { setSaving(false); } };
  const onAvatar = async (file: File | null) => { if (!file || !isMe) return; if (file.size > 4 * 1024 * 1024) { setError('Usa una imagen de hasta 4 MB.'); return; } try { const url = await uploadProfileImage(user.id, file, 'avatar'); await updateProfile(user.id, { avatar: url }); await refresh(); await load(); emitRefresh(); } catch (e: any) { setError(e?.message || 'No se pudo subir avatar.'); } };
  const onCover = async (file: File | null) => { if (!file || !isMe) return; if (file.size > 6 * 1024 * 1024) { setError('Usa una imagen de hasta 6 MB.'); return; } try { const url = await uploadProfileImage(user.id, file, 'cover'); await updateProfile(user.id, { cover: url }); await refresh(); await load(); emitRefresh(); } catch (e: any) { setError(e?.message || 'No se pudo subir portada.'); } };
  const startMessage = async () => { if (!me) return; try { const conv = await getOrCreateConversation(me.id, user.id); navigate(`/messages/${conv.id}`); } catch (e: any) { setError(e?.message || 'No se pudo abrir el chat.'); } };
  const doFollow = async () => { if (!me) return; try { const r = await toggleFollow(me.id, user.id); setFollowing(r.following); setFollowPending(r.pending); setCounts(await followCounts(user.id)); emitRefresh(); } catch (e: any) { setError(e?.message || 'No se pudo actualizar seguimiento.'); } };

  const canSeeContent = !user.isPrivate || isMe || following;

  return (
    <div>
      <header className="page-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <div style={{ minWidth: 0 }}>
          <h1 className="page-title" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{user.name}</h1>
          <p style={{ margin: '2px 0 0 0', color: 'var(--text-muted)', fontSize: 12 }}>{posts.length} publicaciones</p>
        </div>
        {isMe && (
          <Link to="/settings" aria-label="Configuración" style={{ width: 38, height: 38, borderRadius: 10, border: '1px solid var(--border)', background: 'var(--bg-elev)', color: 'var(--text)', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
            <Settings size={18} />
          </Link>
        )}
      </header>

      <div style={{ height: 140, background: '#1a1a1a', position: 'relative', overflow: 'hidden' }}>
        <img src={user.cover} alt="Portada" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', opacity: 0.92 }} />
        {isMe && (<>
          <input ref={coverRef} type="file" accept="image/*" hidden onChange={(e) => { void onCover(e.target.files?.[0] || null); }} />
          <button onClick={() => coverRef.current?.click()} style={{ position: 'absolute', right: 12, bottom: 12, background: 'rgba(0,0,0,0.65)', color: 'white', border: '1px solid rgba(255,255,255,0.2)', borderRadius: 9, padding: '6px 9px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, minHeight: 36 }}><Camera size={14} /> Portada</button>
        </>)}
      </div>

      <div style={{ padding: '0 16px 12px 16px', borderBottom: '1px solid var(--border)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
          <div style={{ marginTop: -36, position: 'relative' }}>
            <img src={user.avatar} alt={user.name} style={{ width: 88, height: 88, borderRadius: 22, objectFit: 'cover', border: '3px solid var(--bg)', background: '#2a2a2a' }} />
            {isMe && (<>
              <input ref={avatarRef} type="file" accept="image/*" hidden onChange={(e) => { void onAvatar(e.target.files?.[0] || null); }} />
              <button onClick={() => avatarRef.current?.click()} style={{ position: 'absolute', right: 2, bottom: 2, width: 34, height: 34, borderRadius: 9, background: 'var(--btn-primary-bg)', color: 'var(--btn-primary-text)', border: 'none', cursor: 'pointer', display: 'grid', placeItems: 'center' }}><Camera size={14} /></button>
            </>)}
          </div>
          <div style={{ display: 'flex', gap: 6, marginTop: 10, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
            {!isMe && me && <button className="vibe-btn vibe-btn-ghost" style={{ padding: '10px 12px' }} onClick={() => void startMessage()}><Mail size={16} /></button>}
            {isMe ? <button className="vibe-btn vibe-btn-ghost" onClick={openEdit}>Editar perfil</button> : me && <button className={(following || followPending) ? 'vibe-btn vibe-btn-ghost' : 'vibe-btn vibe-btn-primary'} onClick={() => void doFollow()}>{following ? 'Siguiendo' : followPending ? 'Solicitud enviada' : 'Seguir'}</button>}
          </div>
        </div>

        <div style={{ marginTop: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <h2 style={{ margin: 0, fontSize: 19, fontWeight: 800, letterSpacing: '-0.02em' }}>{user.name}</h2>
            {user.verified && <BadgeCheck size={16} color="var(--text-muted)" />}
            {user.kind === 'bot' && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 10, fontWeight: 700, color: 'var(--text)', background: 'var(--bg-elev-2)', padding: '2px 7px', borderRadius: 999, border: '1px solid var(--border)' }}><Bot size={11} /> {user.botBadge || 'Bot'}</span>}
            {(user.isAdult || user.underReview) && <span className="adult-badge"><ShieldAlert size={11} /> +18 · Bajo vigilancia</span>}
          </div>
          <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>@{user.handle}</div>
          {user.bio && <p style={{ margin: '8px 0 0 0', lineHeight: 1.55, fontSize: 14, whiteSpace: 'pre-wrap' }}>{user.bio}</p>}
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 10, color: 'var(--text-muted)', fontSize: 12 }}>
            {user.location && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><MapPin size={13} />{user.location}</span>}
            {user.website && <a href={user.website.startsWith('http') ? user.website : `https://${user.website}`} target="_blank" rel="noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: 'var(--text)', textDecoration:'underline' }}><Link2 size={13} />{user.website.replace(/^https?:\/\//, '')}</a>}
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Calendar size={13} />Se unió en {formatDate(user.joinedAt)}</span>
          </div>
          <div style={{ display: 'flex', gap: 16, marginTop: 10, fontSize: 13 }}>
            <span><strong style={{ color: 'var(--text)' }}>{counts.following}</strong> <span style={{ color: 'var(--text-muted)' }}>Siguiendo</span></span>
            <span><strong style={{ color: 'var(--text)' }}>{counts.followers}</strong> <span style={{ color: 'var(--text-muted)' }}>Seguidores</span></span>
          </div>
        </div>
      </div>

      {editing && (
        <div style={{ padding: 14, borderBottom: '1px solid var(--border)', background: 'rgba(255,255,255,0.02)' }}>
          <h3 style={{ margin: '0 0 10px 0', fontSize: 15 }}>Editar perfil</h3>
          <div style={{ display: 'grid', gap: 10, maxWidth: 480 }}>
            <label style={{ fontSize: 13, color: 'var(--text-muted)' }}>Nombre<input className="vibe-input" style={{ marginTop: 6 }} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
            <label style={{ fontSize: 13, color: 'var(--text-muted)' }}>Bio<textarea className="vibe-input" style={{ marginTop: 6, resize: 'vertical' }} rows={3} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} /></label>
            <label style={{ fontSize: 13, color: 'var(--text-muted)' }}>Ubicación<input className="vibe-input" style={{ marginTop: 6 }} value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} /></label>
            <label style={{ fontSize: 13, color: 'var(--text-muted)' }}>Sitio web<input className="vibe-input" style={{ marginTop: 6 }} value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} placeholder="https://..." /></label>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button className="vibe-btn vibe-btn-ghost" onClick={() => setEditing(false)}>Cancelar</button>
              <button className="vibe-btn vibe-btn-primary" onClick={() => void saveEdit()} disabled={saving}>{saving ? 'Guardando...' : 'Guardar'}</button>
            </div>
          </div>
        </div>
      )}

      <div className="tab-bar" style={{ borderTop: 'none' }}>
        {([{ k: 'posts', label: 'Publicaciones' }, { k: 'replies', label: 'Respuestas' }, { k: 'media', label: 'Multimedia' }, { k: 'likes', label: 'Me gusta' }] as const).map((t) => (
          <button key={t.k} onClick={() => setTab(t.k)} className={`tab-btn ${tab === t.k ? 'active' : ''}`}>{t.label}</button>
        ))}
      </div>

      {!canSeeContent ? <div className="empty-state"><h3>Esta cuenta es privada</h3><p>Sigue a @{user.handle} para ver sus publicaciones.</p></div>
      : visiblePosts.length === 0 ? <div className="empty-state"><p>No hay contenido en esta pestaña todavía.</p></div>
      : visiblePosts.map((p) => <PostCard key={p.id} post={p} />)}
    </div>
  );
}




