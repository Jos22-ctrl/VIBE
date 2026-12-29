import { useEffect, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { emitRefresh } from '@/hooks/useAppData';
import { updateProfile } from '@/services/users';
import { logout } from '@/services/auth';
import { useNavigate } from 'react-router-dom';
import { Shield, User, Bell, Palette, Lock, SlidersHorizontal, Save, AlertCircle, LifeBuoy, ShieldAlert } from 'lucide-react';
import type { UserSettings } from '@/types';
import { SupportSection } from './SupportSection';

type Tab = 'account' | 'profile' | 'privacy' | 'security' | 'notifications' | 'appearance' | 'content' | 'support';

const tabs: { key: Tab; label: string; icon: any }[] = [
  { key: 'account', label: 'Cuenta', icon: User },
  { key: 'profile', label: 'Perfil', icon: User },
  { key: 'privacy', label: 'Privacidad', icon: Lock },
  { key: 'security', label: 'Seguridad', icon: Shield },
  { key: 'notifications', label: 'Notificaciones', icon: Bell },
  { key: 'appearance', label: 'Apariencia', icon: Palette },
  { key: 'content', label: 'Contenido', icon: SlidersHorizontal },
  { key: 'support', label: 'Soporte', icon: LifeBuoy },
];

const NOTIFICATION_LABELS: { key: keyof UserSettings['notifications']; label: string }[] = [
  { key: 'likes', label: 'Me gusta' },
  { key: 'comments', label: 'Comentarios' },
  { key: 'follows', label: 'Seguidores' },
  { key: 'reposts', label: 'Republicaciones' },
  { key: 'mentions', label: 'Menciones' },
  { key: 'messages', label: 'Mensajes' },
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
  const isAdult = !!(settings.content.isAdult || user.isAdult);

  return (
    <div>
      <header className="page-header">
        <h1 className="page-title">Configuración</h1>
      </header>

      <div className="settings-grid">
        <aside aria-label="Secciones de configuración">
          <nav className="settings-island" style={{ padding: 6 }}>
            {tabs.map((t) => { const Icon = t.icon; const active = tab === t.key; return (
              <button key={t.key} className={`settings-nav-btn ${active ? 'active' : ''}`} onClick={() => { setTab(t.key); setMsg(''); setError(''); }} aria-current={active ? 'page' : undefined}>
                <Icon size={16} /><span>{t.label}</span>
              </button>
            ); })}
          </nav>
          <div className="settings-island" style={{ padding: 6 }}>
            <button className="vibe-btn vibe-btn-ghost" style={{ width: '100%' }} onClick={() => void doLogout()}>Cerrar sesión</button>
          </div>
        </aside>

        <div style={{ minWidth: 0 }}>
          {msg && <div role="status" style={{ marginBottom: 10, padding: '9px 12px', borderRadius: 10, background: 'var(--bg-elev)', border: '1px solid var(--border)', fontSize: 13 }}>{msg}</div>}
          {error && <div role="alert" style={{ marginBottom: 10, padding: '9px 12px', borderRadius: 10, background: 'var(--bg-elev)', border: '1px solid var(--border)', fontSize: 13, display: 'flex', gap: 8 }}><AlertCircle size={15} style={{ flexShrink: 0 }} /><span>{error}</span></div>}

          {isAdult && (
            <div className="settings-island" style={{ marginBottom: 12, display: 'flex', gap: 10, alignItems: 'flex-start' }}>
              <ShieldAlert size={18} style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <div style={{ fontWeight: 700, fontSize: 14, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>Cuenta +18 <span className="adult-badge">Bajo vigilancia</span></div>
                <p style={{ margin: '4px 0 0 0', fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.5 }}>Publicaste contenido sensible. Tu cuenta está marcada como +18 y bajo vigilancia.</p>
              </div>
            </div>
          )}

          {tab === 'account' && <Island title="Cuenta">
            <Field label="Nombre de usuario">
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <input className="vibe-input" value={handle} onChange={(e) => setHandle(e.target.value)} placeholder="usuario" style={{ flex: 1, minWidth: 160 }} />
                <button className="vibe-btn vibe-btn-primary" onClick={() => void saveHandle()} disabled={saving || handle.trim().replace(/^@/,'').toLowerCase() === user.handle.toLowerCase()}>Guardar</button>
              </div>
            </Field>
            <div style={{ fontSize: 12, color: 'var(--text-faint)' }}>3-20 caracteres: letras, números o _. Tu correo solo se usa para iniciar sesión.</div>
          </Island>}

          {tab === 'profile' && <Island title="Perfil">
            <Field label="Nombre"><input className="vibe-input" value={name} onChange={(e) => setName(e.target.value)} /></Field>
            <Field label="Bio"><textarea className="vibe-input" rows={3} value={bio} onChange={(e) => setBio(e.target.value)} style={{ resize: 'vertical' }} /></Field>
            <Field label="Ubicación"><input className="vibe-input" value={location} onChange={(e) => setLocation(e.target.value)} /></Field>
            <Field label="Sitio web"><input className="vibe-input" value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://..." /></Field>
            <button className="vibe-btn vibe-btn-primary" style={{ alignSelf: 'flex-start' }} onClick={() => void saveProfile()} disabled={saving}><Save size={15} /> {saving ? 'Guardando...' : 'Guardar cambios'}</button>
          </Island>}

          {tab === 'privacy' && <Island title="Privacidad">
            <ToggleRow label="Perfil privado" desc="Solo tus seguidores aprobados verán tu contenido." checked={settings.privacy.privateProfile} onChange={(v) => void patchSettings({ privacy: { ...settings.privacy, privateProfile: v } })} />
            <ToggleRow label="Mostrar actividad" desc="Muestra tendencias y actividad general de tu cuenta." checked={settings.privacy.showActivity} onChange={(v) => void patchSettings({ privacy: { ...settings.privacy, showActivity: v } })} />
            <div>
              <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 8 }}>Quién puede enviarte mensajes</div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {([
                  { value: 'everyone', label: 'Todos' },
                  { value: 'following', label: 'Personas que sigues' },
                  { value: 'none', label: 'Nadie' },
                ] as const).map((opt) => (
                  <button key={opt.value} className={`settings-choice ${settings.privacy.allowMessagesFrom === opt.value ? 'active' : ''}`} onClick={() => void patchSettings({ privacy: { ...settings.privacy, allowMessagesFrom: opt.value } })} aria-pressed={settings.privacy.allowMessagesFrom === opt.value}>{opt.label}</button>
                ))}
              </div>
            </div>
          </Island>}

          {tab === 'security' && <Island title="Seguridad">
            <p style={{ color: 'var(--text-muted)', fontSize: 14, lineHeight: 1.6, margin: 0 }}>Para cambiar tu contraseña, usa la recuperación desde inicio de sesión.</p>
            <button className="vibe-btn vibe-btn-ghost" style={{ alignSelf: 'flex-start' }} onClick={() => navigate('/recover')}>Recuperar contraseña</button>
          </Island>}

          {tab === 'notifications' && <Island title="Notificaciones">
            {NOTIFICATION_LABELS.map((item) => (
              <ToggleRow key={item.key} label={item.label} checked={settings.notifications[item.key]} onChange={(v) => void patchSettings({ notifications: { ...settings.notifications, [item.key]: v } })} />
            ))}
          </Island>}

          {tab === 'appearance' && <Island title="Apariencia">
            <div>
              <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 8 }}>Tema</div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {(['dark', 'light'] as const).map((t) => (
                  <button key={t} className={`settings-choice ${settings.appearance.theme === t ? 'active' : ''}`} onClick={() => void patchSettings({ appearance: { ...settings.appearance, theme: t } })} aria-pressed={settings.appearance.theme === t}>{t === 'dark' ? 'Oscuro' : 'Claro'}</button>
                ))}
              </div>
            </div>
            <div>
              <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 8 }}>Tamaño de fuente</div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {([
                  { value: 'sm', label: 'Pequeño' },
                  { value: 'md', label: 'Mediano' },
                  { value: 'lg', label: 'Grande' },
                ] as const).map((opt) => (
                  <button key={opt.value} className={`settings-choice ${settings.appearance.fontSize === opt.value ? 'active' : ''}`} onClick={() => void patchSettings({ appearance: { ...settings.appearance, fontSize: opt.value } })} aria-pressed={settings.appearance.fontSize === opt.value}>{opt.label}</button>
                ))}
              </div>
            </div>
          </Island>}

          {tab === 'content' && <Island title="Preferencias de contenido">
            <ToggleRow label="Filtro de contenido sensible" desc="Oculta publicaciones marcadas como +18." checked={settings.content.sensitiveFilter} onChange={(v) => void patchSettings({ content: { ...settings.content, sensitiveFilter: v } })} />
            <p style={{ margin: 0, fontSize: 12, color: 'var(--text-faint)', lineHeight: 1.6 }}>Si publicas lenguaje ofensivo, VIBE te pedirá confirmación y marcará tu cuenta como +18 bajo vigilancia.</p>
          </Island>}

          {tab === 'support' && <SupportSection />}
        </div>
      </div>
    </div>
  );
}

function Island({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="settings-island"><h2 style={{ margin: '0 0 14px 0', fontSize: 16, fontWeight: 800 }}>{title}</h2><div style={{ display: 'grid', gap: 14 }}>{children}</div></section>;
}
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label style={{ display: 'block' }}><div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 5 }}>{label}</div>{children}</label>;
}
function ToggleRow({ label, desc, checked, onChange }: { label: string; desc?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="settings-row">
      <div><div style={{ fontWeight: 600, fontSize: 14 }}>{label}</div>{desc && <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 3, lineHeight: 1.4 }}>{desc}</div>}</div>
      <button type="button" className="settings-switch" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}><span /></button>
    </div>
  );
}
