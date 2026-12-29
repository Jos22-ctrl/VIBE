import { useEffect, useMemo, useRef, useState } from 'react';
import { Composer } from '@/components/Composer';
import { PostCard } from '@/components/PostCard';
import { SearchBar } from '@/components/SearchBar';
import { useAuth } from '@/hooks/useAuth';
import { useRefresh } from '@/hooks/useAppData';
import { listPosts } from '@/services/posts';
import { AlertCircle } from 'lucide-react';
import type { Post } from '@/types';

export default function HomePage() {
  const { user } = useAuth();
  const refreshTick = useRefresh();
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
  }, [user?.id, refreshTick]);

  const visible = useMemo(() => posts.filter((p) => !p.replyToPostId), [posts]);

  return (
    <div>
      <header className="page-header" style={{ padding: '10px 14px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <h1 className="page-title">Inicio</h1>
          <SearchBar style={{ flex: 1, minWidth: 0 }} />
        </div>
      </header>

      <div className="fade-in"><Composer /></div>
      {error && <div style={{ padding: 20, color: 'var(--text-muted)', display:'flex', gap:8 }}><AlertCircle size={16}/><span>{error}</span></div>}
      {loading ? (
        <div style={{ padding: 20, display:'grid', gap: 12 }}>{[1,2,3].map(i => <div key={i} className="skeleton" style={{ height: 90 }} />)}</div>
      ) : visible.length === 0 ? (
        <div className="empty-state">
          <div style={{ width: 48, height: 48, borderRadius: 14, overflow: 'hidden', margin: '0 auto 10px auto', border:'1px solid var(--border)' }}>
            <img src="/favicon.svg" alt="VIBE" style={{ width: '100%', height: '100%', display: 'block' }} />
          </div>
          <h3>Aún no hay publicaciones</h3>
          <p>Sé la primera persona en publicar algo en VIBE.</p>
        </div>
      ) : (
        visible.map((p) => <PostCard key={p.id} post={p} />)
      )}
    </div>
  );
}
