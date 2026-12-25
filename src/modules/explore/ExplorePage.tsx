import { useMemo, useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { Search, TrendingUp, User as UserIcon } from 'lucide-react';
import { getDb } from '@/lib/db';
import { useRefresh } from '@/hooks/useAppData';
import { PostCard } from '@/components/PostCard';
import { useAuth } from '@/hooks/useAuth';
import { isFollowing, toggleFollow } from '@/services/users';
import { emitRefresh } from '@/hooks/useAppData';

export default function ExplorePage() {
  useRefresh();
  const { user } = useAuth();
  const [sp, setSp] = useSearchParams();
  const qParam = sp.get('q') || '';
  const [q, setQ] = useState(qParam);
  const [tab, setTab] = useState<'top' | 'people' | 'posts'>('top');
  useEffect(() => { setQ(qParam); }, [qParam]);
  const db = getDb();

  const results = useMemo(() => {
    const query = q.trim().toLowerCase();
    const users = query
      ? db.users.filter((u) => u.name.toLowerCase().includes(query) || u.handle.toLowerCase().includes(query) || u.bio.toLowerCase().includes(query))
      : db.users.filter((u) => u.id !== user?.id).slice(0, 6);
    const posts = query
      ? db.posts.filter((p) => p.content.toLowerCase().includes(query)).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      : db.posts.slice().sort((a, b) => {
          const sa = db.likes.filter((l) => l.postId === a.id).length + db.comments.filter((c) => c.postId === a.id).length * 2;
          const sb = db.likes.filter((l) => l.postId === b.id).length + db.comments.filter((c) => c.postId === b.id).length * 2;
          return sb - sa;
        });
    return { users, posts };
  }, [db, q, user?.id]);

  const trends = useMemo(() => {
    const counts: Record<string, number> = {};
    db.posts.forEach((p) => {
      const tags = p.content.match(/#[a-zA-Z0-9_áéíóúñÁÉÍÓÚÑ]+/g) || [];
      tags.forEach((t) => { const k = t.toLowerCase(); counts[k] = (counts[k] || 0) + 1; });
    });
    return Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 6);
  }, [db.posts]);

  const onSearch = (e: React.FormEvent) => { e.preventDefault(); setSp(q.trim() ? { q: q.trim() } : {}); };

  return (
    <div>
      <header style={{ position: 'sticky', top: 0, zIndex: 20, background: 'rgba(10,14,20,0.82)', backdropFilter: 'blur(14px)', borderBottom: '1px solid var(--border)' }}>
        <div style={{ padding: '16px 20px 10px 20px' }}>
          <h1 className="page-title" style={{ margin: '0 0 14px 0' }}>Explorar</h1>
          <form onSubmit={onSearch} style={{ position: 'relative' }}>
            <Search size={18} style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-faint)' }} />
            <input className="vibe-input vibe-input-icon" placeholder="Buscar usuarios, publicaciones o hashtags" value={q} onChange={(e) => setQ(e.target.value)} />
          </form>
        </div>
        <div style={{ display: 'flex' }}>
          {([
            { key: 'top', label: 'Destacado' },
            { key: 'people', label: 'Personas' },
            { key: 'posts', label: 'Publicaciones' },
          ] as const).map((t) => {
            const active = tab === t.key;
            return (
              <button key={t.key} onClick={() => setTab(t.key)} style={{ flex: 1, padding: '14px 16px', background: 'none', border: 'none', color: active ? 'var(--text)' : 'var(--text-muted)', fontWeight: active ? 700 : 500, cursor: 'pointer', position: 'relative', fontSize: 15 }}>
                {t.label}
                {active && <span style={{ position: 'absolute', bottom: 0, left: '50%', transform: 'translateX(-50%)', width: 56, height: 3, borderRadius: 999, background: 'var(--accent)' }} />}
              </button>
            );
          })}
        </div>
      </header>

      {(tab === 'top' && !q.trim()) && (
        <div style={{ padding: 20, borderBottom: '1px solid var(--border)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
            <TrendingUp size={18} color="var(--accent)" />
            <h2 className="section-title" style={{ margin: 0 }}>Tendencias para ti</h2>
          </div>
          {trends.length === 0 ? (
            <p style={{ margin: 0, color: 'var(--text-muted)' }}>Aún no hay tendencias. Publica con hashtags para empezar.</p>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
              {trends.map(([tag, count]) => (
                <button key={tag} onClick={() => { setQ(tag); setSp({ q: tag }); }} style={{ textAlign: 'left', padding: 14, background: 'var(--bg-elev)', border: '1px solid var(--border)', borderRadius: 14, cursor: 'pointer' }}>
                  <div style={{ fontSize: 13, color: 'var(--text-faint)' }}>Tendencia</div>
                  <div style={{ fontSize: 16, fontWeight: 700, marginTop: 4, color: 'var(--text)' }}>{tag}</div>
                  <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>{count} publicaciones</div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {(tab === 'top' || tab === 'people') && (
        <div style={{ borderBottom: tab === 'top' ? '1px solid var(--border)' : 'none' }}>
          <div style={{ padding: '16px 20px 8px 20px', display: 'flex', alignItems: 'center', gap: 8 }}>
            <UserIcon size={18} color="var(--accent)" />
            <h2 className="section-title" style={{ margin: 0 }}>{q.trim() ? 'Personas' : 'Personas recomendadas'}</h2>
          </div>
          {results.users.length === 0 ? (
            <div style={{ padding: '20px', color: 'var(--text-muted)' }}>No se encontraron personas.</div>
          ) : (
            results.users.map((u) => {
              const following = user ? isFollowing(user.id, u.id) : false;
              return (
                <div key={u.id} style={{ padding: '14px 20px', display: 'flex', alignItems: 'center', gap: 12, borderBottom: '1px solid var(--border-soft)' }}>
                  <Link to={`/profile/${u.handle}`}>
                    <img src={u.avatar} alt={u.name} style={{ width: 46, height: 46, borderRadius: 14, objectFit: 'cover', background: '#1a2332' }} />
                  </Link>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <Link to={`/profile/${u.handle}`} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontWeight: 700 }}>{u.name}</span>
                      {u.kind === 'bot' && <span style={{ fontSize: 11, color: '#8fb0ff', background: 'rgba(59,111,240,0.12)', padding: '2px 8px', borderRadius: 999 }}>Bot</span>}
                    </Link>
                    <div style={{ color: 'var(--text-muted)', fontSize: 14 }}>@{u.handle}</div>
                    {u.bio && <div style={{ color: 'var(--text-muted)', fontSize: 14, marginTop: 4 }} className="line-clamp-2">{u.bio}</div>}
                  </div>
                  {user && user.id !== u.id && (
                    <button className={following ? 'vibe-btn vibe-btn-ghost' : 'vibe-btn vibe-btn-primary'} style={{ padding: '8px 14px' }} onClick={() => { toggleFollow(user.id, u.id); emitRefresh(); }}>
                      {following ? 'Siguiendo' : 'Seguir'}
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {(tab === 'top' || tab === 'posts') && (
        <div>
          <div style={{ padding: '16px 20px 8px 20px' }}>
            <h2 className="section-title" style={{ margin: 0 }}>{q.trim() ? 'Publicaciones' : 'Publicaciones populares'}</h2>
          </div>
          {results.posts.length === 0 ? (
            <div style={{ padding: 24, color: 'var(--text-muted)' }}>No se encontraron publicaciones. Sé el primero en publicar.</div>
          ) : (
            results.posts.slice(0, 30).map((p) => <PostCard key={p.id} post={p} />)
          )}
        </div>
      )}
    </div>
  );
}
