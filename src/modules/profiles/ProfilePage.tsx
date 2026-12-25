import { useMemo, useState, useRef } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { Calendar, MapPin, Link2, BadgeCheck, Bot, Mail, Camera } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useRefresh, emitRefresh } from '@/hooks/useAppData';
import { getDb } from '@/lib/db';
import { getUserByHandle, followCounts, isFollowing, toggleFollow, updateProfile } from '@/services/users';
import { formatDate, fileToDataUrl } from '@/lib/utils';
import { PostCard } from '@/components/PostCard';
import { getOrCreateConversation } from '@/services/messaging';

export default function ProfilePage() {
  const { handle } = useParams();
  const { user: me } = useAuth();
  useRefresh();
  const navigate = useNavigate();
  const db = getDb();
  const user = getUserByHandle(handle || '');
  const [tab, setTab] = useState<'posts' | 'replies' | 'media' | 'likes'>('posts');
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ name: '', bio: '', location: '', website: '' });
  const avatarRef = useRef<HTMLInputElement>(null);
  const coverRef = useRef<HTMLInputElement>(null);

  const isMe = me?.id === user?.id;
  const counts = user ? followCounts(user.id) : { followers: 0, following: 0 };
  const following = me && user ? isFollowing(me.id, user.id) : false;

  const posts = useMemo(() => {
    if (!user) return [];
    const mine = db.posts.filter((p) => p.authorId === user.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    if (tab === 'posts') return mine.filter((p) => !p.replyToPostId);
    if (tab === 'replies') return mine.filter((p) => !!p.replyToPostId);
    if (tab === 'media') return mine.filter((p) => p.media && p.media.length > 0);
    if (tab === 'likes') {
      const likedIds = new Set(db.likes.filter((l) => l.userId === user.id).map((l) => l.postId));
      return db.posts.filter((p) => likedIds.has(p.id)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }
    return mine;
  }, [db, user, tab]);

  if (!user) {
    return (
      <div style={{ padding: 40, textAlign: 'center' }}>
        <h2 style={{ margin: 0 }}>Perfil no encontrado</h2>
        <p style={{ color: 'var(--text-muted)' }}>No existe una cuenta con este usuario.</p>
        <Link to="/explore" style={{ color: 'var(--accent)' }}>Ir a Explorar</Link>
      </div>
    );
  }

  const openEdit = () => {
    setForm({ name: user.name, bio: user.bio || '', location: user.location || '', website: user.website || '' });
    setEditing(true);
  };

  const saveEdit = () => {
    updateProfile(user.id, { name: form.name, bio: form.bio, location: form.location, website: form.website });
    setEditing(false);
    emitRefresh();
  };

  const onAvatar = async (file: File | null) => {
    if (!file || !isMe) return;
    if (file.size > 2 * 1024 * 1024) { alert('Usa una imagen de hasta 2 MB.'); return; }
    const url = await fileToDataUrl(file);
    updateProfile(user.id, { avatar: url });
    emitRefresh();
  };
  const onCover = async (file: File | null) => {
    if (!file || !isMe) return;
    if (file.size > 4 * 1024 * 1024) { alert('Usa una imagen de hasta 4 MB.'); return; }
    const url = await fileToDataUrl(file);
    updateProfile(user.id, { cover: url });
    emitRefresh();
  };

  const startMessage = () => {
    if (!me) return;
    const conv = getOrCreateConversation(me.id, user.id);
    emitRefresh();
    navigate(`/messages/${conv.id}`);
  };

  const canSeeContent = !user.isPrivate || isMe || (me ? isFollowing(me.id, user.id) : false);

  return (
    <div>
      <header style={{ position: 'sticky', top: 0, zIndex: 20, background: 'rgba(10,14,20,0.82)', backdropFilter: 'blur(14px)', borderBottom: '1px solid var(--border)', padding: '12px 20px', display: 'flex', alignItems: 'center', gap: 16 }}>
        <div>
          <h1 className="page-title" style={{ margin: 0, fontSize: 18 }}>{user.name}</h1>
          <p style={{ margin: '2px 0 0 0', color: 'var(--text-muted)', fontSize: 13 }}>{db.posts.filter((p) => p.authorId === user.id).length} publicaciones</p>
        </div>
      </header>

      <div style={{ height: 200, background: '#141c28', position: 'relative', overflow: 'hidden' }}>
        <img src={user.cover} alt="Portada" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
        {isMe && (
          <>
            <input ref={coverRef} type="file" accept="image/*" hidden onChange={(e) => { void onCover(e.target.files?.[0] || null); }} />
            <button onClick={() => coverRef.current?.click()} style={{ position: 'absolute', right: 16, bottom: 16, background: 'rgba(0,0,0,0.55)', color: 'white', border: '1px solid rgba(255,255,255,0.2)', borderRadius: 10, padding: '8px 10px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
              <Camera size={15} /> Cambiar portada
            </button>
          </>
        )}
      </div>

      <div style={{ padding: '0 20px 16px 20px', borderBottom: '1px solid var(--border)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 }}>
          <div style={{ marginTop: -44, position: 'relative' }}>
            <img src={user.avatar} alt={user.name} style={{ width: 112, height: 112, borderRadius: 28, objectFit: 'cover', border: '4px solid var(--bg)', background: '#1a2332' }} />
            {isMe && (
              <>
                <input ref={avatarRef} type="file" accept="image/*" hidden onChange={(e) => { void onAvatar(e.target.files?.[0] || null); }} />
                <button onClick={() => avatarRef.current?.click()} style={{ position: 'absolute', right: 4, bottom: 4, width: 34, height: 34, borderRadius: 10, background: 'var(--accent)', color: 'white', border: 'none', cursor: 'pointer', display: 'grid', placeItems: 'center' }}>
                  <Camera size={16} />
                </button>
              </>
            )}
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 14, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
            {!isMe && me && (
              <button className="vibe-btn vibe-btn-ghost" style={{ padding: '10px 12px' }} onClick={startMessage}><Mail size={16} /></button>
            )}
            {isMe ? (
              <button className="vibe-btn vibe-btn-ghost" onClick={openEdit}>Editar perfil</button>
            ) : me && (
              <button className={following ? 'vibe-btn vibe-btn-ghost' : 'vibe-btn vibe-btn-primary'} onClick={() => { toggleFollow(me.id, user.id); emitRefresh(); }}>
                {following ? 'Siguiendo' : 'Seguir'}
              </button>
            )}
          </div>
        </div>

        <div style={{ marginTop: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <h2 style={{ margin: 0, fontSize: 24, fontWeight: 800, letterSpacing: '-0.02em' }}>{user.name}</h2>
            {user.verified && <BadgeCheck size={20} color="var(--accent)" />}
            {user.kind === 'bot' && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, fontWeight: 700, color: '#8fb0ff', background: 'rgba(59,111,240,0.12)', padding: '4px 10px', borderRadius: 999, border: '1px solid rgba(59,111,240,0.2)' }}>
                <Bot size={13} /> {user.botBadge || 'Cuenta automatizada'}
              </span>
            )}
          </div>
          <div style={{ color: 'var(--text-muted)', marginTop: 2 }}>@{user.handle}</div>
          {user.bio && <p style={{ margin: '14px 0 0 0', lineHeight: 1.7, fontSize: 15, whiteSpace: 'pre-wrap' }}>{user.bio}</p>}

          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginTop: 14, color: 'var(--text-muted)', fontSize: 14 }}>
            {user.location && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><MapPin size={15} />{user.location}</span>}
            {user.website && (
              <a href={user.website.startsWith('http') ? user.website : `https://${user.website}`} target="_blank" rel="noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--accent)' }}>
                <Link2 size={15} />{user.website.replace(/^https?:\/\//, '')}
              </a>
            )}
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Calendar size={15} />Se unió en {formatDate(user.joinedAt)}</span>
          </div>

          <div style={{ display: 'flex', gap: 18, marginTop: 14, fontSize: 14 }}>
            <span><strong style={{ color: 'var(--text)' }}>{counts.following}</strong> <span style={{ color: 'var(--text-muted)' }}>Siguiendo</span></span>
            <span><strong style={{ color: 'var(--text)' }}>{counts.followers}</strong> <span style={{ color: 'var(--text-muted)' }}>Seguidores</span></span>
          </div>
        </div>
      </div>

      {editing && (
        <div style={{ padding: 20, borderBottom: '1px solid var(--border)', background: 'rgba(255,255,255,0.02)' }}>
          <h3 style={{ margin: '0 0 14px 0' }}>Editar perfil</h3>
          <div style={{ display: 'grid', gap: 12, maxWidth: 560 }}>
            <label style={{ fontSize: 13, color: 'var(--text-muted)' }}>Nombre
              <input className="vibe-input" style={{ marginTop: 6 }} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </label>
            <label style={{ fontSize: 13, color: 'var(--text-muted)' }}>Bio
              <textarea className="vibe-input" style={{ marginTop: 6, resize: 'vertical' }} rows={3} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} />
            </label>
            <label style={{ fontSize: 13, color: 'var(--text-muted)' }}>Ubicación
              <input className="vibe-input" style={{ marginTop: 6 }} value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
            </label>
            <label style={{ fontSize: 13, color: 'var(--text-muted)' }}>Sitio web
              <input className="vibe-input" style={{ marginTop: 6 }} value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} placeholder="https://..." />
            </label>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button className="vibe-btn vibe-btn-ghost" onClick={() => setEditing(false)}>Cancelar</button>
              <button className="vibe-btn vibe-btn-primary" onClick={saveEdit}>Guardar</button>
            </div>
          </div>
        </div>
      )}

      <div style={{ display: 'flex', borderBottom: '1px solid var(--border)' }}>
        {([
          { k: 'posts', label: 'Publicaciones' },
          { k: 'replies', label: 'Respuestas' },
          { k: 'media', label: 'Multimedia' },
          { k: 'likes', label: 'Me gusta' },
        ] as const).map((t) => {
          const active = tab === t.k;
          return (
            <button key={t.k} onClick={() => setTab(t.k)} style={{ flex: 1, padding: '14px 10px', background: 'none', border: 'none', color: active ? 'var(--text)' : 'var(--text-muted)', fontWeight: active ? 700 : 500, cursor: 'pointer', position: 'relative', fontSize: 14 }}>
              {t.label}
              {active && <span style={{ position: 'absolute', bottom: 0, left: '50%', transform: 'translateX(-50%)', width: 50, height: 3, borderRadius: 999, background: 'var(--accent)' }} />}
            </button>
          );
        })}
      </div>

      {!canSeeContent ? (
        <div style={{ padding: '56px 24px', textAlign: 'center' }}>
          <h3 style={{ margin: '0 0 8px 0' }}>Esta cuenta es privada</h3>
          <p style={{ margin: 0, color: 'var(--text-muted)' }}>Sigue a @{user.handle} para ver sus publicaciones.</p>
        </div>
      ) : posts.length === 0 ? (
        <div style={{ padding: '48px 24px', textAlign: 'center', color: 'var(--text-muted)' }}>
          <p style={{ margin: 0 }}>No hay contenido en esta pestaña todavía.</p>
        </div>
      ) : (
        posts.map((p) => <PostCard key={p.id} post={p} />)
      )}
    </div>
  );
}
