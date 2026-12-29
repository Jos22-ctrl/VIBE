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
      <header className="page-header">
        <h1 className="page-title">Mysic</h1>
      </header>
      <div style={{ padding: 14, borderBottom: '1px solid var(--border)' }}>
        <input ref={inputRef} type="file" accept="audio/*,video/*,.mp3,.wav,.ogg,.flac,.m4a,.aac,.opus,.wma,.aiff,.alac,.mid,.midi,.mp4,.webm" multiple hidden onChange={(e) => onFiles(e.target.files)} />
        <button className="vibe-btn vibe-btn-primary" onClick={() => inputRef.current?.click()}>Agregar música</button>
      </div>
      {currentTrack && (
        <div style={{ padding: 14, borderBottom: '1px solid var(--border)', background: 'var(--bg-elev)' }}>
          <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 8 }}>{currentTrack.name}</div>
          {currentTrack.type.startsWith('video') ? <video controls autoPlay src={currentTrack.url} style={{ width: '100%', maxHeight: 280 }} /> : <audio controls autoPlay src={currentTrack.url} style={{ width: '100%' }} />}
        </div>
      )}
      <div>
        {tracks.length === 0 ? <div className="empty-state"><p>Agrega canciones para reproducirlas aquí.</p></div> : tracks.map((t) => (
          <div key={t.id} style={{ padding: '10px 14px', borderBottom: '1px solid var(--border-soft)', display: 'flex', gap: 10, alignItems: 'center' }}>
            <button onClick={() => setCurrent(t.id)} style={{ flex: 1, textAlign: 'left', background: 'none', border: 'none', color: 'var(--text)', cursor: 'pointer', minHeight: 36, padding: 0 }}>
              <div style={{ fontWeight: current === t.id ? 800 : 500, fontSize: 14 }}>{t.name}</div>
              <div style={{ fontSize: 12, color: 'var(--text-faint)', marginTop: 2 }}>{t.type || 'audio'}</div>
            </button>
            <button className="vibe-btn vibe-btn-ghost" style={{ padding: '7px 11px' }} onClick={() => { setTracks((prev)=>prev.filter(x=>x.id!==t.id)); if(current===t.id) setCurrent(null); }}>Quitar</button>
          </div>
        ))}
      </div>
          </div>
  );
}

