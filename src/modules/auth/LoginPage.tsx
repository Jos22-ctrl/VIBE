import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { Eye, EyeOff } from 'lucide-react';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const r = await login(identifier, password);
    setLoading(false);
    if (!r.ok) { setError(r.error); return; }
    navigate('/');
  };

  return (
    <div className="fade-in">
      <div style={{ marginBottom: 28 }}>
        <h2 style={{ margin: 0, fontSize: 32, fontWeight: 800, letterSpacing: '-0.02em' }}>Inicia sesión</h2>
        <p style={{ marginTop: 10, color: 'var(--text-muted)', lineHeight: 1.6 }}>Bienvenido de vuelta a VIBE.</p>
      </div>

      <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div>
          <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 8, color: 'var(--text-muted)' }}>Usuario o correo</label>
          <input className="vibe-input" value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder="@usuario o correo" autoComplete="username" />
        </div>
        <div>
          <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 8, color: 'var(--text-muted)' }}>Contraseña</label>
          <div style={{ position: 'relative' }}>
            <input className="vibe-input" type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Tu contraseña" autoComplete="current-password" style={{ paddingRight: 44 }} />
            <button type="button" onClick={() => setShow((v) => !v)} style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 6 }}>
              {show ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </div>
        {error && <div style={{ background: 'rgba(240,84,95,0.1)', border: '1px solid rgba(240,84,95,0.25)', color: '#ff8a93', padding: '10px 12px', borderRadius: 10, fontSize: 14 }}>{error}</div>}
        <button type="submit" className="vibe-btn vibe-btn-primary" style={{ width: '100%', padding: '13px 18px', marginTop: 6 }} disabled={loading}>
          {loading ? 'Entrando...' : 'Entrar'}
        </button>
      </form>

      <div style={{ marginTop: 18, display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', fontSize: 14 }}>
        <Link to="/recover" style={{ color: 'var(--accent)' }}>¿Olvidaste tu contraseña?</Link>
        <span style={{ color: 'var(--text-muted)' }}>¿No tienes cuenta? <Link to="/register" style={{ color: 'var(--accent)', fontWeight: 600 }}>Regístrate</Link></span>
      </div>
    </div>
  );
}
