import { useState } from 'react';
import { Link } from 'react-router-dom';
import { recoverPassword } from '@/services/auth';
import { ArrowLeft, CheckCircle2, AlertCircle } from 'lucide-react';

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
    try {
      const r = await recoverPassword(email);
      if (!r.ok) { setError(r.message || 'No se pudo enviar la recuperación.'); return; }
      setDone(true);
    } catch (err: any) {
      setError(err?.message || 'No se pudo enviar la recuperación.');
    } finally { setLoading(false); }
  };

  return (
    <div className="fade-in">
      <Link to="/login" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, color: '#8FB0FF', fontSize: 14, marginBottom: 20 }}>
        <ArrowLeft size={16} /> Volver
      </Link>
      <div style={{ marginBottom: 18 }}>
        <h2 style={{ margin: 0, fontSize: 27, fontWeight: 800, letterSpacing: '-0.02em', color: '#F3F7FF' }}>Recupera tu contraseña</h2>
        <p style={{ marginTop: 6, color: '#C2D0E3', lineHeight: 1.5, fontSize: 14 }}>Te enviaremos un enlace para restablecer tu acceso.</p>
      </div>

      {done ? (
        <div style={{ padding: 18, borderRadius: 14, background: '#182233', border: '1px solid #344966', color: '#F3F7FF', display: 'flex', gap: 12 }}>
          <CheckCircle2 size={20} style={{ flexShrink: 0, marginTop: 2, color: '#8FB0FF' }} />
          <div>
            <div style={{ fontWeight: 700, marginBottom: 4 }}>Solicitud recibida</div>
            <div style={{ fontSize: 14, lineHeight: 1.7, color: '#C2D0E3' }}>Si el correo existe, recibirás instrucciones/enlace para recuperar tu cuenta.</div>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label style={{ display: 'block', fontSize: 13, color: '#D7E2F2', marginBottom: 6 }}>Correo electrónico</label>
            <input className="vibe-input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="tu@correo.com" />
          </div>
          {error && <div style={{ color: '#F3F7FF', fontSize: 14, background: '#182233', border: '1px solid #344966', padding: '10px 12px', borderRadius: 10, display:'flex', gap:8 }}><AlertCircle size={16} style={{marginTop:2, flexShrink:0}}/><span>{error}</span></div>}
          <button type="submit" className="vibe-btn vibe-btn-primary" disabled={loading} style={{ width: '100%', minHeight: 40 }}>
            {loading ? 'Enviando...' : 'Enviar enlace'}
          </button>
        </form>
      )}
    </div>
  );
}
