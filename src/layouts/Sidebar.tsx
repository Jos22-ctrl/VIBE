import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Bell, Bookmark, Compass, Home, Mail, Settings, User as UserIcon } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { listNotifications } from '@/services/notifications';
import { listConversations, getConversationMessages } from '@/services/messaging';
import { useEffect, useState } from 'react';
import { isNotificationEnabled } from '@/lib/notificationPrefs';

const navItems = [
  { to: '/', label: 'Inicio', icon: Home },
  { to: '/explore', label: 'Explorar', icon: Compass },
  { to: '/notifications', label: 'Notificaciones', icon: Bell },
  { to: '/messages', label: 'Mensajes', icon: Mail },
  { to: '/bookmarks', label: 'Guardados', icon: Bookmark },
  { to: '/settings', label: 'Configuración', icon: Settings },
];

function useBadges() {
  const { user, settings } = useAuth();
  const [unreadNotifs, setUnreadNotifs] = useState(0);
  const [unreadMsgs, setUnreadMsgs] = useState(0);

  useEffect(() => {
    const load = async () => {
      if (!user) { setUnreadNotifs(0); setUnreadMsgs(0); return; }
      try {
        const [notifs, convs] = await Promise.all([listNotifications(user.id), listConversations(user.id)]);
        setUnreadNotifs(notifs.filter((n) => !n.read && isNotificationEnabled(n.type, settings)).length);
        let msgCount = 0;
        for (const c of convs.slice(0, 15)) {
          const msgs = await getConversationMessages(c.id);
          msgCount += msgs.filter((m) => m.senderId !== user.id && !m.readBy.includes(user.id)).length;
        }
        setUnreadMsgs(msgCount);
      } catch { /* ignore badge errors */ }
    };
    void load();
    const h = () => { void load(); };
    window.addEventListener('vibe:refresh', h);
    window.addEventListener('vibe:messages-updated', h);
    return () => {
      window.removeEventListener('vibe:refresh', h);
      window.removeEventListener('vibe:messages-updated', h);
    };
  }, [user?.id, settings]);

  return { unreadNotifs, unreadMsgs };
}

export function Sidebar() {
  const { user } = useAuth();
  const location = useLocation();
  const { unreadNotifs, unreadMsgs } = useBadges();

  return (
    <aside className="left-rail" style={{ position: 'sticky', top: 0, alignSelf: 'start', height: '100dvh', padding: '12px 10px', borderRight: '1px solid var(--border)', background: 'var(--bg)', overflowY: 'auto' }}>
      <div className="left-rail-inner" style={{ display: 'flex', flexDirection: 'column', height: '100%', minWidth: 0 }}>
        <Link to="/" className="sidebar-brand" style={{ display: 'flex', alignItems: 'center', gap: 9, padding: '8px 10px', marginBottom: 10, width: 'fit-content' }}>
          <img src="/favicon.svg" alt="VIBE" style={{ width: 32, height: 32, borderRadius: 10, display: 'block' }} />
          <span style={{ fontSize: 21, fontWeight: 800, letterSpacing: '-0.02em' }} className="nav-label">VIBE</span>
        </Link>

        <nav style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = item.to === '/' ? location.pathname === '/' : location.pathname.startsWith(item.to);
            const badge = item.to === '/notifications' ? unreadNotifs : item.to === '/messages' ? unreadMsgs : 0;
            return (
              <NavLink key={item.to} to={item.to} title={item.label} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 11px', borderRadius: 10, color: active ? 'var(--text)' : 'var(--text-muted)', background: active ? 'var(--bg-elev-2)' : 'transparent', fontWeight: active ? 700 : 500, fontSize: 14, minHeight: 40, minWidth: 0, overflow: 'hidden' }}>
                <div style={{ position: 'relative', display: 'grid', placeItems: 'center', flex: '0 0 auto' }}>
                  <Icon size={20} />
                  {badge > 0 && <span style={{ position: 'absolute', top: -6, right: -8, minWidth: 16, height: 16, padding: '0 3px', borderRadius: 999, background: 'var(--text)', color: 'var(--bg)', fontSize: 9, fontWeight: 700, display: 'grid', placeItems: 'center', border: '2px solid var(--bg)' }}>{badge > 9 ? '9+' : badge}</span>}
                </div>
                <span className="nav-label" style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.label}</span>
              </NavLink>
            );
          })}
          {user && (
            <NavLink to={`/profile/${user.handle}`} title="Perfil" style={() => { const active = location.pathname === `/profile/${user.handle}`; return { display: 'flex', alignItems: 'center', gap: 12, padding: '10px 11px', borderRadius: 10, color: active ? 'var(--text)' : 'var(--text-muted)', background: active ? 'var(--bg-elev-2)' : 'transparent', fontWeight: active ? 700 : 500, fontSize: 14, minHeight: 40, minWidth: 0, overflow: 'hidden' }; }}>
              <div style={{ display: 'grid', placeItems: 'center', flex: '0 0 auto' }}><UserIcon size={20} /></div>
              <span className="nav-label" style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>Perfil</span>
            </NavLink>
          )}
        </nav>
      </div>
      <style>{`@media (max-width: 1100px) {
        .nav-label { display: none !important; }
        .left-rail { padding: 12px 6px !important; }
        .left-rail-inner { align-items: center; }
        .left-rail nav { width: 100%; align-items: center; }
        .left-rail nav a { width: 44px !important; justify-content: center !important; padding: 10px !important; gap: 0 !important; }
        .sidebar-brand { width: 44px; justify-content: center !important; padding: 8px 0 !important; }
      }`}</style>
    </aside>
  );
}

export function MobileNav() {
  const { user } = useAuth();
  const location = useLocation();
  const { unreadNotifs, unreadMsgs } = useBadges();
  const items = [
    { to: '/', icon: Home, badge: 0 },
    { to: '/explore', icon: Compass, badge: 0 },
    { to: '/notifications', icon: Bell, badge: unreadNotifs },
    { to: '/messages', icon: Mail, badge: unreadMsgs },
    { to: user ? `/profile/${user.handle}` : '/login', icon: UserIcon, badge: 0 },
  ];
  return (
    <nav className="mobile-nav" style={{ position: 'fixed', left: 0, right: 0, bottom: 0, minHeight: 58, background: 'var(--overlay)', backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)', borderTop: '1px solid var(--border)', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', alignItems: 'center', gap: 2, zIndex: 50, padding: '4px 6px calc(4px + env(safe-area-inset-bottom, 0px))' }}>
      {items.map((item) => {
        const Icon = item.icon;
        const active = item.to === '/' ? location.pathname === '/' : location.pathname.startsWith(item.to);
        return (
          <NavLink key={item.to} to={item.to} aria-label={item.to} style={{ color: active ? 'var(--text)' : 'var(--text-muted)', padding: 6, position: 'relative', display: 'grid', placeItems: 'center', borderRadius: 10, minWidth: 0, minHeight: 40, width: '100%' }}>
            <Icon size={20} />
            {item.badge > 0 && <span style={{ position: 'absolute', top: 2, right: 4, minWidth: 14, height: 14, borderRadius: 999, background: 'var(--text)', color: 'var(--bg)', fontSize: 9, fontWeight: 700, display: 'grid', placeItems: 'center' }}>{item.badge > 9 ? '9+' : item.badge}</span>}
          </NavLink>
        );
      })}
    </nav>
  );
}
