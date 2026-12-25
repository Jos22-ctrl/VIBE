import { Link, useNavigate } from 'react-router-dom';
import { Search, TrendingUp } from 'lucide-react';
import { getDb } from '@/lib/db';
import { isFollowing, toggleFollow } from '@/services/users';
import { useAuth } from '@/hooks/useAuth';
import { emitRefresh } from '@/hooks/useAppData';
import { useState } from 'react';
import { isSupabaseMode } from '@/services/index';

function trendingTopics() {
  const db = getDb();
  const counts: Record<string, number> = {};
  db.posts.forEach((p) => {
    const tags = p.content.match(/#[a-zA-Z0-9_áéíóúñÁÉÍÓÚÑ]+/g) || [];
    tags.forEach((t) => { const k = t.toLowerCase(); counts[k] = (counts[k] || 0) + 1; });
  });
  if (Object.keys(counts).length === 0) return [] as { tag: string; count: number }[];
  return Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([tag, count]) => ({ tag, count }));
}

export function RightRail() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const db = getDb();
  const topics = trendingTopics();
  const suggestions = db.users
    .filter((u) => u.id !== user?.id && u.kind === 'person')
    .slice(0, 3);

  return (
    <aside className="right-rail" style={{ position: 'sticky', top: 0, alignSelf: 'start', height: '100vh', overflowY: 'auto', padding: '16px 20px 24px 16px', borderLeft: '1px solid var(--border)' }}>
      <form
        onSubmit={(e) => { e.preventDefault(); if (q.trim()) navigate(`/explore?q=${encodeURIComponent(q.trim())}`); }}
        style={{ position: 'relative', marginBottom: 18 }}
      >
        <Search size={18} style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-faint)' }} />
        <input className="vibe-input vibe-input-icon" placeholder="Buscar en VIBE" value={q} onChange={(e) => setQ(e.target.value)} />
      </form>

      <div className="vibe-card" style={{ padding: 16, marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
          <TrendingUp size={18} color="var(--accent)" />
          <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>Tendencias</h3>
        </div>
        {topics.length === 0 ? (
          <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: 14, lineHeight: 1.6 }}>Aún no hay tendencias. Cuando haya publicaciones con hashtags, aparecerán aquí.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {topics.map((t) => (
              <button key={t.tag} onClick={() => navigate(`/explore?q=${encodeURIComponent(t.tag)}`)} style={{ background: 'none', border: 'none', padding: 0, textAlign: 'left', cursor: 'pointer' }}>
                <div style={{ fontSize: 13, color: 'var(--text-faint)' }}>Tendencia en VIBE</div>
                <div style={{ fontSize: 15, fontWeight: 700, marginTop: 2, color: 'var(--text)' }}>{t.tag}</div>
                <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 2 }}>{t.count} publicaciones</div>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="vibe-card" style={{ padding: 16, marginBottom: 16 }}>
        <h3 style={{ margin: '0 0 14px 0', fontSize: 18, fontWeight: 800 }}>A quién seguir</h3>
        {suggestions.length === 0 ? (
          <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: 14, lineHeight: 1.6 }}>Cuando haya más personas en VIBE, verás recomendaciones aquí.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {suggestions.map((u) => {
              const following = user ? isFollowing(user.id, u.id) : false;
              return (
                <div key={u.id} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <Link to={`/profile/${u.handle}`}>
                    <img src={u.avatar} alt={u.name} style={{ width: 42, height: 42, borderRadius: 14, objectFit: 'cover', background: '#1a2332' }} />
                  </Link>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <Link to={`/profile/${u.handle}`} style={{ display: 'block', fontSize: 14, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{u.name}</Link>
                    <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>@{u.handle}</div>
                  </div>
                  {user && user.id !== u.id && (
                    <button
                      className={following ? 'vibe-btn vibe-btn-ghost' : 'vibe-btn vibe-btn-primary'}
                      style={{ padding: '8px 14px', fontSize: 13 }}
                      onClick={() => { toggleFollow(user.id, u.id); emitRefresh(); }}
                    >
                      {following ? 'Siguiendo' : 'Seguir'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="vibe-card" style={{ padding: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
          <div style={{ width: 10, height: 10, borderRadius: 999, background: isSupabaseMode() ? '#34C78A' : '#F2B14A', boxShadow: `0 0 0 4px ${isSupabaseMode() ? 'rgba(52,199,138,.12)' : 'rgba(242,177,74,.12)'}` }} />
          <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>{isSupabaseMode() ? 'Conectado a Supabase' : 'Modo local (Supabase listo para conectar)'}</span>
        </div>
        <p style={{ margin: 0, fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.6 }}>
          {isSupabaseMode()
            ? 'VIBE está usando Supabase como backend.'
            : 'Configura VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY en tu .env para activar el backend real.'}
        </p>
      </div>
    </aside>
  );
}
