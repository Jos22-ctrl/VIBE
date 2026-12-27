import { useEffect, useMemo, useRef, useState } from 'react';
import { Composer } from '@/components/Composer';
import { PostCard } from '@/components/PostCard';
import { useAuth } from '@/hooks/useAuth';
import { useRefresh } from '@/hooks/useAppData';
import { listPosts } from '@/services/posts';
import { AlertCircle } from 'lucide-react';
import type { Post } from '@/types';

export default function HomePage() {
  const { user } = useAuth();
  const refreshTick = useRefresh();
  const [tab, setTab] = useState<'foryou' | 'following'>('foryou');
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const hasLoadedRef = useRef(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      const silent = hasLoadedRef.current;
      if (!silent) setLoading(true);
      setError('');
      try {
        const all = await listPosts();
        if (alive) setPosts(all);
      } catch (e: any) {
        if (alive && !silent) setError(e?.message || 'No se pudieron cargar publicaciones.');
      } finally {
        if (alive) { setLoading(false); hasLoadedRef.current = true; }
      }
    })();
    return () => { alive = false; };
  }, [tab, user?.id, refreshTick]);

  const visible = useMemo(() => posts.filter((p) => !p.replyToPostId), [posts]);

  return (
    <div>
      <header style={{ position: 'sticky', top: 0, zIndex: 20, background: 'var(--overlay)', backdropFilter: 'blur(14px)', borderBottom: '1px solid var(--border)' }}>
        <div style={{ padding: '16px 20px 10px 20px' }}>
          <h1 className="page-title" style={{ margin: 0, fontSize: 22 }}>Inicio</h1>
        </div>
        <div style={{ display: 'flex' }}>
          {([
            { key: 'foryou', label: 'Para ti' },
            { key: 'following', label: 'Siguiendo' },
          ] as const).map((t) => {
            const active = tab === t.key;
            return (
              <button key={t.key} onClick={() => setTab(t.key)} style={{ flex: 1, padding: '14px 16px', background: 'none', border: 'none', color: active ? 'var(--text)' : 'var(--text-muted)', fontWeight: active ? 700 : 500, cursor: 'pointer', position: 'relative', fontSize: 15, minHeight:44 }}>
                {t.label}
                {active && <span style={{ position: 'absolute', bottom: 0, left: '50%', transform: 'translateX(-50%)', width: 56, height: 3, borderRadius: 999, background: 'var(--text)' }} />}
              </button>
            );
          })}
        </div>
      </header>

      <Composer />
      {error && <div style={{ padding: 20, color: 'var(--text-muted)', display:'flex', gap:8 }}><AlertCircle size={16}/><span>{error}</span></div>}
      {loading ? (
        <div style={{ padding: 20, display:'grid', gap: 12 }}>{[1,2,3].map(i => <div key={i} className="skeleton" style={{ height: 90 }} />)}</div>
      ) : visible.length === 0 ? (
        <div className="empty-state">
          <div style={{ width: 64, height: 64, borderRadius: 18, overflow: 'hidden', margin: '0 auto 14px auto', border:'1px solid var(--border)' }}>
            <img src="/favicon.svg" alt="VIBE" style={{ width: '100%', height: '100%', display: 'block' }} />
          </div>
          <h3>{tab === 'following' ? 'Tu feed está tranquilo' : 'Aún no hay publicaciones'}</h3>
          <p>{tab === 'following' ? 'Cuando sigas a personas y publiquen, verás su contenido aquí.' : 'Sé la primera persona en publicar algo en VIBE.'}</p>
        </div>
      ) : (
        visible.map((p) => <PostCard key={p.id} post={p} />)
      )}
    </div>
  );
}
