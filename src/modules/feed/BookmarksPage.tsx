import { useEffect, useState } from 'react';
import { PostCard } from '@/components/PostCard';
import { useAuth } from '@/hooks/useAuth';
import { listBookmarkedPosts } from '@/services/posts';
import { Bookmark, AlertCircle } from 'lucide-react';
import type { Post } from '@/types';

export default function BookmarksPage() {
  const { user } = useAuth();
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    (async () => {
      if (!user) { setPosts([]); setLoading(false); return; }
      setLoading(true); setError('');
      try { const r = await listBookmarkedPosts(user.id); if (alive) setPosts(r); }
      catch (e: any) { if (alive) setError(e?.message || 'No se pudieron cargar guardados.'); }
      finally { if (alive) setLoading(false); }
    })();
    return () => { alive = false; };
  }, [user?.id]);

  return (
    <div>
      <header className="page-header">
        <h1 className="page-title">Guardados</h1>
      </header>
      {error && <div style={{ padding: 20, color:'var(--text-muted)', display:'flex', gap:8 }}><AlertCircle size={16}/><span>{error}</span></div>}
      {loading ? <div style={{ padding:20, display:'grid', gap:12 }}>{[1,2,3].map(i=><div key={i} className="skeleton" style={{height:80}}/>)}</div> : posts.length === 0 ? (
        <div className="empty-state">
          <Bookmark size={24} style={{ margin: '0 auto 8px auto', display: 'block', color: 'var(--text-faint)' }} />
          <h3>Nada guardado aún</h3>
          <p>Guarda publicaciones para encontrarlas fácilmente aquí.</p>
        </div>
      ) : posts.map((p) => <PostCard key={p.id} post={p} />)}
    </div>
  );
}
