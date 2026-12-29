import { useRef, useState } from 'react';
import { Image as ImageIcon, Video, X, Smile, AlertCircle, ShieldAlert } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { createPost, uploadPostMedia } from '@/services/posts';
import { emitRefresh } from '@/hooks/useAppData';
import { ADULT_WARNING, findProfanity } from '@/lib/contentSafety';
import type { Media } from '@/types';

export function Composer({ placeholder = '¿Qué está pasando?', replyToPostId = null, onPosted }: { placeholder?: string; replyToPostId?: string | null; onPosted?: () => void }) {
  const { user, confirmAdultContent } = useAuth();
  const [text, setText] = useState('');
  const [media, setMedia] = useState<Media[]>([]);
  const [files, setFiles] = useState<File[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [warningOpen, setWarningOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLInputElement>(null);

  if (!user) return null;
  const limit = 500;
  const remaining = limit - text.length;
  const canPost = (text.trim().length > 0 || media.length > 0 || files.length > 0) && remaining >= 0 && !loading;
  const isAdult = !!(user.isAdult || (text && findProfanity(text)));

  const handleFiles = async (picked: FileList | null, type: 'image' | 'video') => {
    if (!picked || !picked.length) return;
    const file = picked[0];
    if (file.size > 8 * 1024 * 1024) { setError('Usa archivos de hasta 8 MB.'); return; }
    setError('');
    const localUrl = URL.createObjectURL(file);
    setFiles((arr) => [...arr, file]);
    setMedia((m) => [...m, { id: `local-${Date.now()}`, type, url: localUrl, alt: file.name }]);
  };

  const publish = async (sensitive: boolean) => {
    setLoading(true); setError('');
    try {
      let uploaded: Media[] = [];
      if (files.length > 0) {
        uploaded = await uploadPostMedia(files, user.id);
      }
      await createPost(user.id, text, uploaded, { ...(replyToPostId ? { replyToPostId } : {}), isSensitive: sensitive });
      setText('');
      setMedia([]);
      setFiles([]);
      emitRefresh();
      onPosted?.();
    } catch (e: any) {
      setError(e?.message || 'No se pudo publicar.');
    } finally { setLoading(false); }
  };

  const submit = async () => {
    if (!canPost) return;
    if (findProfanity(text) && !user.isAdult) { setWarningOpen(true); return; }
    await publish(!!user.isAdult);
  };

  const confirmAndPublish = async () => {
    setWarningOpen(false);
    setError('');
    try {
      await confirmAdultContent();
      await publish(true);
    } catch (e: any) {
      setError(e?.message || 'No se pudo actualizar la cuenta a +18.');
    }
  };

  return (
    <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-soft)', display: 'flex', gap: 12 }}>
      <img src={user.avatar} alt={user.name} style={{ width: 44, height: 44, borderRadius: 14, objectFit: 'cover', background: '#2a2a2a', flexShrink: 0 }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <textarea id="composer-input" value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} rows={2} style={{ width: '100%', background: 'transparent', border: 'none', outline: 'none', resize: 'none', fontSize: 18, lineHeight: 1.5, color: 'var(--text)', padding: '8px 0' }} />
        {media.length > 0 && (
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 10 }}>
            {media.map((m, idx) => (
              <div key={m.id} style={{ position: 'relative', borderRadius: 14, overflow: 'hidden', border: '1px solid var(--border)' }}>
                {m.type === 'image' ? <img src={m.url} alt={m.alt || ''} style={{ width: 160, height: 120, objectFit: 'cover', display: 'block' }} /> : <video src={m.url} style={{ width: 220, height: 120, objectFit: 'cover', display: 'block' }} />}
                <button onClick={() => { setMedia((arr) => arr.filter((x) => x.id !== m.id)); setFiles((arr) => arr.filter((_, i) => i !== idx)); }} style={{ position: 'absolute', top: 6, right: 6, width: 28, height: 28, borderRadius: 999, border: 'none', background: 'rgba(0,0,0,0.65)', color: 'white', cursor: 'pointer', display: 'grid', placeItems: 'center' }}>
                  <X size={14} />
                </button>
              </div>
            ))}
          </div>
        )}
        {error && <div style={{ marginTop: 10, color: 'var(--text)', fontSize: 13, display:'flex', gap:8, alignItems:'center' }}><AlertCircle size={14}/><span>{error}</span></div>}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--border-soft)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, color: 'var(--text-muted)' }}>
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => handleFiles(e.target.files, 'image')} />
            <input ref={videoRef} type="file" accept="video/*" hidden onChange={(e) => handleFiles(e.target.files, 'video')} />
            <button onClick={() => fileRef.current?.click()} title="Añadir imagen" style={{ background: 'none', border: 'none', color: 'var(--text-muted)', padding: 8, borderRadius: 10, cursor: 'pointer', minWidth:44, minHeight:44 }}><ImageIcon size={20} /></button>
            <button onClick={() => videoRef.current?.click()} title="Añadir vídeo" style={{ background: 'none', border: 'none', color: 'var(--text-muted)', padding: 8, borderRadius: 10, cursor: 'pointer', minWidth:44, minHeight:44 }}><Video size={20} /></button>
            <button onClick={() => setText((t) => t + ' 😊')} title="Emoji" style={{ background: 'none', border: 'none', color: 'var(--text-muted)', padding: 8, borderRadius: 10, cursor: 'pointer', minWidth:44, minHeight:44 }}><Smile size={20} /></button>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            {isAdult && <span className="adult-badge">+18</span>}
            <span style={{ fontSize: 13, color: remaining < 0 ? 'var(--danger)' : 'var(--text-faint)' }}>{remaining}</span>
            <button className="vibe-btn vibe-btn-primary" onClick={() => void submit()} disabled={!canPost} style={{ padding: '10px 20px' }}>
              {loading ? 'Publicando...' : 'Publicar'}
            </button>
          </div>
        </div>
      </div>

      {warningOpen && (
        <div className="settings-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="adult-warning-title" onClick={() => setWarningOpen(false)}>
          <div className="settings-modal" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
              <ShieldAlert size={24} style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <h3 id="adult-warning-title" style={{ margin: 0, fontSize: 19, fontWeight: 800 }}>Contenido sensible detectado</h3>
                <p style={{ margin: '12px 0 0 0', fontSize: 15, lineHeight: 1.7, color: 'var(--text)' }}>{ADULT_WARNING}</p>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 22, flexWrap: 'wrap' }}>
              <button className="vibe-btn vibe-btn-ghost" onClick={() => setWarningOpen(false)}>Cancelar</button>
              <button className="vibe-btn vibe-btn-primary" disabled={loading} onClick={() => void confirmAndPublish()}>{loading ? 'Publicando...' : 'Sí, publicar (+18)'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
