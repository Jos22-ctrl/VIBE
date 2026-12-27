import { useEffect, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { emitRefresh } from '@/hooks/useAppData';
import { updateProfile } from '@/services/users';
import { logout } from '@/services/auth';
import { useNavigate } from 'react-router-dom';
import { Shield, User, Bell, Palette, Lock, SlidersHorizontal, Save, AlertCircle, LifeBuoy } from 'lucide-react';
import type { UserSettings } from '@/types';
import { MadeInGuatemala } from '@/components/Brand';
import { SupportSection } from './SupportSection';

type Tab = 'account' | 'profile' | 'privacy' | 'security' | 'notifications' | 'appearance' | 'content' | 'support';

const tabs: { key: Tab; label: string; icon: any }[] = [
  { key: 'account', label: 'Cuenta', icon: User },
  { key: 'profile', label: 'Perfil', icon: User },
  { key: 'privacy', label: 'Privacidad', icon: Lock },
  { key: 'security', label: 'Seguridad', icon: Shield },
  { key: 'notifications', label: 'Notificaciones', icon: Bell },
  { key: 'appearance', label: 'Apariencia', icon: Palette },
  { key: 'content', label: 'Preferencias', icon: SlidersHorizontal },
  { key: 'support', label: 'Soporte y Recomendaciones', icon: LifeBuoy },
];

export default function SettingsPage() {
  const { user, settings, refresh, updateSettings } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>('account');
  const [name, setName] = useState(user?.name || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [location, setLocation] = useState(user?.location || '');
  const [website, setWebsite] = useState(user?.website || '');
  const [handle, setHandle] = useState(user?.handle || '');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => { if (user) { setName(user.name || ''); setBio(user.bio || ''); setLocation(user.location || ''); setWebsite(user.website || ''); setHandle(user.handle || ''); } }, [user?.id]);
  if (!user || !settings) return null;

  const saveProfile = async () => {
    setSaving(true); setError(''); setMsg('');
    try { await updateProfile(user.id, { name, bio, location, website }); await refresh(); emitRefresh(); setMsg('Perfil actualizado.'); }
    catch (e: any) { setError(e?.message || 'No se pudo guardar.'); }
    finally { setSaving(false); }
  };

  const saveHandle = async () => {
    const clean = handle.trim().replace(/^@/, '').toLowerCase();
    if (!/^[a-z0-9_]{3,20}$/.test(clean)) { setError('El usuario debe tener 3-20 caracteres (letras, números o _).'); setMsg(''); return; }
    setSaving(true); setError(''); setMsg('');
    try {
      await updateProfile(user.id, { handle: clean } as any);
      await refresh(); emitRefresh(); setMsg('Nombre de usuario actualizado.');
    } catch (e: any) {
      const m = String(e?.message || '').toLowerCase();
      if (m.includes('duplicate') || m.includes('unique') || m.includes('already') || m.includes('profiles_handle')) setError('Ese nombre de usuario ya está en uso.');
      else setError(e?.message || 'No se pudo actualizar el usuario.');
    } finally { setSaving(false); }
  };

  const patchSettings = async (patch: Partial<UserSettings>) => {
    setError(''); setMsg('');
    try { await updateSettings(patch); emitRefresh(); setMsg('Ajustes guardados.'); }
    catch (e: any) { setError(e?.message || 'No se pudo guardar ajuste.'); }
  };

  const doLogout = async () => { await logout(); navigate('/login'); };

  return (
    <div>
      <header style={{ position: 'sticky', top: 0, zIndex: 20, background: 'var(--overlay)', backdropFilter: 'blur(14px)', borderBottom: '1px solid var(--border)', padding: '16px 20px' }}>
        <h1 className="page-title" style={{ margin: 0 }}>Configuración</h1>
        <p style={{ margin: '4px 0 0 0', color: 'var(--text-muted)', fontSize: 14 }}>Gestiona tu cuenta y tu experiencia en VIBE.</p>
      </header>

      <div style={{ display: 'grid', gridTemplateColumns: '260px minmax(0,1fr)', minHeight: 'calc(100dvh - 80px)' }} className="settings-grid">
        <aside style={{ borderRight: '1px solid var(--border)', padding: 12 }}>
          {tabs.map((t) => { const Icon = t.icon; const active = tab === t.key; return (
            <button key={t.key} onClick={() => { setTab(t.key); setMsg(''); setError(''); }} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 12, padding: '12px 12px', borderRadius: 12, border: 'none', background: active ? 'var(--bg-elev-2)' : 'transparent', color: active ? 'var(--text)' : 'var(--text-muted)', cursor: 'pointer', textAlign: 'left', fontWeight: active ? 700 : 500, marginBottom: 4, minHeight:44 }}>
              <Icon size={18} /><span>{t.label}</span>
            </button>
          ); })}
          <div style={{ marginTop: 16, padding: 12 }}>
            <button className="vibe-btn vibe-btn-ghost" style={{ width: '100%' }} onClick={() => void doLogout()}>Cerrar sesión</button>
          </div>
        </aside>

        <div style={{ padding: 24, maxWidth: 760 }}>
          {msg && <div style={{ marginBottom: 16, padding: '10px 12px', borderRadius: 10, background: 'var(--bg-elev)', border: '1px solid var(--border)', color: 'var(--text)', fontSize: 14 }}>{msg}</div>}
          {error && <div style={{ marginBottom: 16, padding: '10px 12px', borderRadius: 10, background: 'var(--bg-elev)', border: '1px solid var(--border)', color: 'var(--text)', fontSize: 14, display:'flex', gap:8 }}><AlertCircle size={16}/><span>{error}</span></div>}

          {tab === 'account' && <Section title="Información de cuenta" desc="Datos básicos de tu cuenta.">
            <Field label="Nombre de usuario">
              <div style={{ display:'flex', gap:10, flexWrap:'wrap' }}>
                <input className="vibe-input" value={handle} onChange={(e) => setHandle(e.target.value)} placeholder="usuario" style={{ flex: 1, minWidth: 180 }} />
                <button className="vibe-btn vibe-btn-primary" onClick={() => void saveHandle()} disabled={saving || handle.trim().replace(/^@/,'').toLowerCase() === user.handle.toLowerCase()}>{saving ? 'Guardando...' : 'Guardar usuario'}</button>
              </div>
              <div style={{ fontSize:12, color:'var(--text-faint)', marginTop:6 }}>3-20 caracteres: letras, números o _. Puede cambiar mayúsculas/minúsculas, pero no repetirse con otro usuario.</div>
            </Field>
            <div style={{ fontSize:13, color:'var(--text-muted)', lineHeight:1.7 }}>Tu correo se usa solo para iniciar sesión y no se muestra públicamente en VIBE.</div>
          </Section>}

          {tab === 'profile' && <Section title="Perfil" desc="Cómo te ven otras personas en VIBE.">
            <Field label="Nombre"><input className="vibe-input" value={name} onChange={(e) => setName(e.target.value)} /></Field>
            <Field label="Bio"><textarea className="vibe-input" rows={4} value={bio} onChange={(e) => setBio(e.target.value)} style={{ resize:'vertical' }} /></Field>
            <Field label="Ubicación"><input className="vibe-input" value={location} onChange={(e) => setLocation(e.target.value)} /></Field>
            <Field label="Sitio web"><input className="vibe-input" value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://..." /></Field>
            <button className="vibe-btn vibe-btn-primary" onClick={() => void saveProfile()} disabled={saving}><Save size={16}/> {saving ? 'Guardando...' : 'Guardar cambios'}</button>
          </Section>}

          {tab === 'privacy' && <Section title="Privacidad" desc="Controla quién puede ver e interactuar contigo.">
            <ToggleRow label="Perfil privado" desc="Solo tus seguidores aprobados podrán ver tu contenido." checked={settings.privacy.privateProfile} onChange={(v) => void patchSettings({ privacy: { ...settings.privacy, privateProfile: v } })} />
            <ToggleRow label="Mostrar actividad" desc="Permitir que se muestre actividad general de tu cuenta." checked={settings.privacy.showActivity} onChange={(v) => void patchSettings({ privacy: { ...settings.privacy, showActivity: v } })} />
            <Field label="Quién puede enviarte mensajes"><select className="vibe-input" value={settings.privacy.allowMessagesFrom} onChange={(e) => void patchSettings({ privacy: { ...settings.privacy, allowMessagesFrom: e.target.value as any } })}><option value="everyone">Todos</option><option value="following">Personas que sigues</option><option value="none">Nadie</option></select></Field>
          </Section>}

          {tab === 'security' && <Section title="Seguridad" desc="Protege tu cuenta.">
            <p style={{ color:'var(--text-muted)', lineHeight:1.7 }}>Para cambiar tu contraseña, usa la opción de recuperación desde inicio de sesión y abre el enlace que llegará a tu correo.</p>
            <button className="vibe-btn vibe-btn-ghost" onClick={() => navigate('/recover')}>Ir a recuperar contraseña</button>
          </Section>}

          {tab === 'notifications' && <Section title="Notificaciones" desc="Elige qué quieres recibir.">
            {(['likes','comments','follows','reposts','mentions','messages'] as const).map((k) => (
              <ToggleRow key={k} label={k} desc={`Notificaciones de ${k}.`} checked={(settings.notifications as any)[k]} onChange={(v) => void patchSettings({ notifications: { ...settings.notifications, [k]: v } as any })} />
            ))}
          </Section>}

          {tab === 'appearance' && <Section title="Apariencia" desc="Personaliza cómo se ve VIBE (monocromático).">
            <Field label="Tema">
              <div style={{ display:'flex', gap:10 }}>
                {(['dark','light'] as const).map((t) => <button key={t} onClick={() => void patchSettings({ appearance: { ...settings.appearance, theme: t } })} style={{ padding:'12px 16px', borderRadius:12, border:`1px solid ${settings.appearance.theme===t?'var(--text)':'var(--border)'}`, background: settings.appearance.theme===t?'var(--bg-elev-2)':'var(--bg-elev)', color:'var(--text)', cursor:'pointer', fontWeight:700, minHeight:44 }}>{t==='dark'?'Oscuro':'Claro'}</button>)}
              </div>
            </Field>
            <Field label="Tamaño de fuente">
              <select className="vibe-input" value={settings.appearance.fontSize} onChange={(e) => void patchSettings({ appearance: { ...settings.appearance, fontSize: e.target.value as any } })}>
                <option value="sm">Pequeño</option><option value="md">Mediano</option><option value="lg">Grande</option>
              </select>
            </Field>
          </Section>}

          {tab === 'content' && <Section title="Preferencias de contenido" desc="Ajustes básicos de contenido.">
            <ToggleRow label="Filtro de contenido sensible" desc="Oculta contenido marcado como sensible cuando esté disponible." checked={settings.content.sensitiveFilter} onChange={(v) => void patchSettings({ content: { ...settings.content, sensitiveFilter: v } })} />
          </Section>}

          {tab === 'support' && <Section title="Soporte y Recomendaciones" desc="Reporta un problema o envía una recomendación. Te responderemos cuando podamos.">
            <SupportSection />
          </Section>}

          <div style={{ marginTop: 28, paddingTop: 16, borderTop: '1px solid var(--border-soft)' }}>
            <MadeInGuatemala />
          </div>
        </div>
      </div>
      <style>{`@media (max-width: 900px){ .settings-grid{ grid-template-columns: 1fr !important; } .settings-grid aside{ border-right:none !important; border-bottom:1px solid var(--border); display:flex; overflow:auto; gap:6px; } .settings-grid aside button{ width:auto !important; white-space:nowrap; } }`}</style>
    </div>
  );
}

function Section({ title, desc, children }: { title: string; desc: string; children: React.ReactNode }) {
  return <div><h2 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>{title}</h2><p style={{ margin: '6px 0 18px 0', color: 'var(--text-muted)' }}>{desc}</p><div style={{ display:'grid', gap: 16 }}>{children}</div></div>;
}
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label style={{ display:'block' }}><div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 6 }}>{label}</div>{children}</label>;
}
function ToggleRow({ label, desc, checked, onChange }: { label: string; desc: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div style={{ display:'flex', justifyContent:'space-between', gap:16, alignItems:'center', padding:'12px 0', borderBottom:'1px solid var(--border-soft)' }}>
      <div><div style={{ fontWeight: 600 }}>{label}</div><div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>{desc}</div></div>
      <button onClick={() => onChange(!checked)} aria-label={label} style={{ width: 52, height: 30, borderRadius: 999, border:'1px solid var(--border)', background: checked ? 'var(--text)' : 'var(--bg-elev-2)', padding: 2, cursor:'pointer', position:'relative', flexShrink:0 }}>
        <span style={{ display:'block', width: 24, height: 24, borderRadius: 999, background: checked ? 'var(--bg)' : 'var(--text-muted)', transform: checked ? 'translateX(22px)' : 'translateX(0)', transition:'transform .18s ease' }} />
      </button>
    </div>
  );
}
