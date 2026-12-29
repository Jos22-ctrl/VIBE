import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { Eye, EyeOff, AlertCircle } from 'lucide-react';

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', handle: '', email: '', password: '' });
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const r = await register(form);
      if (!r.ok) { setError(r.error); return; }
      navigate('/');
    } catch (err: any) {
      setError(err?.message || 'No se pudo crear la cuenta.');
    } finally { setLoading(false); }
  };

  return (
    <div className="fade-in">
      <div style={{ marginBottom: 20 }}>
        <h2 style={{ margin: 0, fontSize: 28, fontWeight: 800, letterSpacing: '-0.02em', color: '#F3F7FF' }}>Crea tu cuenta</h2>
        <p style={{ marginTop: 6, color: '#C2D0E3', lineHeight: 1.5, fontSize: 14 }}>Únete a VIBE y forma parte de la conversación.</p>
      </div>

      <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <Field label="Nombre">
          <input className="vibe-input" value={form.name} onChange={set('name')} placeholder="Tu nombre" />
        </Field>
        <Field label="Nombre de usuario">
          <div style={{ position: 'relative' }}>
            <span style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: '#8A98AD', fontSize: 14 }}>@</span>
            <input className="vibe-input" value={form.handle} onChange={set('handle')} placeholder="usuario" style={{ paddingLeft: 30 }} />
          </div>
        </Field>
        <Field label="Correo electrónico">
          <input className="vibe-input" type="email" value={form.email} onChange={set('email')} placeholder="tu@correo.com" autoComplete="email" />
        </Field>
        <Field label="Contraseña">
          <div style={{ position: 'relative' }}>
            <input className="vibe-input" type={show ? 'text' : 'password'} value={form.password} onChange={set('password')} placeholder="Mínimo 6 caracteres" autoComplete="new-password" style={{ paddingRight: 44 }} />
            <button type="button" onClick={() => setShow((v) => !v)} style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: '#B8C7DD', cursor: 'pointer', padding: 4 }}>
              {show ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </Field>

        {error && <div style={{ color: '#F3F7FF', fontSize: 14, background: '#182233', border: '1px solid #344966', padding: '10px 12px', borderRadius: 10, display:'flex', gap:8, alignItems:'flex-start' }}><AlertCircle size={16} style={{marginTop:2, flexShrink:0}}/><span>{error}</span></div>}

        <button type="submit" disabled={loading} className="vibe-btn vibe-btn-primary" style={{ width: '100%', marginTop: 4, minHeight: 40 }}>
          {loading ? 'Creando cuenta...' : 'Crear cuenta'}
        </button>
      </form>

      <p style={{ marginTop: 18, fontSize: 14, color: '#C2D0E3' }}>
        ¿Ya tienes cuenta? <Link to="/login" style={{ color: '#8FB0FF', textDecoration:'underline' }}>Inicia sesión</Link>
      </p>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label style={{ display: 'block', fontSize: 13, color: '#D7E2F2', marginBottom: 6 }}>{label}</label>
      {children}
    </div>
  );
}
