import { Link } from 'react-router-dom';
import { Bell, CheckCheck, Heart, MessageCircle, Repeat2, UserPlus, AtSign, Mail, Bot } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useRefresh, emitRefresh } from '@/hooks/useAppData';
import { listNotifications, markAllNotificationsRead, markNotificationRead } from '@/services/notifications';
import { getDb } from '@/lib/db';
import { timeAgo } from '@/lib/utils';

function iconFor(type: string) {
  switch (type) {
    case 'like': return <Heart size={18} color="#F0547A" />;
    case 'comment': return <MessageCircle size={18} color="#5A86F3" />;
    case 'repost': return <Repeat2 size={18} color="#34C78A" />;
    case 'follow': return <UserPlus size={18} color="#7EA1FF" />;
    case 'mention': return <AtSign size={18} color="#F2B14A" />;
    case 'message': return <Mail size={18} color="#8fb0ff" />;
    default: return <Bot size={18} color="#8fb0ff" />;
  }
}

export default function NotificationsPage() {
  const { user } = useAuth();
  useRefresh();
  const db = getDb();
  if (!user) return null;
  const notifications = listNotifications(user.id);

  return (
    <div>
      <header style={{ position: 'sticky', top: 0, zIndex: 20, background: 'rgba(10,14,20,0.82)', backdropFilter: 'blur(14px)', borderBottom: '1px solid var(--border)', padding: '16px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <div>
          <h1 className="page-title" style={{ margin: 0 }}>Notificaciones</h1>
          <p style={{ margin: '4px 0 0 0', color: 'var(--text-muted)', fontSize: 14 }}>Lo que está pasando en tu cuenta.</p>
        </div>
        {notifications.some((n) => !n.read) && (
          <button className="vibe-btn vibe-btn-ghost" style={{ padding: '9px 14px' }} onClick={() => { markAllNotificationsRead(user.id); emitRefresh(); }}>
            <CheckCheck size={16} /> Marcar todo leído
          </button>
        )}
      </header>

      {notifications.length === 0 ? (
        <div style={{ padding: '56px 24px', textAlign: 'center' }}>
          <div style={{ width: 64, height: 64, borderRadius: 20, background: 'rgba(59,111,240,0.12)', color: 'var(--accent)', display: 'grid', placeItems: 'center', margin: '0 auto 16px auto' }}>
            <Bell size={28} />
          </div>
          <h3 style={{ margin: '0 0 8px 0', fontSize: 20, fontWeight: 700 }}>Sin notificaciones</h3>
          <p style={{ margin: 0, color: 'var(--text-muted)', lineHeight: 1.7 }}>Cuando alguien interactúe contigo, lo verás aquí.</p>
        </div>
      ) : (
        notifications.map((n) => {
          const actor = n.actorId ? db.users.find((u) => u.id === n.actorId) : null;
          const targetLink = n.postId ? `/post/${n.postId}` : n.conversationId ? `/messages/${n.conversationId}` : (actor ? `/profile/${actor.handle}` : '#');
          return (
            <Link
              key={n.id}
              to={targetLink}
              onClick={() => { markNotificationRead(user.id, n.id); emitRefresh(); }}
              style={{ display: 'flex', gap: 14, padding: '16px 20px', borderBottom: '1px solid var(--border-soft)', textDecoration: 'none', background: n.read ? 'transparent' : 'rgba(59,111,240,0.04)' }}
            >
              <div style={{ width: 40, height: 40, borderRadius: 12, background: 'rgba(255,255,255,0.03)', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
                {iconFor(n.type)}
              </div>
              {actor ? (
                <img src={actor.avatar} alt={actor.name} style={{ width: 40, height: 40, borderRadius: 12, objectFit: 'cover', background: '#1a2332' }} />
              ) : (
                <div style={{ width: 40, height: 40 }} />
              )}
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontSize: 14, lineHeight: 1.6, color: 'var(--text)' }}>
                  {actor && <span style={{ fontWeight: 700 }}>{actor.name} </span>}
                  <span style={{ color: 'var(--text-muted)' }}>{n.message}</span>
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-faint)', marginTop: 4 }}>{timeAgo(n.createdAt)}</div>
              </div>
              {!n.read && <span style={{ width: 8, height: 8, borderRadius: 999, background: 'var(--accent)', alignSelf: 'center', flexShrink: 0 }} />}
            </Link>
          );
        })
      )}
    </div>
  );
}
