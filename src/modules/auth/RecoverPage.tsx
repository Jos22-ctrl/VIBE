import { useState } from 'react';
import { Link } from 'react-router-dom';
import { recoverPassword } from '@/services/auth';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';

export default function RecoverPage() {
  const [email, setEmail] = useState('');
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setError('Introduce un correo válido.'); return; }
    setLoading(true);
    const r = await recoverPassword(email);
    setLoading(false);
    if (!r.ok) { setError(r.error); return; }
    setDone(true);
  };

  return (
    <div className="fade-in">
      <Link to="/login" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, color: 'var(--text-muted)', fontSize: 14, marginBottom: 20 }}>
        <ArrowLeft size={16} /> Volver
      </Link>
      <div style={{ marginBottom: 24 }}>
        <h2 style={{ margin: 0, fontSize: 30, fontWeight: 800, letterSpacing: '-0.02em' }}>Recupera tu contraseña</h2>
        <p style={{ marginTop: 10, color: 'var(--text-muted)', lineHeight: 1.6 }}>Te enviaremos el siguiente paso para recuperar el acceso.</p>
      </div>

      {done ? (
        <div style={{ background: 'rgba(52,199,138,0.08)', border: '1px solid rgba(52,199,138,0.25)', borderRadius: 14, padding: 18 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: '#6BE2B2', fontWeight: 700, marginBottom: 8 }}>
            <CheckCircle2 size={20} /> Solicitud registrada
          </div>
          <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: 14, lineHeight: 1.7 }}>
            Si existe una cuenta asociada a <strong style={{ color: 'var(--text)' }}>{email}</strong>, recibirás instrucciones para restablecer la contraseña.
          </p>
        </div>
      ) : (
        <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 8, color: 'var(--text-muted)' }}>Correo electrónico</label>
            <input className="vibe-input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="tu@correo.com" />
          </div>
          {error && <div style={{ color: '#ff8a93', fontSize: 14 }}>{error}</div>}
          <button type="submit" className="vibe-btn vibe-btn-primary" style={{ width: '100%', padding: '13px 18px' }} disabled={loading}>{loading ? 'Enviando...' : 'Continuar'}</button>
        </form>
      )}
    </div>
  );
}
