import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { updatePassword } from '@/services/auth';
import { hasSupabase, requireSupabase } from '@/lib/supabase';
import { AlertCircle, CheckCircle2 } from 'lucide-react';

export default function ResetPasswordPage() {
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(!hasSupabase());

  useEffect(() => {
    if (!hasSupabase()) { setReady(true); return; }
    const sb = requireSupabase();
    // Supabase sends recovery tokens in URL hash; getSession() will pick them up.
    sb.auth.getSession().then(({ data }) => {
      if (data.session) setReady(true);
      else setError('Abre esta página desde el enlace de recuperación que llegó a tu correo.');
    });
    const { data: sub } = sb.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY' || event === 'SIGNED_IN') setReady(true);
    });
    return () => { sub.subscription.unsubscribe(); };
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(''); setOk('');
    if (password.length < 6) { setError('La contraseña debe tener al menos 6 caracteres.'); return; }
    if (password !== confirm) { setError('Las contraseñas no coinciden.'); return; }
    setLoading(true);
    try {
      const r = await updatePassword(password);
      if (!r.ok) { setError(r.message); return; }
      setOk(r.message);
      setTimeout(() => navigate('/'), 1200);
    } catch (err: any) {
      setError(err?.message || 'No se pudo actualizar la contraseña.');
    } finally { setLoading(false); }
  };

  return (
    <div className="fade-in">
      <div style={{ marginBottom: 24 }}>
        <h2 style={{ margin: 0, fontSize: 30, fontWeight: 800, letterSpacing: '-0.02em' }}>Nueva contraseña</h2>
        <p style={{ marginTop: 10, color: 'var(--text-muted)', lineHeight: 1.7 }}>Escribe tu nueva contraseña para tu cuenta de VIBE.</p>
      </div>

      {ok ? (
        <div style={{ padding: 18, borderRadius: 14, background: 'var(--bg-elev)', border: '1px solid var(--border)', color: 'var(--text)', display: 'flex', gap: 12 }}>
          <CheckCircle2 size={20} style={{ flexShrink: 0, marginTop: 2 }} />
          <div><div style={{ fontWeight: 700, marginBottom: 4 }}>Listo</div><div style={{ fontSize: 14, color: 'var(--text-muted)' }}>{ok}</div></div>
        </div>
      ) : (
        <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label style={{ display: 'block', fontSize: 13, color: 'var(--text-muted)', marginBottom: 6 }}>Nueva contraseña</label>
            <input className="vibe-input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Mínimo 6 caracteres" autoComplete="new-password" />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: 13, color: 'var(--text-muted)', marginBottom: 6 }}>Confirmar contraseña</label>
            <input className="vibe-input" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="Repite la contraseña" autoComplete="new-password" />
          </div>
          {error && <div style={{ color: 'var(--text)', fontSize: 14, background: 'var(--bg-elev-2)', border: '1px solid var(--border)', padding: '10px 12px', borderRadius: 10, display:'flex', gap:8 }}><AlertCircle size={16} style={{marginTop:2, flexShrink:0}}/><span>{error}</span></div>}
          <button type="submit" className="vibe-btn vibe-btn-primary" disabled={loading || !ready} style={{ width: '100%', minHeight: 44 }}>
            {loading ? 'Actualizando...' : 'Actualizar contraseña'}
          </button>
        </form>
      )}

      <p style={{ marginTop: 18, fontSize: 14, color: 'var(--text-muted)' }}>
        <Link to="/login" style={{ color: 'var(--text)', textDecoration:'underline' }}>Volver a iniciar sesión</Link>
      </p>
    </div>
  );
}
