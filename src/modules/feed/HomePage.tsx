import { useMemo, useState } from 'react';
import { Composer } from '@/components/Composer';
import { PostCard } from '@/components/PostCard';
import { useAuth } from '@/hooks/useAuth';
import { useRefresh } from '@/hooks/useAppData';
import { getDb } from '@/lib/db';
import { Sparkles } from 'lucide-react';

export default function HomePage() {
  const { user } = useAuth();
  useRefresh();
  const [tab, setTab] = useState<'foryou' | 'following'>('foryou');
  const db = getDb();

  const posts = useMemo(() => {
    const all = db.posts.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const visible = all.filter((p) => !p.replyToPostId);
    if (tab === 'following' && user) {
      const followingIds = new Set(db.follows.filter((f) => f.followerId === user.id).map((f) => f.followingId));
      followingIds.add(user.id);
      return visible.filter((p) => followingIds.has(p.authorId));
    }
    return visible
      .map((p) => {
        const likes = db.likes.filter((l) => l.postId === p.id).length;
        const comments = db.comments.filter((c) => c.postId === p.id).length;
        const score = likes * 2 + comments * 3 + new Date(p.createdAt).getTime() / 1e11;
        return { p, score };
      })
      .sort((a, b) => b.score - a.score)
      .map((x) => x.p);
  }, [db, tab, user]);

  return (
    <div>
      <header style={{ position: 'sticky', top: 0, zIndex: 20, background: 'rgba(10,14,20,0.82)', backdropFilter: 'blur(14px)', borderBottom: '1px solid var(--border)' }}>
        <div style={{ padding: '16px 20px 10px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <h1 className="page-title" style={{ margin: 0 }}>Inicio</h1>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, color: 'var(--text-muted)', fontSize: 13 }}>
            <Sparkles size={16} color="var(--accent)" />
            <span className="hide-mobile">Tu feed de VIBE</span>
          </div>
        </div>
        <div style={{ display: 'flex' }}>
          {([
            { key: 'foryou', label: 'Para ti' },
            { key: 'following', label: 'Siguiendo' },
          ] as const).map((t) => {
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                style={{ flex: 1, padding: '14px 16px', background: 'none', border: 'none', color: active ? 'var(--text)' : 'var(--text-muted)', fontWeight: active ? 700 : 500, cursor: 'pointer', position: 'relative', fontSize: 15 }}
              >
                {t.label}
                {active && <span style={{ position: 'absolute', bottom: 0, left: '50%', transform: 'translateX(-50%)', width: 56, height: 3, borderRadius: 999, background: 'var(--accent)' }} />}
              </button>
            );
          })}
        </div>
      </header>

      <Composer />

      {posts.length === 0 ? (
        <div style={{ padding: '56px 24px', textAlign: 'center' }}>
          <div style={{ width: 64, height: 64, borderRadius: 20, background: 'rgba(59,111,240,0.12)', color: 'var(--accent)', display: 'grid', placeItems: 'center', margin: '0 auto 16px auto' }}>
            <Sparkles size={28} />
          </div>
          <h3 style={{ margin: '0 0 8px 0', fontSize: 20, fontWeight: 700 }}>Tu feed está tranquilo</h3>
          <p style={{ margin: 0, color: 'var(--text-muted)', lineHeight: 1.7, maxWidth: 360, marginInline: 'auto' }}>
            {tab === 'following' ? 'Cuando sigas a personas, sus publicaciones aparecerán aquí.' : 'Sé la primera persona en publicar algo hoy.'}
          </p>
        </div>
      ) : (
        <div>
          {posts.map((p) => <PostCard key={p.id} post={p} />)}
        </div>
      )}
      <style>{`@media (max-width: 700px){ .hide-mobile{display:none;} }`}</style>
    </div>
  );
}
