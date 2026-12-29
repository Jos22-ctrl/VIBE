import { Link } from 'react-router-dom';
import { Bell, CheckCheck, Heart, MessageCircle, Repeat2, UserPlus, AtSign, Mail, Bot, AlertCircle } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { emitRefresh } from '@/hooks/useAppData';
import { listNotifications, markAllNotificationsRead, markNotificationRead, subscribeToNotifications } from '@/services/notifications';
import { getUserById, approveFollowRequest, rejectFollowRequest } from '@/services/users';
import { timeAgo } from '@/lib/utils';
import { isNotificationEnabled } from '@/lib/notificationPrefs';
import { useEffect, useState } from 'react';
import type { Notification, User } from '@/types';

function iconFor(type: string) {
  switch (type) {
    case 'like': return <Heart size={18} />;
    case 'comment': return <MessageCircle size={18} />;
    case 'repost': return <Repeat2 size={18} />;
    case 'follow': return <UserPlus size={18} />;
    case 'mention': return <AtSign size={18} />;
    case 'message': return <Mail size={18} />;
    default: return <Bot size={18} />;
  }
}

export default function NotificationsPage() {
  const { user, settings } = useAuth();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [actors, setActors] = useState<Record<string, User>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');

  const load = async () => {
    if (!user) return;
    setLoading(true); setError('');
    try {
      const n = await listNotifications(user.id);
      setNotifications(n);
      const map: Record<string, User> = {};
      for (const it of n) { if (it.actorId && !map[it.actorId]) { const u = await getUserById(it.actorId); if (u) map[it.actorId] = u; } }
      setActors(map);
    } catch (e: any) { setError(e?.message || 'No se pudieron cargar notificaciones.'); }
    finally { setLoading(false); }
  };

  useEffect(() => { void load(); }, [user?.id]);
  useEffect(() => { if (!user) return; const unsub = subscribeToNotifications(user.id, () => { void load(); }); return unsub; }, [user?.id]);

  if (!user) return null;

  const visibleNotifications = notifications.filter((n) => isNotificationEnabled(n.type, settings));

  const act = async (id: string, fn: () => Promise<void>) => {
    setBusy(id); setError('');
    try { await fn(); await load(); emitRefresh(); }
    catch (e: any) { setError(e?.message || 'No se pudo completar la acción.'); }
    finally { setBusy(''); }
  };

  return (
    <div>
      <header style={{ position: 'sticky', top: 0, zIndex: 20, background: 'var(--overlay)', backdropFilter: 'blur(14px)', borderBottom: '1px solid var(--border)', padding: '16px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <div>
          <h1 className="page-title" style={{ margin: 0 }}>Notificaciones</h1>
          <p style={{ margin: '4px 0 0 0', color: 'var(--text-muted)', fontSize: 14 }}>Lo que está pasando en tu cuenta.</p>
        </div>
        {visibleNotifications.some((n) => !n.read) && <button className="vibe-btn vibe-btn-ghost" style={{ padding: '9px 14px' }} onClick={async () => { try { await markAllNotificationsRead(user.id); await load(); emitRefresh(); } catch(e:any){ setError(e?.message||'Error'); } }}><CheckCheck size={16} /> Marcar todo leído</button>}
      </header>

      {error && <div style={{ padding: 20, color: 'var(--text-muted)', display:'flex', gap:8 }}><AlertCircle size={16}/><span>{error}</span></div>}
      {loading ? <div style={{ padding: 20, display:'grid', gap:10 }}>{[1,2,3].map(i=><div key={i} className="skeleton" style={{height:64}}/>)}</div> : visibleNotifications.length === 0 ? (
        <div className="empty-state">
          <div style={{ width: 64, height: 64, borderRadius: 20, background: 'var(--bg-elev-2)', border:'1px solid var(--border)', display: 'grid', placeItems: 'center', margin: '0 auto 16px auto' }}><Bell size={28} /></div>
          <h3>Sin notificaciones</h3>
          <p>Cuando alguien interactúe contigo, lo verás aquí.</p>
        </div>
      ) : visibleNotifications.map((n) => {
        const actor = n.actorId ? actors[n.actorId] : null;
        const targetLink = n.postId ? `/post/${n.postId}` : n.conversationId ? `/messages/${n.conversationId}` : (actor ? `/profile/${actor.handle}` : '#');
        const isFollowRequest = n.type === 'follow' && n.message.includes('solicitó seguirte');
        return (
          <div key={n.id} style={{ display: 'flex', gap: 14, padding: '16px 20px', borderBottom: '1px solid var(--border-soft)', background: n.read ? 'transparent' : 'var(--bg-elev)', alignItems:'flex-start' }}>
            <div style={{ width: 40, height: 40, borderRadius: 12, background: 'var(--bg-elev-2)', border:'1px solid var(--border)', display: 'grid', placeItems: 'center', flexShrink: 0, color:'var(--text)' }}>{iconFor(n.type)}</div>
            {actor ? <img src={actor.avatar} alt={actor.name} style={{ width: 40, height: 40, borderRadius: 12, objectFit: 'cover', background: '#2a2a2a' }} /> : <div style={{ width: 40, height: 40 }} />}
            <div style={{ minWidth: 0, flex: 1 }}>
              <Link to={targetLink} onClick={() => { void markNotificationRead(user.id, n.id).then(()=>emitRefresh()).catch(console.error); }} style={{ fontSize: 14, lineHeight: 1.6, color: 'var(--text)', textDecoration:'none' }}>
                {actor && <span style={{ fontWeight: 700 }}>{actor.name} </span>}<span style={{ color: 'var(--text-muted)' }}>{n.message}</span>
              </Link>
              <div style={{ fontSize: 12, color: 'var(--text-faint)', marginTop: 4 }}>{timeAgo(n.createdAt)}</div>
              {isFollowRequest && actor && (
                <div style={{ display:'flex', gap:8, marginTop:10, flexWrap:'wrap' }}>
                  <button className="vibe-btn vibe-btn-primary" style={{ padding:'8px 12px', minHeight:36 }} disabled={busy===n.id} onClick={() => void act(n.id, async () => { await approveFollowRequest(actor.id); await markNotificationRead(user.id, n.id); })}>Aprobar</button>
                  <button className="vibe-btn vibe-btn-ghost" style={{ padding:'8px 12px', minHeight:36 }} disabled={busy===n.id} onClick={() => void act(n.id, async () => { await rejectFollowRequest(actor.id); await markNotificationRead(user.id, n.id); })}>Rechazar</button>
                </div>
              )}
            </div>
            {!n.read && <span style={{ width: 8, height: 8, borderRadius: 999, background: 'var(--text)', alignSelf: 'center', flexShrink: 0 }} />}
          </div>
        );
      })}
    </div>
  );
}
