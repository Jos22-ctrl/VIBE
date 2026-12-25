import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell, Bookmark, Compass, Home, LogOut, Mail, PenSquare, Settings, User as UserIcon,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { unreadNotificationsCount } from '@/services/notifications';
import { unreadMessagesCount } from '@/services/messaging';
import { useEffect, useState } from 'react';

const navItems = [
  { to: '/', label: 'Inicio', icon: Home },
  { to: '/explore', label: 'Explorar', icon: Compass },
  { to: '/notifications', label: 'Notificaciones', icon: Bell },
  { to: '/messages', label: 'Mensajes', icon: Mail },
  { to: '/bookmarks', label: 'Guardados', icon: Bookmark },
  { to: '/settings', label: 'Configuración', icon: Settings },
];

export function Sidebar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [, setTick] = useState(0);
  useEffect(() => {
    const h = () => setTick((t) => t + 1);
    window.addEventListener('vibe:refresh', h);
    window.addEventListener('vibe:messages-updated', h);
    window.addEventListener('storage', h);
    return () => {
      window.removeEventListener('vibe:refresh', h);
      window.removeEventListener('vibe:messages-updated', h);
      window.removeEventListener('storage', h);
    };
  }, []);

  const unreadNotifs = user ? unreadNotificationsCount(user.id) : 0;
  const unreadMsgs = user ? unreadMessagesCount(user.id) : 0;

  return (
    <aside className="left-rail" style={{ position: 'sticky', top: 0, alignSelf: 'start', height: '100vh', padding: '16px 12px 20px 16px', borderRight: '1px solid var(--border)' }}>
      <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
        <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', marginBottom: 10, width: 'fit-content' }}>
          <div style={{ width: 38, height: 38, borderRadius: 12, background: 'linear-gradient(135deg,#5A86F3,#2F5FDB)', display: 'grid', placeItems: 'center', boxShadow: '0 8px 24px rgba(59,111,240,.35)' }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M3 7c3 0 4.5 2 9 2s6-2 9-2" stroke="white" strokeWidth="1.8" strokeLinecap="round"/>
              <path d="M3 12c3 0 4.5 2 9 2s6-2 9-2" stroke="white" strokeWidth="1.8" strokeLinecap="round" opacity=".85"/>
              <path d="M3 17c3 0 4.5 2 9 2s6-2 9-2" stroke="white" strokeWidth="1.8" strokeLinecap="round" opacity=".65"/>
            </svg>
          </div>
          <span style={{ fontSize: 24, fontWeight: 800, letterSpacing: '-0.02em' }} className="brand-text">VIBE</span>
        </Link>

        <nav style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = item.to === '/' ? location.pathname === '/' : location.pathname.startsWith(item.to);
            const badge = item.to === '/notifications' ? unreadNotifs : item.to === '/messages' ? unreadMsgs : 0;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                style={{
                  display: 'flex', alignItems: 'center', gap: 14, padding: '12px 14px', borderRadius: 14,
                  color: active ? 'var(--text)' : 'var(--text-muted)',
                  background: active ? 'rgba(59,111,240,0.10)' : 'transparent',
                  fontWeight: active ? 700 : 500, transition: 'all .18s ease', position: 'relative'
                }}
                onMouseEnter={(e) => { if (!active) e.currentTarget.style.background = 'var(--bg-hover)'; }}
                onMouseLeave={(e) => { if (!active) e.currentTarget.style.background = 'transparent'; }}
              >
                <div style={{ position: 'relative', display: 'grid', placeItems: 'center' }}>
                  <Icon size={22} />
                  {badge > 0 && (
                    <span style={{ position: 'absolute', top: -6, right: -8, minWidth: 18, height: 18, padding: '0 4px', borderRadius: 999, background: 'var(--accent)', color: 'white', fontSize: 10, fontWeight: 700, display: 'grid', placeItems: 'center', border: '2px solid var(--bg)' }}>
                      {badge > 9 ? '9+' : badge}
                    </span>
                  )}
                </div>
                <span className="nav-label">{item.label}</span>
              </NavLink>
            );
          })}
          {user && (
            <NavLink
              to={`/profile/${user.handle}`}
              style={() => {
                const active = location.pathname === `/profile/${user.handle}`;
                return {
                  display: 'flex', alignItems: 'center', gap: 14, padding: '12px 14px', borderRadius: 14,
                  color: active ? 'var(--text)' : 'var(--text-muted)',
                  background: active ? 'rgba(59,111,240,0.10)' : 'transparent',
                  fontWeight: active ? 700 : 500, transition: 'all .18s ease'
                };
              }}
            >
              <UserIcon size={22} />
              <span className="nav-label">Perfil</span>
            </NavLink>
          )}
        </nav>

        <button
          className="vibe-btn vibe-btn-primary"
          style={{ marginTop: 18, width: '100%', padding: '14px 18px', fontSize: 15 }}
          onClick={() => {
            if (location.pathname !== '/') navigate('/');
            setTimeout(() => document.getElementById('composer-input')?.focus(), 100);
          }}
        >
          <PenSquare size={18} />
          <span className="nav-label">Publicar</span>
        </button>

        <div style={{ marginTop: 'auto' }} />
        {user && (
          <div style={{ padding: 10, borderRadius: 16, border: '1px solid var(--border)', background: 'rgba(255,255,255,0.02)', display: 'flex', alignItems: 'center', gap: 10 }}>
            <img src={user.avatar} alt={user.name} style={{ width: 40, height: 40, borderRadius: 12, objectFit: 'cover', background: '#1a2332' }} />
            <div style={{ minWidth: 0, flex: 1 }} className="nav-label">
              <div style={{ fontSize: 14, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{user.name}</div>
              <div style={{ fontSize: 13, color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>@{user.handle}</div>
            </div>
            <button
              onClick={async () => { await logout(); navigate('/login'); }}
              title="Cerrar sesión"
              style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 8, borderRadius: 10, display: 'grid', placeItems: 'center' }}
              onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--bg-hover)'; e.currentTarget.style.color = 'var(--text)'; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--text-muted)'; }}
            >
              <LogOut size={18} />
            </button>
          </div>
        )}
      </div>
      <style>{`
        @media (max-width: 1200px) {
          .nav-label, .brand-text { display: none !important; }
          .left-rail .vibe-btn-primary { padding: 14px !important; width: auto !important; }
        }
      `}</style>
    </aside>
  );
}

export function MobileNav() {
  const { user } = useAuth();
  const location = useLocation();
  const [, setTick] = useState(0);
  useEffect(() => {
    const h = () => setTick((t) => t + 1);
    window.addEventListener('vibe:refresh', h); window.addEventListener('vibe:messages-updated', h);
    return () => { window.removeEventListener('vibe:refresh', h); window.removeEventListener('vibe:messages-updated', h); };
  }, []);
  const unreadNotifs = user ? unreadNotificationsCount(user.id) : 0;
  const unreadMsgs = user ? unreadMessagesCount(user.id) : 0;
  const items = [
    { to: '/', icon: Home, badge: 0 },
    { to: '/explore', icon: Compass, badge: 0 },
    { to: '/notifications', icon: Bell, badge: unreadNotifs },
    { to: '/messages', icon: Mail, badge: unreadMsgs },
    { to: user ? `/profile/${user.handle}` : '/login', icon: UserIcon, badge: 0 },
  ];
  return (
    <nav className="mobile-nav" style={{ position: 'fixed', left: 0, right: 0, bottom: 0, height: 68, background: 'rgba(10,14,20,0.92)', backdropFilter: 'blur(14px)', borderTop: '1px solid var(--border)', alignItems: 'center', justifyContent: 'space-around', zIndex: 50, padding: '0 8px env(safe-area-inset-bottom)' }}>
      {items.map((item) => {
        const Icon = item.icon;
        const active = item.to === '/' ? location.pathname === '/' : location.pathname.startsWith(item.to);
        return (
          <NavLink key={item.to} to={item.to} style={{ color: active ? 'var(--accent)' : 'var(--text-muted)', padding: 10, position: 'relative', display: 'grid', placeItems: 'center', borderRadius: 12 }}>
            <Icon size={24} />
            {item.badge > 0 && <span style={{ position: 'absolute', top: 4, right: 2, minWidth: 16, height: 16, borderRadius: 999, background: 'var(--accent)', color: 'white', fontSize: 9, fontWeight: 700, display: 'grid', placeItems: 'center' }}>{item.badge > 9 ? '9+' : item.badge}</span>}
          </NavLink>
        );
      })}
    </nav>
  );
}

