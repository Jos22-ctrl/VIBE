import { useEffect, useRef, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, MessageCircle, AlertCircle } from 'lucide-react';
import { emitRefresh, useRefresh } from '@/hooks/useAppData';
import { useAuth } from '@/hooks/useAuth';
import { getPost, getComments, addComment } from '@/services/posts';
import { getUserById } from '@/services/users';
import { PostCard } from '@/components/PostCard';
import { timeAgo } from '@/lib/utils';
import type { Comment, Post, User } from '@/types';

export default function PostDetailPage() {
  const { postId } = useParams();
  const { user } = useAuth();
  const refreshTick = useRefresh();
  const [post, setPost] = useState<Post | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [authors, setAuthors] = useState<Record<string, User>>({});
  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const hasLoadedRef = useRef(false);

  const load = async () => {
    if (!postId) return;
    const silent = hasLoadedRef.current;
    if (!silent) setLoading(true);
    setError('');
    try {
      const p = await getPost(postId);
      setPost(p);
      if (p) {
        const c = await getComments(p.id);
        setComments(c);
        const map: Record<string, User> = {};
        for (const cm of c) { if (!map[cm.authorId]) { const u = await getUserById(cm.authorId); if (u) map[cm.authorId] = u; } }
        setAuthors(map);
      }
    } catch (e: any) { if (!silent) setError(e?.message || 'No se pudo cargar la publicación.'); }
    finally { setLoading(false); hasLoadedRef.current = true; }
  };

  useEffect(() => { void load(); }, [postId, refreshTick]);

  if (loading) return <div style={{ padding: 20 }}><div className="skeleton" style={{ height: 120 }} /></div>;
  if (error) return <div style={{ padding: 24, color: 'var(--text-muted)', display:'flex', gap:8 }}><AlertCircle size={16}/><span>{error}</span></div>;
  if (!post) return <div style={{ padding: 40, textAlign: 'center' }}><h2>Publicación no encontrada</h2><Link to="/" style={{ color: 'var(--text)', textDecoration:'underline' }}>Volver al inicio</Link></div>;

  const submit = async () => {
    if (!user || !text.trim()) return;
    setSending(true); setError('');
    try { await addComment(post.id, user.id, text, replyTo); setText(''); setReplyTo(null); await load(); emitRefresh(); }
    catch (e: any) { setError(e?.message || 'No se pudo comentar.'); }
    finally { setSending(false); }
  };

  return (
    <div>
      <header style={{ position: 'sticky', top: 0, zIndex: 20, background: 'var(--overlay)', backdropFilter: 'blur(14px)', borderBottom: '1px solid var(--border)', padding: '14px 20px', display: 'flex', alignItems: 'center', gap: 14 }}>
        <Link to="/" style={{ color: 'var(--text)', display: 'grid', placeItems: 'center', minWidth:44, minHeight:44 }}><ArrowLeft size={20} /></Link>
        <h1 className="page-title" style={{ margin: 0, fontSize: 18 }}>Publicación</h1>
      </header>

      <PostCard post={post} />

      <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)' }}>
        <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 12 }}>Responder</div>
        {replyTo && <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 8 }}>Respondiendo a un comentario <button onClick={() => setReplyTo(null)} style={{ color: 'var(--text)', background: 'none', border: 'none', cursor: 'pointer', textDecoration:'underline' }}>(cancelar)</button></div>}
        <div style={{ display: 'flex', gap: 12 }}>
          {user && <img src={user.avatar} alt={user.name} style={{ width: 40, height: 40, borderRadius: 12, objectFit: 'cover' }} />}
          <div style={{ flex: 1 }}>
            <textarea className="vibe-input" rows={3} placeholder="Escribe una respuesta..." value={text} onChange={(e) => setText(e.target.value)} style={{ resize: 'vertical' }} />
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 10 }}>
              <button className="vibe-btn vibe-btn-primary" onClick={() => void submit()} disabled={!user || !text.trim() || sending}>{sending ? 'Enviando...' : 'Responder'}</button>
            </div>
          </div>
        </div>
      </div>

      <div>
        {comments.length === 0 ? (
          <div className="empty-state">
            <MessageCircle size={28} style={{ margin: '0 auto 10px auto', display: 'block', color: 'var(--text-faint)' }} />
            Aún no hay comentarios. Sé el primero en responder.
          </div>
        ) : comments.map((c) => {
          const author = authors[c.authorId];
          if (!author) return null;
          return (
            <div key={c.id} style={{ padding: '14px 20px', borderBottom: '1px solid var(--border-soft)', display: 'flex', gap: 12 }}>
              <Link to={`/profile/${author.handle}`}><img src={author.avatar} alt={author.name} style={{ width: 40, height: 40, borderRadius: 12, objectFit: 'cover' }} /></Link>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <Link to={`/profile/${author.handle}`} style={{ fontWeight: 700, fontSize: 14 }}>{author.name}</Link>
                  <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>@{author.handle}</span>
                  <span style={{ color: 'var(--text-faint)', fontSize: 13 }}>· {timeAgo(c.createdAt)}</span>
                  {author.kind === 'bot' && <span style={{ fontSize: 10, color: 'var(--text)', background: 'var(--bg-elev-2)', padding: '2px 6px', borderRadius: 999, border:'1px solid var(--border)' }}>Bot</span>}
                </div>
                <div style={{ marginTop: 4, fontSize: 14, lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>{c.content}</div>
                <button onClick={() => { setReplyTo(c.id); setText((t) => t || `@${author.handle} `); document.querySelector('textarea')?.focus(); }} style={{ marginTop: 8, background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: 13, cursor: 'pointer', padding: 0, textDecoration:'underline', minHeight:44 }}>Responder</button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
