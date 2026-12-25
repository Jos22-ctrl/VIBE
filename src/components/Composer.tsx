import { useRef, useState } from 'react';
import { Image as ImageIcon, Video, X, Smile } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { createPost } from '@/services/posts';
import { emitRefresh } from '@/hooks/useAppData';
import { fileToDataUrl, uid } from '@/lib/utils';
import type { Media } from '@/types';

export function Composer({ placeholder = '¿Qué está pasando?', replyToPostId = null, onPosted }: { placeholder?: string; replyToPostId?: string | null; onPosted?: () => void }) {
  const { user } = useAuth();
  const [text, setText] = useState('');
  const [media, setMedia] = useState<Media[]>([]);
  const [loading, setLoading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLInputElement>(null);

  if (!user) return null;
  const limit = 500;
  const remaining = limit - text.length;
  const canPost = (text.trim().length > 0 || media.length > 0) && remaining >= 0 && !loading;

  const handleFiles = async (files: FileList | null, type: 'image' | 'video') => {
    if (!files || !files.length) return;
    const file = files[0];
    if (file.size > 5 * 1024 * 1024) { alert('Para la demo, usa archivos de hasta 5 MB.'); return; }
    setLoading(true);
    try {
      const url = await fileToDataUrl(file);
      setMedia((m) => [...m, { id: uid('m'), type, url, alt: file.name }]);
    } finally { setLoading(false); }
  };

  const submit = () => {
    if (!canPost) return;
    createPost(user.id, text, media, replyToPostId ? { replyToPostId } : undefined);
    setText('');
    setMedia([]);
    emitRefresh();
    onPosted?.();
  };

  return (
    <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)', display: 'flex', gap: 12 }}>
      <img src={user.avatar} alt={user.name} style={{ width: 44, height: 44, borderRadius: 14, objectFit: 'cover', background: '#1a2332', flexShrink: 0 }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <textarea
          id="composer-input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={placeholder}
          rows={2}
          style={{ width: '100%', background: 'transparent', border: 'none', outline: 'none', resize: 'none', fontSize: 18, lineHeight: 1.5, color: 'var(--text)', padding: '8px 0' }}
        />
        {media.length > 0 && (
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 10 }}>
            {media.map((m) => (
              <div key={m.id} style={{ position: 'relative', borderRadius: 14, overflow: 'hidden', border: '1px solid var(--border)' }}>
                {m.type === 'image' ? (
                  <img src={m.url} alt={m.alt || ''} style={{ width: 160, height: 120, objectFit: 'cover', display: 'block' }} />
                ) : (
                  <video src={m.url} style={{ width: 220, height: 120, objectFit: 'cover', display: 'block' }} />
                )}
                <button onClick={() => setMedia((arr) => arr.filter((x) => x.id !== m.id))} style={{ position: 'absolute', top: 6, right: 6, width: 28, height: 28, borderRadius: 999, border: 'none', background: 'rgba(0,0,0,0.65)', color: 'white', cursor: 'pointer', display: 'grid', placeItems: 'center' }}>
                  <X size={14} />
                </button>
              </div>
            ))}
          </div>
        )}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--border-soft)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, color: 'var(--accent)' }}>
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => handleFiles(e.target.files, 'image')} />
            <input ref={videoRef} type="file" accept="video/*" hidden onChange={(e) => handleFiles(e.target.files, 'video')} />
            <button onClick={() => fileRef.current?.click()} title="Añadir imagen" style={{ background: 'none', border: 'none', color: 'var(--accent)', padding: 8, borderRadius: 10, cursor: 'pointer' }}><ImageIcon size={20} /></button>
            <button onClick={() => videoRef.current?.click()} title="Añadir vídeo" style={{ background: 'none', border: 'none', color: 'var(--accent)', padding: 8, borderRadius: 10, cursor: 'pointer' }}><Video size={20} /></button>
            <button onClick={() => setText((t) => t + ' 😊')} title="Emoji" style={{ background: 'none', border: 'none', color: 'var(--accent)', padding: 8, borderRadius: 10, cursor: 'pointer' }}><Smile size={20} /></button>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ fontSize: 13, color: remaining < 0 ? 'var(--danger)' : remaining < 40 ? '#F2B14A' : 'var(--text-faint)' }}>{remaining}</span>
            <button className="vibe-btn vibe-btn-primary" onClick={submit} disabled={!canPost} style={{ padding: '10px 20px' }}>
              {loading ? 'Cargando...' : 'Publicar'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
