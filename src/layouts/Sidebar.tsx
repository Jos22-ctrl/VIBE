import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Bell, Bookmark, Compass, Home, LogOut, Mail, PenSquare, Settings, User as UserIcon, ChevronRight } from 'lucide-react';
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

export function Sidebar() {
  const { user, settings, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [unreadNotifs, setUnreadNotifs] = useState(0);
  const [unreadMsgs, setUnreadMsgs] = useState(0);
  const [pinnedOpen, setPinnedOpen] = useState(false);

  const focusMode = location.pathname.startsWith('/settings') || location.pathname.startsWith('/messages') || location.pathname.startsWith('/profile');
  const collapsed = focusMode && !pinnedOpen;

  const loadBadges = async () => {
    if (!user) { setUnreadNotifs(0); setUnreadMsgs(0); return; }
    try {
      const [notifs, convs] = await Promise.all([listNotifications(user.id), listConversations(user.id)]);
      setUnreadNotifs(notifs.filter((n) => !n.read && isNotificationEnabled(n.type, settings)).length);
      let msgCount = 0;
      for (const c of convs.slice(0, 20)) {
        const msgs = await getConversationMessages(c.id);
        msgCount += msgs.filter((m) => m.senderId !== user.id && !m.readBy.includes(user.id)).length;
      }
      setUnreadMsgs(msgCount);
    } catch { /* ignore badge errors */ }
  };

  useEffect(() => { void loadBadges(); }, [user?.id, settings]);
  useEffect(() => {
    const h = () => { void loadBadges(); };
    window.addEventListener('vibe:refresh', h);
    window.addEventListener('vibe:messages-updated', h);
    return () => { window.removeEventListener('vibe:refresh', h); window.removeEventListener('vibe:messages-updated', h); };
  }, [user?.id]);
  useEffect(() => { setPinnedOpen(false); }, [location.pathname]);

  return (
    <>
      {collapsed && <div className="sidebar-hover-zone" onMouseEnter={() => setPinnedOpen(true)} />}
      {focusMode && (
        <button className="sidebar-touch-handle" aria-label="Abrir menú" onClick={() => setPinnedOpen((v) => !v)}>
          <ChevronRight size={18} style={{ transform: pinnedOpen ? 'rotate(180deg)' : 'none', transition: 'transform .2s ease' }} />
        </button>
      )}
      {focusMode && pinnedOpen && <div className="sidebar-backdrop" onClick={() => setPinnedOpen(false)} />}
      <aside
        className={`left-rail ${collapsed ? 'left-rail-collapsed' : ''} ${focusMode ? 'left-rail-focus' : ''}`}
        onMouseEnter={() => { if (focusMode) setPinnedOpen(true); }}
        onMouseLeave={() => { if (focusMode) setPinnedOpen(false); }}
        style={{ position: 'sticky', top: 0, alignSelf: 'start', height: '100dvh', padding: '16px 12px 20px 12px', borderRight: '1px solid var(--border)', background: 'var(--bg)', zIndex: 40, transition: 'transform .28s ease, opacity .28s ease, width .28s ease', width: collapsed ? 0 : undefined, overflowY: 'auto', overflowX: 'hidden' }}
      >
        <div className="left-rail-inner" style={{ display: 'flex', flexDirection: 'column', height: '100%', minWidth: 0, width: '100%' }}>
          <Link to="/" className="sidebar-brand" style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', marginBottom: 10, width: 'fit-content' }}>
            <img src="/favicon.svg" alt="VIBE" style={{ width: 38, height: 38, borderRadius: 12, display: 'block', flex: '0 0 auto' }} />
            <span style={{ fontSize: 24, fontWeight: 800, letterSpacing: '-0.02em' }} className="brand-text">VIBE</span>
          </Link>

          <nav style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = item.to === '/' ? location.pathname === '/' : location.pathname.startsWith(item.to);
              const badge = item.to === '/notifications' ? unreadNotifs : item.to === '/messages' ? unreadMsgs : 0;
              return (
                <NavLink key={item.to} to={item.to} title={item.label} style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '12px 14px', borderRadius: 14, color: active ? 'var(--text)' : 'var(--text-muted)', background: active ? 'var(--bg-elev-2)' : 'transparent', fontWeight: active ? 700 : 500, transition: 'all .18s ease', position: 'relative', minHeight: 44, minWidth: 0, overflow: 'hidden' }}>
                  <div style={{ position: 'relative', display: 'grid', placeItems: 'center', flex: '0 0 auto' }}>
                    <Icon size={22} />
                    {badge > 0 && <span style={{ position: 'absolute', top: -6, right: -8, minWidth: 18, height: 18, padding: '0 4px', borderRadius: 999, background: 'var(--text)', color: 'var(--bg)', fontSize: 10, fontWeight: 700, display: 'grid', placeItems: 'center', border: '2px solid var(--bg)' }}>{badge > 9 ? '9+' : badge}</span>}
                  </div>
                  <span className="nav-label" style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.label}</span>
                </NavLink>
              );
            })}
            {user && (
              <NavLink to={`/profile/${user.handle}`} title="Perfil" style={() => { const active = location.pathname === `/profile/${user.handle}`; return { display: 'flex', alignItems: 'center', gap: 14, padding: '12px 14px', borderRadius: 14, color: active ? 'var(--text)' : 'var(--text-muted)', background: active ? 'var(--bg-elev-2)' : 'transparent', fontWeight: active ? 700 : 500, minHeight: 44, minWidth: 0, overflow: 'hidden' }; }}>
                <div style={{ display: 'grid', placeItems: 'center', flex: '0 0 auto' }}><UserIcon size={22} /></div>
                <span className="nav-label" style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>Perfil</span>
              </NavLink>
            )}
          </nav>

          <button className="vibe-btn vibe-btn-primary sidebar-post-btn" title="Publicar" style={{ marginTop: 18, width: '100%', padding: '14px 18px', fontSize: 15, minWidth: 0 }} onClick={() => { if (location.pathname !== '/') navigate('/'); setTimeout(() => document.getElementById('composer-input')?.focus(), 100); }}>
            <PenSquare size={18} />
            <span className="nav-label">Publicar</span>
          </button>

          <div style={{ marginTop: 'auto' }} />
          {user && (
            <div className="sidebar-user-card" style={{ padding: 10, borderRadius: 16, border: '1px solid var(--border)', background: 'rgba(255,255,255,0.02)', display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
              <img src={user.avatar} alt={user.name} style={{ width: 40, height: 40, borderRadius: 12, objectFit: 'cover', background: '#2a2a2a', flex: '0 0 auto' }} />
              <div style={{ minWidth: 0, flex: 1 }} className="nav-label">
                <div style={{ fontSize: 14, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{user.name}</div>
                <div style={{ fontSize: 13, color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>@{user.handle}</div>
              </div>
              <button onClick={async () => { await logout(); navigate('/login'); }} title="Cerrar sesión" style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 8, borderRadius: 10, display: 'grid', placeItems: 'center', minWidth: 44, minHeight: 44, flex: '0 0 auto' }}>
                <LogOut size={18} />
              </button>
            </div>
          )}
        </div>
        <style>{`
          @media (max-width: 1200px) {
            .nav-label, .brand-text { display: none !important; }
            .left-rail { padding: 16px 8px 20px 8px !important; }
            .left-rail-inner { min-width: 0 !important; align-items: center; width: 100%; }
            .left-rail nav { width: 100%; align-items: center; }
            .left-rail nav a { justify-content: center !important; width: 52px !important; max-width: 52px !important; padding: 12px !important; gap: 0 !important; margin-left: auto; margin-right: auto; }
            .sidebar-brand { justify-content: center !important; width: 52px; padding: 10px 0 !important; margin-left: auto; margin-right: auto; }
            .sidebar-post-btn { padding: 12px !important; width: 52px !important; min-width: 52px !important; margin-left: auto; margin-right: auto; justify-content: center !important; }
            .sidebar-user-card { width: 52px !important; padding: 8px !important; justify-content: center !important; flex-direction: column; gap: 8px !important; margin-left: auto; margin-right: auto; }
            .sidebar-user-card > img { width: 36px !important; height: 36px !important; }
          }
          @media (max-width: 700px) {
            .left-rail-inner { align-items: stretch; }
            .left-rail nav { align-items: stretch; }
            .left-rail nav a { width: auto !important; max-width: none !important; justify-content: flex-start !important; gap: 14px !important; padding: 12px 14px !important; }
            .sidebar-brand { width: auto; justify-content: flex-start !important; }
            .sidebar-user-card { width: auto !important; flex-direction: row; }
          }
        `}</style>
      </aside>
    </>
  );
}

export function MobileNav() {
  const { user, settings } = useAuth();
  const location = useLocation();
  const [unreadNotifs, setUnreadNotifs] = useState(0);
  const [unreadMsgs, setUnreadMsgs] = useState(0);
  useEffect(() => {
    const load = async () => {
      if (!user) return;
      try {
        const [notifs, convs] = await Promise.all([listNotifications(user.id), listConversations(user.id)]);
        setUnreadNotifs(notifs.filter((n) => !n.read && isNotificationEnabled(n.type, settings)).length);
        let msgCount = 0; for (const c of convs.slice(0, 15)) { const msgs = await getConversationMessages(c.id); msgCount += msgs.filter((m)=>m.senderId!==user.id && !m.readBy.includes(user.id)).length; }
        setUnreadMsgs(msgCount);
      } catch {}
    };
    void load();
    const h = () => { void load(); };
    window.addEventListener('vibe:refresh', h); window.addEventListener('vibe:messages-updated', h);
    return () => { window.removeEventListener('vibe:refresh', h); window.removeEventListener('vibe:messages-updated', h); };
  }, [user?.id, settings]);
  const items = [
    { to: '/', icon: Home, badge: 0 },
    { to: '/explore', icon: Compass, badge: 0 },
    { to: '/notifications', icon: Bell, badge: unreadNotifs },
    { to: '/messages', icon: Mail, badge: unreadMsgs },
    { to: user ? `/profile/${user.handle}` : '/login', icon: UserIcon, badge: 0 },
  ];
  return (
    <nav className="mobile-nav" style={{ position: 'fixed', left: 0, right: 0, bottom: 0, minHeight: 68, background: 'var(--overlay)', backdropFilter: 'blur(14px)', WebkitBackdropFilter: 'blur(14px)', borderTop: '1px solid var(--border)', display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', alignItems: 'center', gap: 2, zIndex: 50, padding: '8px 8px calc(8px + env(safe-area-inset-bottom, 0px))' }}>
      {items.map((item) => {
        const Icon = item.icon;
        const active = item.to === '/' ? location.pathname === '/' : location.pathname.startsWith(item.to);
        return (
          <NavLink key={item.to} to={item.to} aria-label={item.to} style={{ color: active ? 'var(--text)' : 'var(--text-muted)', padding: 8, position: 'relative', display: 'grid', placeItems: 'center', borderRadius: 12, minWidth: 0, minHeight: 44, width: '100%' }}>
            <Icon size={24} />
            {item.badge > 0 && <span style={{ position: 'absolute', top: 4, right: 2, minWidth: 16, height: 16, borderRadius: 999, background: 'var(--text)', color: 'var(--bg)', fontSize: 9, fontWeight: 700, display: 'grid', placeItems: 'center' }}>{item.badge > 9 ? '9+' : item.badge}</span>}
          </NavLink>
        );
      })}
    </nav>
  );
}




