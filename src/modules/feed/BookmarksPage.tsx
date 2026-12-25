import { useMemo } from 'react';
import { PostCard } from '@/components/PostCard';
import { useAuth } from '@/hooks/useAuth';
import { useRefresh } from '@/hooks/useAppData';
import { getDb } from '@/lib/db';
import { Bookmark } from 'lucide-react';

export default function BookmarksPage() {
  const { user } = useAuth();
  useRefresh();
  const db = getDb();
  const posts = useMemo(() => {
    if (!user) return [];
    const ids = new Set(db.bookmarks.filter((b) => b.userId === user.id).map((b) => b.postId));
    return db.posts.filter((p) => ids.has(p.id)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [db, user]);

  return (
    <div>
      <header style={{ position: 'sticky', top: 0, zIndex: 20, background: 'rgba(10,14,20,0.82)', backdropFilter: 'blur(14px)', borderBottom: '1px solid var(--border)', padding: '16px 20px' }}>
        <h1 className="page-title" style={{ margin: 0 }}>Guardados</h1>
        <p style={{ margin: '4px 0 0 0', color: 'var(--text-muted)', fontSize: 14 }}>Publicaciones que guardaste para ver después.</p>
      </header>
      {posts.length === 0 ? (
        <div style={{ padding: '56px 24px', textAlign: 'center' }}>
          <div style={{ width: 64, height: 64, borderRadius: 20, background: 'rgba(59,111,240,0.12)', color: 'var(--accent)', display: 'grid', placeItems: 'center', margin: '0 auto 16px auto' }}>
            <Bookmark size={28} />
          </div>
          <h3 style={{ margin: '0 0 8px 0', fontSize: 20, fontWeight: 700 }}>Nada guardado aún</h3>
          <p style={{ margin: 0, color: 'var(--text-muted)', lineHeight: 1.7 }}>Guarda publicaciones para encontrarlas fácilmente aquí.</p>
        </div>
      ) : (
        posts.map((p) => <PostCard key={p.id} post={p} />)
      )}
    </div>
  );
}
