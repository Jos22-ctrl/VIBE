import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { Eye, EyeOff } from 'lucide-react';

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [handle, setHandle] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const r = await register({ name, handle, email, password });
    setLoading(false);
    if (!r.ok) { setError(r.error); return; }
    navigate('/');
  };

  return (
    <div className="fade-in">
      <div style={{ marginBottom: 28 }}>
        <h2 style={{ margin: 0, fontSize: 32, fontWeight: 800, letterSpacing: '-0.02em' }}>Crea tu cuenta</h2>
        <p style={{ marginTop: 10, color: 'var(--text-muted)', lineHeight: 1.6 }}>Únete a VIBE y empieza a compartir tu vibra.</p>
      </div>

      <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div>
          <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 8, color: 'var(--text-muted)' }}>Nombre</label>
          <input className="vibe-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Tu nombre" />
        </div>
        <div>
          <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 8, color: 'var(--text-muted)' }}>Nombre de usuario</label>
          <input className="vibe-input" value={handle} onChange={(e) => setHandle(e.target.value)} placeholder="tu_usuario" />
          <div style={{ fontSize: 12, color: 'var(--text-faint)', marginTop: 6 }}>Solo letras, números y guion bajo.</div>
        </div>
        <div>
          <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 8, color: 'var(--text-muted)' }}>Correo electrónico</label>
          <input className="vibe-input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="tu@correo.com" autoComplete="email" />
        </div>
        <div>
          <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 8, color: 'var(--text-muted)' }}>Contraseña</label>
          <div style={{ position: 'relative' }}>
            <input className="vibe-input" type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Mínimo 6 caracteres" autoComplete="new-password" style={{ paddingRight: 44 }} />
            <button type="button" onClick={() => setShow((v) => !v)} style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 6 }}>
              {show ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </div>
        {error && <div style={{ background: 'rgba(240,84,95,0.1)', border: '1px solid rgba(240,84,95,0.25)', color: '#ff8a93', padding: '10px 12px', borderRadius: 10, fontSize: 14 }}>{error}</div>}
        <button type="submit" className="vibe-btn vibe-btn-primary" style={{ width: '100%', padding: '13px 18px', marginTop: 6 }} disabled={loading}>{loading ? 'Creando...' : 'Crear cuenta'}</button>
      </form>

      <p style={{ marginTop: 16, fontSize: 13, color: 'var(--text-faint)', lineHeight: 1.6 }}>
        Tu cuenta se crea con autenticación real cuando Supabase está configurado.
      </p>
      <div style={{ marginTop: 14, fontSize: 14, color: 'var(--text-muted)' }}>
        ¿Ya tienes cuenta? <Link to="/login" style={{ color: 'var(--accent)', fontWeight: 600 }}>Inicia sesión</Link>
      </div>
    </div>
  );
}
