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
      <div style={{ marginBottom: 18 }}>
        <h2 style={{ margin: 0, fontSize: 27, fontWeight: 800, letterSpacing: '-0.02em', color: '#F3F7FF' }}>Nueva contraseña</h2>
        <p style={{ marginTop: 6, color: '#C2D0E3', lineHeight: 1.5, fontSize: 14 }}>Escribe tu nueva contraseña para tu cuenta de VIBE.</p>
      </div>

      {ok ? (
        <div style={{ padding: 18, borderRadius: 14, background: '#182233', border: '1px solid #344966', color: '#F3F7FF', display: 'flex', gap: 12 }}>
          <CheckCircle2 size={20} style={{ flexShrink: 0, marginTop: 2, color: '#8FB0FF' }} />
          <div><div style={{ fontWeight: 700, marginBottom: 4 }}>Listo</div><div style={{ fontSize: 14, color: '#C2D0E3' }}>{ok}</div></div>
        </div>
      ) : (
        <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label style={{ display: 'block', fontSize: 13, color: '#D7E2F2', marginBottom: 6 }}>Nueva contraseña</label>
            <input className="vibe-input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Mínimo 6 caracteres" autoComplete="new-password" />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: 13, color: '#D7E2F2', marginBottom: 6 }}>Confirmar contraseña</label>
            <input className="vibe-input" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="Repite la contraseña" autoComplete="new-password" />
          </div>
          {error && <div style={{ color: '#F3F7FF', fontSize: 14, background: '#182233', border: '1px solid #344966', padding: '10px 12px', borderRadius: 10, display:'flex', gap:8 }}><AlertCircle size={16} style={{marginTop:2, flexShrink:0}}/><span>{error}</span></div>}
          <button type="submit" className="vibe-btn vibe-btn-primary" disabled={loading || !ready} style={{ width: '100%', minHeight: 40 }}>
            {loading ? 'Actualizando...' : 'Actualizar contraseña'}
          </button>
        </form>
      )}

      <p style={{ marginTop: 18, fontSize: 14, color: '#C2D0E3' }}>
        <Link to="/login" style={{ color: '#8FB0FF', textDecoration:'underline' }}>Volver a iniciar sesión</Link>
      </p>
    </div>
  );
}
