import { useEffect, useMemo, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { Search, TrendingUp, User as UserIcon, AlertCircle } from 'lucide-react';
import { useRefresh } from '@/hooks/useAppData';
import { PostCard } from '@/components/PostCard';
import { useAuth } from '@/hooks/useAuth';
import { isFollowing, toggleFollow, searchUsers, listSuggestedUsers } from '@/services/users';
import { listPosts } from '@/services/posts';
import type { Post, User } from '@/types';

export default function ExplorePage() {
  useRefresh();
  const { user } = useAuth();
  const [sp, setSp] = useSearchParams();
  const qParam = sp.get('q') || '';
  const [q, setQ] = useState(qParam);
  const [tab, setTab] = useState<'top' | 'people' | 'posts'>('top');
  const [people, setPeople] = useState<User[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [followMap, setFollowMap] = useState<Record<string, boolean>>({});

  useEffect(() => { setQ(qParam); }, [qParam]);

  useEffect(() => {
    let alive = true;
    (async () => {
      setLoading(true); setError('');
      try {
        const [allPosts, userResults] = await Promise.all([
          listPosts(),
          qParam.trim() ? searchUsers(qParam.trim()) : listSuggestedUsers(user?.id),
        ]);
        if (!alive) return;
        setPosts(allPosts);
        setPeople(userResults);
        if (user) {
          const entries = await Promise.all(userResults.map(async (u) => [u.id, await isFollowing(user.id, u.id)] as const));
          if (alive) setFollowMap(Object.fromEntries(entries));
        }
      } catch (e: any) { if (alive) setError(e?.message || 'No se pudo cargar explorar.'); }
      finally { if (alive) setLoading(false); }
    })();
    return () => { alive = false; };
  }, [qParam, user?.id]);

  const filteredPosts = useMemo(() => {
    const query = q.trim().toLowerCase();
    const base = query ? posts.filter((p) => p.content.toLowerCase().includes(query)) : posts;
    return base.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [posts, q]);

  const trends = useMemo(() => {
    const counts: Record<string, number> = {};
    posts.forEach((p) => { (p.content.match(/#[a-zA-Z0-9_áéíóúñÁÉÍÓÚÑ]+/g) || []).forEach((t) => { const k = t.toLowerCase(); counts[k] = (counts[k] || 0) + 1; }); });
    return Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 6);
  }, [posts]);

  const onSearch = (e: React.FormEvent) => { e.preventDefault(); setSp(q.trim() ? { q: q.trim() } : {}); };
  const doFollow = async (targetId: string) => { if (!user) return; try { const r = await toggleFollow(user.id, targetId); setFollowMap((m) => ({ ...m, [targetId]: r.following })); } catch (e) { console.error(e); } };

  return (
    <div>
      <header style={{ position: 'sticky', top: 0, zIndex: 20, background: 'var(--overlay)', backdropFilter: 'blur(14px)', borderBottom: '1px solid var(--border)' }}>
        <div style={{ padding: '16px 20px 10px 20px' }}>
          <h1 className="page-title" style={{ margin: '0 0 14px 0' }}>Explorar</h1>
          <form onSubmit={onSearch} style={{ position: 'relative' }}>
            <Search size={18} style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-faint)' }} />
            <input className="vibe-input vibe-input-icon" placeholder="Buscar usuarios, publicaciones o hashtags" value={q} onChange={(e) => setQ(e.target.value)} />
          </form>
        </div>
        <div style={{ display: 'flex' }}>
          {([{ key: 'top', label: 'Destacado' }, { key: 'people', label: 'Personas' }, { key: 'posts', label: 'Publicaciones' }] as const).map((t) => {
            const active = tab === t.key;
            return <button key={t.key} onClick={() => setTab(t.key)} style={{ flex: 1, padding: '14px 16px', background: 'none', border: 'none', color: active ? 'var(--text)' : 'var(--text-muted)', fontWeight: active ? 700 : 500, cursor: 'pointer', position: 'relative', fontSize: 15, minHeight:44 }}>{t.label}{active && <span style={{ position: 'absolute', bottom: 0, left: '50%', transform: 'translateX(-50%)', width: 56, height: 3, borderRadius: 999, background: 'var(--text)' }} />}</button>;
          })}
        </div>
      </header>

      {error && <div style={{ padding: 20, color: 'var(--text-muted)', display:'flex', gap:8 }}><AlertCircle size={16}/><span>{error}</span></div>}
      {loading ? <div style={{ padding: 20, display:'grid', gap:12 }}>{[1,2,3].map(i=><div key={i} className="skeleton" style={{height:72}}/>)}</div> : (<>
      {(tab === 'top' && !q.trim()) && (
        <div style={{ padding: 20, borderBottom: '1px solid var(--border)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}><TrendingUp size={18} color="var(--text-muted)" /><h2 className="section-title" style={{ margin: 0 }}>Tendencias para ti</h2></div>
          {trends.length === 0 ? <p style={{ margin: 0, color: 'var(--text-muted)' }}>Aún no hay tendencias. Publica con hashtags para empezar.</p> : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
              {trends.map(([tag, count]) => <button key={tag} onClick={() => { setQ(tag); setSp({ q: tag }); }} style={{ textAlign: 'left', padding: 14, background: 'var(--bg-elev)', border: '1px solid var(--border)', borderRadius: 14, cursor: 'pointer' }}><div style={{ fontSize: 13, color: 'var(--text-faint)' }}>Tendencia</div><div style={{ fontSize: 16, fontWeight: 700, marginTop: 4, color: 'var(--text)' }}>{tag}</div><div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>{count} publicaciones</div></button>)}
            </div>
          )}
        </div>
      )}

      {(tab === 'top' || tab === 'people') && (
        <div style={{ borderBottom: tab === 'top' ? '1px solid var(--border)' : 'none' }}>
          <div style={{ padding: '16px 20px 8px 20px', display: 'flex', alignItems: 'center', gap: 8 }}><UserIcon size={18} color="var(--text-muted)" /><h2 className="section-title" style={{ margin: 0 }}>{q.trim() ? 'Personas' : 'Personas recomendadas'}</h2></div>
          {people.length === 0 ? <div style={{ padding: '20px', color: 'var(--text-muted)' }}>No se encontraron personas.</div> : people.map((u) => {
            const following = !!followMap[u.id];
            return (
              <div key={u.id} style={{ padding: '14px 20px', display: 'flex', alignItems: 'center', gap: 12, borderBottom: '1px solid var(--border-soft)' }}>
                <Link to={`/profile/${u.handle}`}><img src={u.avatar} alt={u.name} style={{ width: 46, height: 46, borderRadius: 14, objectFit: 'cover', background: '#2a2a2a' }} /></Link>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <Link to={`/profile/${u.handle}`} style={{ display: 'flex', alignItems: 'center', gap: 8 }}><span style={{ fontWeight: 700 }}>{u.name}</span>{u.kind === 'bot' && <span style={{ fontSize: 11, color: 'var(--text)', background: 'var(--bg-elev-2)', padding: '2px 8px', borderRadius: 999, border:'1px solid var(--border)' }}>Bot</span>}</Link>
                  <div style={{ color: 'var(--text-muted)', fontSize: 14 }}>@{u.handle}</div>
                  {u.bio && <div style={{ color: 'var(--text-muted)', fontSize: 14, marginTop: 4 }} className="line-clamp-2">{u.bio}</div>}
                </div>
                {user && user.id !== u.id && <button className={following ? 'vibe-btn vibe-btn-ghost' : 'vibe-btn vibe-btn-primary'} style={{ padding: '8px 14px' }} onClick={() => void doFollow(u.id)}>{following ? 'Siguiendo' : 'Seguir'}</button>}
              </div>
            );
          })}
        </div>
      )}

      {(tab === 'top' || tab === 'posts') && (
        <div>
          <div style={{ padding: '16px 20px 8px 20px' }}><h2 className="section-title" style={{ margin: 0 }}>{q.trim() ? 'Publicaciones' : 'Publicaciones recientes'}</h2></div>
          {filteredPosts.length === 0 ? <div style={{ padding: 24, color: 'var(--text-muted)' }}>No se encontraron publicaciones.</div> : filteredPosts.slice(0, 30).map((p) => <PostCard key={p.id} post={p} />)}
        </div>
      )}
      </>)}
    </div>
  );
}
