import { useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useRefresh, emitRefresh } from '@/hooks/useAppData';
import { getDb, updateDb } from '@/lib/db';
import { updateProfile } from '@/services/users';
import { logout } from '@/services/auth';
import { useNavigate } from 'react-router-dom';
import { Shield, User, Bell, Palette, Lock, Monitor, Ban, SlidersHorizontal, Save, Trash2 } from 'lucide-react';

type Tab = 'account' | 'profile' | 'privacy' | 'security' | 'notifications' | 'appearance' | 'sessions' | 'blocks' | 'content';

const tabs: { key: Tab; label: string; icon: any }[] = [
  { key: 'account', label: 'Cuenta', icon: User },
  { key: 'profile', label: 'Perfil', icon: User },
  { key: 'privacy', label: 'Privacidad', icon: Lock },
  { key: 'security', label: 'Seguridad', icon: Shield },
  { key: 'notifications', label: 'Notificaciones', icon: Bell },
  { key: 'appearance', label: 'Apariencia', icon: Palette },
  { key: 'sessions', label: 'Sesiones activas', icon: Monitor },
  { key: 'blocks', label: 'Bloqueos', icon: Ban },
  { key: 'content', label: 'Preferencias de contenido', icon: SlidersHorizontal },
];

export default function SettingsPage() {
  const { user, settings, updateSettings, refresh } = useAuth();
  useRefresh();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>('account');
  const [msg, setMsg] = useState('');
  const db = getDb();

  const [name, setName] = useState('');
  const [bio, setBio] = useState('');
  const [location, setLocation] = useState('');
  const [website, setWebsite] = useState('');
  const [handle, setHandle] = useState('');
  const [email, setEmail] = useState('');
  const [mutedInput, setMutedInput] = useState('');
  const [profileInit, setProfileInit] = useState(false);

  if (!user || !settings) return null;

  if (!profileInit) {
    setName(user.name);
    setBio(user.bio || '');
    setLocation(user.location || '');
    setWebsite(user.website || '');
    setHandle(user.handle);
    setEmail(user.email || '');
    setProfileInit(true);
  }

  const sessions = db.sessions.filter((s) => s.userId === user.id).sort((a, b) => b.lastActiveAt.localeCompare(a.lastActiveAt));

  const saveProfile = () => {
    updateProfile(user.id, { name, bio, location, website });
    refresh();
    setMsg('Perfil guardado.');
    setTimeout(() => setMsg(''), 2000);
  };

  const saveAccount = () => {
    const newHandle = handle.trim().replace(/^@/, '');
    const newEmail = email.trim().toLowerCase();
    if (!/^[a-zA-Z0-9_]{3,20}$/.test(newHandle)) { setMsg('Usuario inválido (3-20 caracteres).'); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)) { setMsg('Correo inválido.'); return; }
    const conflict = db.users.find((u) => u.id !== user.id && (u.handle.toLowerCase() === newHandle.toLowerCase() || u.email?.toLowerCase() === newEmail));
    if (conflict) { setMsg('Ese usuario o correo ya está en uso.'); return; }
    updateDb((d) => {
      const u = d.users.find((x) => x.id === user.id);
      if (u) { u.handle = newHandle; u.email = newEmail; }
    });
    refresh();
    setMsg('Cuenta actualizada.');
    setTimeout(() => setMsg(''), 2000);
  };

  const closeOtherSessions = () => {
    updateDb((d) => { d.sessions = d.sessions.filter((s) => !(s.userId === user.id && !s.current)); });
    emitRefresh(); refresh();
    setMsg('Otras sesiones cerradas.');
    setTimeout(() => setMsg(''), 2000);
  };

  const addMutedWord = () => {
    const w = mutedInput.trim().toLowerCase();
    if (!w) return;
    const words = Array.from(new Set([...(settings.content.mutedWords || []), w]));
    updateSettings({ content: { ...settings.content, mutedWords: words } });
    setMutedInput('');
  };
  const removeMutedWord = (w: string) => {
    updateSettings({ content: { ...settings.content, mutedWords: (settings.content.mutedWords || []).filter((x) => x !== w) } });
  };

  const dangerDelete = () => {
    if (!confirm('¿Eliminar tu cuenta local de demo? Se borrarán tus datos de esta sesión.')) return;
    updateDb((d) => {
      d.users = d.users.filter((u) => u.id !== user.id);
      d.posts = d.posts.filter((p) => p.authorId !== user.id);
      d.comments = d.comments.filter((c) => c.authorId !== user.id);
      d.likes = d.likes.filter((l) => l.userId !== user.id);
      d.bookmarks = d.bookmarks.filter((b) => b.userId !== user.id);
      d.reposts = d.reposts.filter((r) => r.userId !== user.id);
      d.follows = d.follows.filter((f) => f.followerId !== user.id && f.followingId !== user.id);
      d.notifications = d.notifications.filter((n) => n.userId !== user.id && n.actorId !== user.id);
      d.messages = d.messages.filter((m) => m.senderId !== user.id);
      d.conversations = d.conversations.filter((c) => !c.participantIds.includes(user.id));
      d.sessions = d.sessions.filter((s) => s.userId !== user.id);
      d.settings = d.settings.filter((s) => s.userId !== user.id);
    });
    void logout().then(() => { refresh(); navigate('/register'); });
  };

  return (
    <div>
      <header style={{ position: 'sticky', top: 0, zIndex: 20, background: 'rgba(10,14,20,0.82)', backdropFilter: 'blur(14px)', borderBottom: '1px solid var(--border)', padding: '16px 20px' }}>
        <h1 className="page-title" style={{ margin: 0 }}>Configuración</h1>
        <p style={{ margin: '4px 0 0 0', color: 'var(--text-muted)', fontSize: 14 }}>Gestiona tu cuenta y tu experiencia en VIBE.</p>
      </header>

      {msg && <div style={{ margin: '16px 20px 0', padding: '10px 14px', background: 'rgba(59,111,240,0.1)', border: '1px solid rgba(59,111,240,0.25)', color: '#9bb8ff', borderRadius: 10, fontSize: 14 }}>{msg}</div>}

      <div style={{ display: 'grid', gridTemplateColumns: '260px minmax(0,1fr)', minHeight: 500 }} className="settings-grid">
        <div style={{ borderRight: '1px solid var(--border)', padding: 12 }}>
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = tab === t.key;
            return (
              <button key={t.key} onClick={() => setTab(t.key)} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 10, padding: '11px 12px', borderRadius: 12, border: 'none', background: active ? 'rgba(59,111,240,0.1)' : 'transparent', color: active ? 'var(--text)' : 'var(--text-muted)', cursor: 'pointer', textAlign: 'left', fontWeight: active ? 700 : 500, marginBottom: 2 }}>
                <Icon size={17} color={active ? 'var(--accent)' : 'currentColor'} />
                <span style={{ fontSize: 14 }}>{t.label}</span>
              </button>
            );
          })}
        </div>

        <div style={{ padding: 24, minWidth: 0 }}>
          {tab === 'account' && (
            <Section title="Cuenta" desc="Información básica de tu cuenta.">
              <Field label="Nombre de usuario">
                <input className="vibe-input" value={handle} onChange={(e) => setHandle(e.target.value)} />
              </Field>
              <Field label="Correo electrónico">
                <input className="vibe-input" value={email} onChange={(e) => setEmail(e.target.value)} />
              </Field>
              <div style={{ display: 'flex', gap: 10, marginTop: 18, flexWrap: 'wrap' }}>
                <button className="vibe-btn vibe-btn-primary" onClick={saveAccount}><Save size={16} /> Guardar cambios</button>
              </div>
              <hr style={{ border: 'none', borderTop: '1px solid var(--border)', margin: '24px 0' }} />
              <h3 style={{ margin: '0 0 8px 0', color: '#ff8a93' }}>Zona de peligro</h3>
              <p style={{ margin: '0 0 12px 0', color: 'var(--text-muted)', fontSize: 14 }}>Eliminará tu cuenta local de demostración en este navegador.</p>
              <button className="vibe-btn vibe-btn-danger" onClick={dangerDelete}><Trash2 size={16} /> Eliminar cuenta demo</button>
            </Section>
          )}

          {tab === 'profile' && (
            <Section title="Perfil" desc="Cómo te ven otras personas en VIBE.">
              <Field label="Nombre"><input className="vibe-input" value={name} onChange={(e) => setName(e.target.value)} /></Field>
              <Field label="Biografía"><textarea className="vibe-input" rows={3} value={bio} onChange={(e) => setBio(e.target.value)} /></Field>
              <Field label="Ubicación"><input className="vibe-input" value={location} onChange={(e) => setLocation(e.target.value)} /></Field>
              <Field label="Sitio web"><input className="vibe-input" value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://..." /></Field>
              <div style={{ marginTop: 18 }}>
                <button className="vibe-btn vibe-btn-primary" onClick={saveProfile}><Save size={16} /> Guardar perfil</button>
              </div>
            </Section>
          )}

          {tab === 'privacy' && (
            <Section title="Privacidad" desc="Controla quién puede ver e interactuar contigo.">
              <ToggleRow label="Perfil privado" desc="Solo tus seguidores aprobados podrán ver tu contenido (demo: marcado en tu perfil)." checked={settings.privacy.privateProfile} onChange={(v) => updateSettings({ privacy: { ...settings.privacy, privateProfile: v } })} />
              <ToggleRow label="Mostrar actividad" desc="Permitir que se muestre actividad general de tu cuenta." checked={settings.privacy.showActivity} onChange={(v) => updateSettings({ privacy: { ...settings.privacy, showActivity: v } })} />
              <Field label="Quién puede enviarte mensajes">
                <select className="vibe-input" value={settings.privacy.allowMessagesFrom} onChange={(e) => updateSettings({ privacy: { ...settings.privacy, allowMessagesFrom: e.target.value as any } })}>
                  <option value="everyone">Todos</option>
                  <option value="following">Personas que sigues</option>
                  <option value="none">Nadie</option>
                </select>
              </Field>
              <p style={{ fontSize: 13, color: 'var(--text-faint)', marginTop: 14 }}>Los cambios se guardan automáticamente en esta demo local.</p>
            </Section>
          )}

          {tab === 'security' && (
            <Section title="Seguridad" desc="Protege tu cuenta.">
              <div style={{ padding: 16, background: 'var(--bg-elev)', border: '1px solid var(--border)', borderRadius: 14, marginBottom: 14 }}>
                <div style={{ fontWeight: 700, marginBottom: 6 }}>Contraseña</div>
                <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: 14, lineHeight: 1.6 }}>En esta demo local la contraseña se guarda solo en tu navegador. En producción, usa un proveedor de autenticación real con hash y políticas seguras.</p>
              </div>
              <div style={{ padding: 16, background: 'var(--bg-elev)', border: '1px solid var(--border)', borderRadius: 14 }}>
                <div style={{ fontWeight: 700, marginBottom: 6 }}>Autenticación de dos factores</div>
                <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: 14, lineHeight: 1.6 }}>No disponible en la demo local. La arquitectura de cuenta está preparada para integrarlo con un backend real.</p>
              </div>
            </Section>
          )}

          {tab === 'notifications' && (
            <Section title="Notificaciones" desc="Elige qué actividad quieres recibir.">
              <ToggleRow label="Me gusta" desc="Cuando alguien da me gusta a tu publicación." checked={settings.notifications.likes} onChange={(v) => updateSettings({ notifications: { ...settings.notifications, likes: v } })} />
              <ToggleRow label="Comentarios" desc="Cuando alguien comenta tu publicación." checked={settings.notifications.comments} onChange={(v) => updateSettings({ notifications: { ...settings.notifications, comments: v } })} />
              <ToggleRow label="Nuevos seguidores" desc="Cuando alguien empieza a seguirte." checked={settings.notifications.follows} onChange={(v) => updateSettings({ notifications: { ...settings.notifications, follows: v } })} />
              <ToggleRow label="Reposts" desc="Cuando alguien repostea tu contenido." checked={settings.notifications.reposts} onChange={(v) => updateSettings({ notifications: { ...settings.notifications, reposts: v } })} />
              <ToggleRow label="Menciones" desc="Cuando alguien te menciona." checked={settings.notifications.mentions} onChange={(v) => updateSettings({ notifications: { ...settings.notifications, mentions: v } })} />
              <ToggleRow label="Mensajes" desc="Cuando recibes un mensaje nuevo." checked={settings.notifications.messages} onChange={(v) => updateSettings({ notifications: { ...settings.notifications, messages: v } })} />
            </Section>
          )}

          {tab === 'appearance' && (
            <Section title="Apariencia" desc="Personaliza cómo se ve VIBE.">
              <Field label="Tema">
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  {(['dark', 'light'] as const).map((t) => (
                    <button key={t} onClick={() => updateSettings({ appearance: { ...settings.appearance, theme: t } })} style={{ padding: '12px 16px', borderRadius: 12, border: `1px solid ${settings.appearance.theme === t ? 'var(--accent)' : 'var(--border)'}`, background: settings.appearance.theme === t ? 'rgba(59,111,240,0.12)' : 'var(--bg-elev)', color: 'var(--text)', cursor: 'pointer', fontWeight: 600 }}>
                      {t === 'dark' ? 'Oscuro' : 'Claro'}
                    </button>
                  ))}
                </div>
              </Field>
              <Field label="Color de acento">
                <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                  {['#3B6FF0', '#7C5CFC', '#34C78A', '#F2B14A', '#F0547A'].map((c) => (
                    <button key={c} onClick={() => updateSettings({ appearance: { ...settings.appearance, accent: c } })} aria-label={c} style={{ width: 34, height: 34, borderRadius: 999, background: c, border: settings.appearance.accent === c ? '3px solid white' : '2px solid transparent', boxShadow: settings.appearance.accent === c ? `0 0 0 2px ${c}` : 'none', cursor: 'pointer' }} />
                  ))}
                  <input type="color" value={settings.appearance.accent} onChange={(e) => updateSettings({ appearance: { ...settings.appearance, accent: e.target.value } })} style={{ width: 42, height: 34, border: '1px solid var(--border)', borderRadius: 8, background: 'transparent', cursor: 'pointer' }} />
                </div>
              </Field>
              <Field label="Tamaño de fuente">
                <select className="vibe-input" value={settings.appearance.fontSize} onChange={(e) => updateSettings({ appearance: { ...settings.appearance, fontSize: e.target.value as any } })}>
                  <option value="sm">Pequeño</option>
                  <option value="md">Mediano</option>
                  <option value="lg">Grande</option>
                </select>
              </Field>
            </Section>
          )}

          {tab === 'sessions' && (
            <Section title="Sesiones activas" desc="Dispositivos donde has iniciado sesión (demo local).">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {sessions.length === 0 ? <p style={{ color: 'var(--text-muted)' }}>No hay sesiones registradas.</p> : sessions.map((s) => (
                  <div key={s.id} style={{ padding: 14, border: '1px solid var(--border)', borderRadius: 14, background: 'var(--bg-elev)', display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center' }}>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 14 }}>{s.device} {s.current && <span style={{ color: '#6BE2B2', fontWeight: 600 }}>(actual)</span>}</div>
                      <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>Última actividad: {new Date(s.lastActiveAt).toLocaleString('es-ES')}</div>
                    </div>
                  </div>
                ))}
              </div>
              <div style={{ marginTop: 16 }}>
                <button className="vibe-btn vibe-btn-ghost" onClick={closeOtherSessions}>Cerrar otras sesiones</button>
              </div>
            </Section>
          )}

          {tab === 'blocks' && (
            <Section title="Bloqueos" desc="Cuentas que has bloqueado.">
              <div style={{ padding: 18, border: '1px solid var(--border)', borderRadius: 14, background: 'var(--bg-elev)', color: 'var(--text-muted)', lineHeight: 1.7 }}>
                No has bloqueado a nadie.
                <div style={{ fontSize: 13, color: 'var(--text-faint)', marginTop: 8 }}>La gestión de bloqueos está preparada en la arquitectura y se puede conectar al backend/servicio de moderación.</div>
              </div>
            </Section>
          )}

          {tab === 'content' && (
            <Section title="Preferencias de contenido" desc="Ajusta lo que quieres ver en VIBE.">
              <ToggleRow label="Filtro de contenido sensible" desc="Oculta contenido marcado como sensible cuando esté disponible." checked={settings.content.sensitiveFilter} onChange={(v) => updateSettings({ content: { ...settings.content, sensitiveFilter: v } })} />
              <Field label="Palabras silenciadas">
                <div style={{ display: 'flex', gap: 8 }}>
                  <input className="vibe-input" value={mutedInput} onChange={(e) => setMutedInput(e.target.value)} placeholder="Añadir palabra..." onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addMutedWord(); } }} />
                  <button className="vibe-btn vibe-btn-ghost" onClick={addMutedWord}>Añadir</button>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
                  {(settings.content.mutedWords || []).length === 0 && <span style={{ fontSize: 13, color: 'var(--text-faint)' }}>No hay palabras silenciadas.</span>}
                  {(settings.content.mutedWords || []).map((w) => (
                    <span key={w} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 10px', borderRadius: 999, background: '#182233', border: '1px solid var(--border)', fontSize: 13 }}>
                      {w}
                      <button onClick={() => removeMutedWord(w)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 0 }}>×</button>
                    </span>
                  ))}
                </div>
              </Field>
            </Section>
          )}
        </div>
      </div>
      <style>{`
        @media (max-width: 900px) {
          .settings-grid { grid-template-columns: 1fr !important; }
          .settings-grid > div:first-child { border-right: none !important; border-bottom: 1px solid var(--border); display: flex; overflow-x: auto; gap: 4px; padding: 10px; }
          .settings-grid > div:first-child button { width: auto !important; white-space: nowrap; }
        }
      `}</style>
    </div>
  );
}

function Section({ title, desc, children }: { title: string; desc: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>{title}</h2>
      <p style={{ margin: '6px 0 20px 0', color: 'var(--text-muted)', fontSize: 14, lineHeight: 1.6 }}>{desc}</p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>{children}</div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label style={{ display: 'block' }}>
      <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 8 }}>{label}</div>
      {children}
    </label>
  );
}

function ToggleRow({ label, desc, checked, onChange }: { label: string; desc: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, padding: '12px 0', borderBottom: '1px solid var(--border-soft)' }}>
      <div>
        <div style={{ fontWeight: 600, fontSize: 14 }}>{label}</div>
        <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4, lineHeight: 1.6 }}>{desc}</div>
      </div>
      <button
        onClick={() => onChange(!checked)}
        aria-pressed={checked}
        style={{ width: 46, height: 28, borderRadius: 999, background: checked ? 'var(--accent)' : '#34445f', border: 'none', position: 'relative', cursor: 'pointer', flexShrink: 0, transition: 'background .18s ease' }}
      >
        <span style={{ position: 'absolute', top: 3, left: checked ? 21 : 3, width: 22, height: 22, borderRadius: 999, background: 'white', transition: 'left .18s ease' }} />
      </button>
    </div>
  );
}

