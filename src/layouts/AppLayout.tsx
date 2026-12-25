import { Outlet, Navigate } from 'react-router-dom';
import { Sidebar, MobileNav } from './Sidebar';
import { RightRail } from './RightRail';
import { useAuth } from '@/hooks/useAuth';

export function AppLayout() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return (
    <div className="app-shell">
      <Sidebar />
      <main className="main-col" style={{ minWidth: 0, borderRight: '1px solid var(--border)' }}>
        <Outlet />
      </main>
      <RightRail />
      <MobileNav />
    </div>
  );
}

export function AuthLayout() {
  const { user } = useAuth();
  if (user) return <Navigate to="/" replace />;
  return (
    <div style={{ minHeight: '100vh', display: 'grid', gridTemplateColumns: 'minmax(0,1.1fr) minmax(0,0.9fr)', background: 'var(--bg)' }}>
      <div className="auth-hero" style={{ padding: '48px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', borderRight: '1px solid var(--border)', background: 'radial-gradient(ellipse 80% 60% at 20% 20%, rgba(59,111,240,0.22), transparent 60%), radial-gradient(ellipse 60% 50% at 80% 70%, rgba(90,134,243,0.12), transparent 60%), linear-gradient(180deg, #0a101a 0%, #0A0E14 100%)', position: 'relative', overflow: 'hidden' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 46, height: 46, borderRadius: 14, background: 'linear-gradient(135deg,#5A86F3,#2F5FDB)', display: 'grid', placeItems: 'center', boxShadow: '0 10px 28px rgba(59,111,240,.35)' }}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M3 7c3 0 4.5 2 9 2s6-2 9-2" stroke="white" strokeWidth="1.8" strokeLinecap="round"/>
              <path d="M3 12c3 0 4.5 2 9 2s6-2 9-2" stroke="white" strokeWidth="1.8" strokeLinecap="round" opacity=".85"/>
              <path d="M3 17c3 0 4.5 2 9 2s6-2 9-2" stroke="white" strokeWidth="1.8" strokeLinecap="round" opacity=".65"/>
            </svg>
          </div>
          <span style={{ fontSize: 28, fontWeight: 800, letterSpacing: '-0.02em' }}>VIBE</span>
        </div>
        <div style={{ maxWidth: 560 }}>
          <p style={{ margin: '0 0 14px 0', color: '#8fb0ff', fontWeight: 600, letterSpacing: '.04em', textTransform: 'uppercase', fontSize: 13 }}>Tu espacio social</p>
          <h1 style={{ margin: 0, fontSize: 56, lineHeight: 1.05, letterSpacing: '-0.03em', fontWeight: 800 }}>
            Comparte la vibra.
            <span style={{ display: 'block', color: '#7ea1ff' }}>Conecta de verdad.</span>
          </h1>
          <p style={{ marginTop: 22, fontSize: 18, lineHeight: 1.7, color: 'var(--text-muted)', maxWidth: 480 }}>
            Una red social moderna para publicar, descubrir y conversar sin ruido. Construida para sentirse rápida, clara y tuya.
          </p>
          <div style={{ display: 'flex', gap: 18, marginTop: 32, flexWrap: 'wrap' }}>
            {['Publicaciones en tiempo real', 'Mensajes privados', 'Sydia, tu asistente'].map((t) => (
              <div key={t} style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--text-muted)', fontSize: 14 }}>
                <span style={{ width: 7, height: 7, borderRadius: 999, background: 'var(--accent)', boxShadow: '0 0 0 4px rgba(59,111,240,.14)' }} />
                {t}
              </div>
            ))}
          </div>
        </div>
        <div style={{ color: 'var(--text-faint)', fontSize: 13 }}>
          © 2026 VIBE · Versión de demostración local
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '32px 24px' }}>
        <div style={{ width: '100%', maxWidth: 440 }}>
          <Outlet />
        </div>
      </div>
      <style>{`@media (max-width: 900px){ .auth-hero{display:none !important;} .auth-hero + div{grid-column:1/-1;} }`}</style>
    </div>
  );
}
