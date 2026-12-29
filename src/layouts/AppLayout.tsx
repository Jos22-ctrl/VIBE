import { Outlet, Navigate, useLocation } from 'react-router-dom';
import { Sidebar, MobileNav } from './Sidebar';
import { RightRail } from './RightRail';
import { useAuth } from '@/hooks/useAuth';
import { MadeInGuatemala } from '@/components/Brand';

export function AppLayout() {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <div style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', background: 'var(--bg)', color: 'var(--text-muted)' }}>Cargando...</div>;
  if (!user) return <Navigate to="/login" replace />;
  const wide = ['/settings', '/messages', '/profile'].some((p) => location.pathname.startsWith(p));
  return (
    <div className={`vibe-shell ${wide ? 'vibe-shell-wide' : ''}`}>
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
  if (loading) return <div style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', background: '#0A0E14', color: '#D7E2F2' }}>Cargando...</div>;
  if (user) return <Navigate to="/" replace />;
  return (
    <div className="auth-shell-mobile" style={{ minHeight: '100dvh', display: 'grid', gridTemplateColumns: 'minmax(0,1.05fr) minmax(0,0.95fr)', background: '#0A0E14', color: '#F3F7FF' }}>
      <div className="auth-hero" style={{ padding: '36px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', background: '#0A0E14' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <img src="/favicon.svg" alt="VIBE" style={{ width: 38, height: 38, borderRadius: 12, display: 'block' }} />
          <span style={{ fontSize: 24, fontWeight: 800, letterSpacing: '-0.02em', color: '#F3F7FF' }}>VIBE</span>
        </div>
        <div style={{ maxWidth: 440 }}>
          <h1 style={{ margin: 0, fontSize: 42, lineHeight: 1.08, letterSpacing: '-0.03em', fontWeight: 800, color: '#F3F7FF' }}>
            Comparte la vibra.
            <span style={{ display: 'block', color: '#8FB0FF' }}>Conecta de verdad.</span>
          </h1>
          <p style={{ marginTop: 16, fontSize: 15, lineHeight: 1.6, color: '#C9D6E8' }}>
            Una red social moderna para publicar, descubrir y conversar sin ruido.
          </p>
        </div>
        <div style={{ color: '#B8C7DD', fontSize: 13, lineHeight: 1.8 }}>
          <div style={{ marginBottom: 8 }}>© 2026 X21 · Licencia MIT</div>
          <MadeInGuatemala />
        </div>
      </div>
      <div className="auth-form-pane" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 'max(24px, env(safe-area-inset-top)) 20px max(24px, env(safe-area-inset-bottom)) 20px' }}>
        <div style={{ width: '100%', maxWidth: 460 }}>
          <div className="auth-card vibe-card">
            <Outlet />
          </div>
          <div style={{ marginTop: 14, color: '#B8C7DD', fontSize: 13, lineHeight: 1.7, textAlign: 'center' }}>
            <div>Te responderemos cuando podamos.</div>
            <div>Soporte: <a href="mailto:soporte.vibex21@gmail.com" style={{ color: '#8FB0FF', textDecoration: 'underline' }}>soporte.vibex21@gmail.com</a></div>
          </div>
          <div className="auth-mobile-footer" style={{ marginTop: 18, color: '#B8C7DD', fontSize: 13, lineHeight: 1.8, textAlign: 'center' }}>
            <div style={{ marginBottom: 8 }}>© 2026 X21 · Licencia MIT</div>
            <div style={{ display: 'flex', justifyContent: 'center' }}><MadeInGuatemala /></div>
          </div>
        </div>
      </div>
      <style>{`
        .auth-shell-mobile .auth-card { background: #121824; border: 1px solid #243047; border-radius: 18px; padding: 22px; box-shadow: 0 12px 30px rgba(0,0,0,0.24); }
        .auth-shell-mobile .vibe-input { background: #0F1622; border-color: #2A3A55; color: #F3F7FF; }
        .auth-shell-mobile .vibe-input::placeholder { color: #8A98AD; }
        .auth-shell-mobile .vibe-input:focus { border-color: #3B6FF0; box-shadow: 0 0 0 3px rgba(59,111,240,0.18); }
        .auth-shell-mobile .vibe-btn-primary { background: #3B6FF0; color: #FFFFFF; }
        .auth-shell-mobile .vibe-btn-primary:hover:not(:disabled) { background: #4A7FFF; }
        .auth-shell-mobile a { color: #8FB0FF; }
        .auth-mobile-footer { display: none; }
        @media (max-width: 900px){
          .auth-shell-mobile { grid-template-columns: 1fr !important; align-content: start; }
          .auth-hero { display: none !important; }
          .auth-form-pane { align-items: flex-start !important; padding-top: max(20px, env(safe-area-inset-top)) !important; padding-bottom: max(20px, env(safe-area-inset-bottom)) !important; }
          .auth-card { padding: 18px !important; border-radius: 16px !important; }
          .auth-mobile-footer { display: block; }
        }
      `}</style>
    </div>
  );
}





