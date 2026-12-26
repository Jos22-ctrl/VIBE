import { Outlet, Navigate, useLocation } from 'react-router-dom';
import { Sidebar, MobileNav } from './Sidebar';
import { RightRail } from './RightRail';
import { useAuth } from '@/hooks/useAuth';

export function AppLayout() {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <div style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', background: 'var(--bg)', color: 'var(--text-muted)' }}>Cargando...</div>;
  if (!user) return <Navigate to="/login" replace />;
  const focusMode = location.pathname.startsWith('/settings') || location.pathname.startsWith('/messages') || location.pathname.startsWith('/profile');
  return (
    <div className={`vibe-shell ${focusMode ? 'vibe-shell-focus' : ''}`}>
      <Sidebar />
      <main className="vibe-main" style={{ minWidth: 0 }}>
        <Outlet />
      </main>
      <RightRail />
      <MobileNav />
    </div>
  );
}

export function AuthLayout() {
  const { user, loading } = useAuth();
  if (loading) return <div style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', background: 'var(--bg)', color: 'var(--text-muted)' }}>Cargando...</div>;
  if (user) return <Navigate to="/" replace />;
  return (
    <div className="auth-shell-mobile" style={{ minHeight: '100dvh', display: 'grid', gridTemplateColumns: 'minmax(0,1.1fr) minmax(0,0.9fr)', background: 'var(--bg)' }}>
      <div className="auth-hero" style={{ padding: '48px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', borderRight: '1px solid var(--border)', background: 'linear-gradient(180deg, #111111 0%, #0A0A0A 100%)', position: 'relative', overflow: 'hidden' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 46, height: 46, borderRadius: 14, background: '#F5F5F5', display: 'grid', placeItems: 'center' }}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M3 7c3 0 4.5 2 9 2s6-2 9-2" stroke="#0A0A0A" strokeWidth="1.8" strokeLinecap="round"/>
              <path d="M3 12c3 0 4.5 2 9 2s6-2 9-2" stroke="#0A0A0A" strokeWidth="1.8" strokeLinecap="round" opacity=".85"/>
              <path d="M3 17c3 0 4.5 2 9 2s6-2 9-2" stroke="#0A0A0A" strokeWidth="1.8" strokeLinecap="round" opacity=".65"/>
            </svg>
          </div>
          <span style={{ fontSize: 28, fontWeight: 800, letterSpacing: '-0.02em' }}>VIBE</span>
        </div>
        <div style={{ maxWidth: 560 }}>
          <p style={{ margin: '0 0 14px 0', color: 'var(--text-muted)', fontWeight: 600, letterSpacing: '.04em', textTransform: 'uppercase', fontSize: 13 }}>Tu espacio social</p>
          <h1 style={{ margin: 0, fontSize: 56, lineHeight: 1.05, letterSpacing: '-0.03em', fontWeight: 800 }}>
            Comparte la vibra.
            <span style={{ display: 'block', color: '#BDBDBD' }}>Conecta de verdad.</span>
          </h1>
          <p style={{ marginTop: 22, fontSize: 18, lineHeight: 1.7, color: 'var(--text-muted)', maxWidth: 480 }}>
            Una red social moderna para publicar, descubrir y conversar sin ruido. Clara, rápida y tuya.
          </p>
          <div style={{ display: 'flex', gap: 18, marginTop: 32, flexWrap: 'wrap' }}>
            {['Publicaciones', 'Mensajes privados', 'Comunidad real'].map((t) => (
              <div key={t} style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--text-muted)', fontSize: 14 }}>
                <span style={{ width: 7, height: 7, borderRadius: 999, background: '#D4D4D4' }} />
                {t}
              </div>
            ))}
          </div>
        </div>
        <div style={{ color: 'var(--text-faint)', fontSize: 13, lineHeight: 1.8, whiteSpace: 'pre-line' }}>© 2026 VIBE
Desarrollado por X21 Group ⚡
Con el apoyo de OpenCode
Hecho con 💙 en Guatemala 🇬🇹, corazón del Mundo Maya</div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 'max(24px, env(safe-area-inset-top)) 20px max(24px, env(safe-area-inset-bottom)) 20px' }}>
        <div style={{ width: '100%', maxWidth: 440 }}>
          <Outlet />
        </div>
      </div>
      <style>{`@media (max-width: 900px){ .auth-hero{display:none !important;} .auth-shell-mobile{grid-template-columns:1fr !important;} }`}</style>
    </div>
  );
}
