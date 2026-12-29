import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { Eye, EyeOff, AlertCircle } from 'lucide-react';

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
    try {
      const r = await login(identifier, password);
      if (!r.ok) { setError(r.error); return; }
      navigate('/');
    } catch (err: any) {
      setError(err?.message || 'No se pudo iniciar sesión.');
    } finally { setLoading(false); }
  };

  return (
    <div className="fade-in">
      <div style={{ marginBottom: 20 }}>
        <h2 style={{ margin: 0, fontSize: 28, fontWeight: 800, letterSpacing: '-0.02em', color: '#F3F7FF' }}>Inicia sesión</h2>
        <p style={{ marginTop: 6, color: '#C2D0E3', lineHeight: 1.5, fontSize: 14 }}>Bienvenido de vuelta a VIBE.</p>
      </div>

      <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div>
          <label style={{ display: 'block', fontSize: 13, color: '#D7E2F2', marginBottom: 6 }}>Usuario o correo</label>
          <input className="vibe-input" type="text" value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder="@usuario o tu@correo.com" autoComplete="username" />
        </div>
        <div>
          <label style={{ display: 'block', fontSize: 13, color: '#D7E2F2', marginBottom: 6 }}>Contraseña</label>
          <div style={{ position: 'relative' }}>
            <input className="vibe-input" type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Tu contraseña" autoComplete="current-password" style={{ paddingRight: 44 }} />
            <button type="button" onClick={() => setShow((v) => !v)} aria-label="Mostrar contraseña" style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: '#B8C7DD', cursor: 'pointer', padding: 4 }}>
              {show ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </div>

        {error && <div style={{ color: '#F3F7FF', fontSize: 14, background: '#182233', border: '1px solid #344966', padding: '10px 12px', borderRadius: 10, display:'flex', gap:8, alignItems:'flex-start' }}><AlertCircle size={16} style={{marginTop:2, flexShrink:0}}/><span>{error}</span></div>}

        <button type="submit" disabled={loading} className="vibe-btn vibe-btn-primary" style={{ width: '100%', marginTop: 4, minHeight: 40 }}>
          {loading ? 'Entrando...' : 'Entrar'}
        </button>
      </form>

      <div style={{ marginTop: 18, display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', fontSize: 14 }}>
        <Link to="/recover" style={{ color: '#8FB0FF', textDecoration:'underline' }}>¿Olvidaste tu contraseña?</Link>
        <span style={{ color: '#C2D0E3' }}>
          ¿No tienes cuenta? <Link to="/register" style={{ color: '#8FB0FF', textDecoration:'underline' }}>Regístrate</Link>
        </span>
      </div>
    </div>
  );
}
