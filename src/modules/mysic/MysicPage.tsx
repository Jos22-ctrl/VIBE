import { useMemo, useRef, useState } from 'react';

type Track = { id: string; name: string; url: string; type: string };

export default function MysicPage() {
  const [tracks, setTracks] = useState<Track[]>([]);
  const [current, setCurrent] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const currentTrack = useMemo(() => tracks.find(t => t.id === current) || null, [tracks, current]);

  const onFiles = (files: FileList | null) => {
    if (!files?.length) return;
    const next: Track[] = Array.from(files).map((f) => ({ id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, name: f.name, url: URL.createObjectURL(f), type: f.type || 'audio/*' }));
    setTracks((prev) => [...next, ...prev]);
    if (!current && next[0]) setCurrent(next[0].id);
  };

  return (
    <div>
      <header style={{ position: 'sticky', top: 0, zIndex: 20, background: 'var(--overlay)', backdropFilter: 'blur(14px)', borderBottom: '1px solid var(--border)', padding: '16px 20px' }}>
        <h1 className="page-title" style={{ margin: 0 }}>Mysic</h1>
        <p style={{ margin: '4px 0 0 0', color: 'var(--text-muted)', fontSize: 14 }}>Tu espacio de música. Soporta cualquier formato de audio.</p>
      </header>
      <div style={{ padding: 20, borderBottom: '1px solid var(--border)' }}>
        <input ref={inputRef} type="file" accept="audio/*,video/*,.mp3,.wav,.ogg,.flac,.m4a,.aac,.opus,.wma,.aiff,.alac,.mid,.midi,.mp4,.webm" multiple hidden onChange={(e) => onFiles(e.target.files)} />
        <button className="vibe-btn vibe-btn-primary" onClick={() => inputRef.current?.click()}>Agregar música</button>
        <p style={{ margin: '12px 0 0 0', color: 'var(--text-muted)', fontSize: 13, lineHeight: 1.7 }}>Puedes cargar música en cualquier formato (reproducción local en esta sesión).</p>
      </div>
      {currentTrack && (
        <div style={{ padding: 20, borderBottom: '1px solid var(--border)', background: 'var(--bg-elev)' }}>
          <div style={{ fontWeight: 700, marginBottom: 8 }}>{currentTrack.name}</div>
          {currentTrack.type.startsWith('video') ? <video controls autoPlay src={currentTrack.url} style={{ width: '100%', maxHeight: 320 }} /> : <audio controls autoPlay src={currentTrack.url} style={{ width: '100%' }} />}
        </div>
      )}
      <div>
        {tracks.length === 0 ? <div className="empty-state"><h3>No hay música todavía</h3><p>Agrega canciones en cualquier formato para reproducirlas aquí.</p></div> : tracks.map((t) => (
          <div key={t.id} style={{ padding: '14px 20px', borderBottom: '1px solid var(--border-soft)', display: 'flex', gap: 12, alignItems: 'center' }}>
            <button onClick={() => setCurrent(t.id)} style={{ flex: 1, textAlign: 'left', background: 'none', border: 'none', color: 'var(--text)', cursor: 'pointer', minHeight: 44, padding: 0 }}>
              <div style={{ fontWeight: current === t.id ? 800 : 500 }}>{t.name}</div>
              <div style={{ fontSize: 12, color: 'var(--text-faint)', marginTop: 4 }}>{t.type || 'audio'}</div>
            </button>
            <button className="vibe-btn vibe-btn-ghost" style={{ padding: '8px 12px' }} onClick={() => { setTracks((prev)=>prev.filter(x=>x.id!==t.id)); if(current===t.id) setCurrent(null); }}>Quitar</button>
          </div>
        ))}
      </div>
      <div style={{ padding: 20, color: 'var(--text-muted)', fontSize: 13, lineHeight: 1.8, borderTop: '1px solid var(--border)' }}>
        Desarrollado por X21 Group ⚡
Con el apoyo de OpenCode
Hecho con 💙 en Guatemala 🇬🇹, corazón del Mundo Maya
      </div>
    </div>
  );
}

