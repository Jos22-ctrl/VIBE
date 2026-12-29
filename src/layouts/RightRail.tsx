import { Link, useNavigate } from 'react-router-dom';
import { TrendingUp } from 'lucide-react';
import { SearchBar } from '@/components/SearchBar';
import { isFollowing, toggleFollow, listSuggestedUsers } from '@/services/users';
import { listPosts } from '@/services/posts';
import { useAuth } from '@/hooks/useAuth';
import { emitRefresh, useRefresh } from '@/hooks/useAppData';
import { useEffect, useState } from 'react';
import type { User } from '@/types';

export function RightRail() {
  const { user, settings } = useAuth();
  const navigate = useNavigate();
  useRefresh();
  const [suggestions, setSuggestions] = useState<User[]>([]);
  const [followingMap, setFollowingMap] = useState<Record<string, boolean>>({});
  const [topics, setTopics] = useState<{ tag: string; count: number }[]>([]);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [u, posts] = await Promise.all([listSuggestedUsers(user?.id), listPosts()]);
        if (!alive) return;
        setSuggestions(u.slice(0, 3));
        const counts: Record<string, number> = {};
        posts.forEach((p) => (p.content.match(/#[a-zA-Z0-9_áéíóúñÁÉÍÓÚÑ]+/g) || []).forEach((t) => { const k = t.toLowerCase(); counts[k] = (counts[k] || 0) + 1; }));
        setTopics(Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([tag, count]) => ({ tag, count })));
        if (user) {
          const entries = await Promise.all(u.slice(0, 3).map(async (x) => [x.id, await isFollowing(user.id, x.id)] as const));
          if (alive) setFollowingMap(Object.fromEntries(entries));
        }
      } catch { /* keep quiet in rail */ }
    })();
    return () => { alive = false; };
  }, [user?.id]);

  return (
    <aside className="right-rail" style={{ position: 'sticky', top: 0, alignSelf: 'start', height: '100dvh', overflowY: 'auto', padding: '12px 14px', borderLeft: '1px solid var(--border)' }}>
      <SearchBar placeholder="Buscar" style={{ marginBottom: 12 }} />

      {settings?.privacy.showActivity !== false && topics.length > 0 && (
        <div className="vibe-card" style={{ padding: 12, marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 10 }}>
            <TrendingUp size={15} color="var(--text-muted)" />
            <h3 style={{ margin: 0, fontSize: 14, fontWeight: 800 }}>Tendencias</h3>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {topics.map((t) => (
              <button key={t.tag} onClick={() => navigate(`/explore?q=${encodeURIComponent(t.tag)}`)} style={{ background: 'none', border: 'none', padding: 0, textAlign: 'left', cursor: 'pointer' }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{t.tag}</div>
                <div style={{ fontSize: 12, color: 'var(--text-faint)' }}>{t.count} publicaciones</div>
              </button>
            ))}
          </div>
        </div>
      )}

      {suggestions.length > 0 && (
        <div className="vibe-card" style={{ padding: 12 }}>
          <h3 style={{ margin: '0 0 10px 0', fontSize: 14, fontWeight: 800 }}>A quién seguir</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {suggestions.map((u) => {
              const following = !!followingMap[u.id];
              return (
                <div key={u.id} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Link to={`/profile/${u.handle}`}><img src={u.avatar} alt={u.name} style={{ width: 36, height: 36, borderRadius: 10, objectFit: 'cover', background: '#2a2a2a' }} /></Link>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <Link to={`/profile/${u.handle}`} style={{ display: 'block', fontSize: 13, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{u.name}</Link>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>@{u.handle}</div>
                  </div>
                  {user && user.id !== u.id && <button className={following ? 'vibe-btn vibe-btn-ghost' : 'vibe-btn vibe-btn-primary'} style={{ padding: '6px 10px', fontSize: 12, minHeight: 32 }} onClick={async () => { try { const r = await toggleFollow(user.id, u.id); setFollowingMap((m) => ({ ...m, [u.id]: r.following })); emitRefresh(); } catch (e) { console.error(e); } }}>{following ? 'Siguiendo' : 'Seguir'}</button>}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </aside>
  );
}
