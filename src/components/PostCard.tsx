import { Link, useNavigate } from 'react-router-dom';
import { BadgeCheck, Bot, Heart, MessageCircle, MoreHorizontal, Repeat2, Bookmark, Share, Trash2, Pencil, Quote, AlertCircle, ShieldAlert } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Post, User } from '@/types';
import { useAuth } from '@/hooks/useAuth';
import { timeAgo } from '@/lib/utils';
import { getPost, getPostStats, toggleLike, toggleBookmark, toggleRepost, deletePost, editPost, createPost } from '@/services/posts';
import { getUserById } from '@/services/users';
import { emitRefresh } from '@/hooks/useAppData';

function renderContent(text: string) {
  const parts = text.split(/(#[a-zA-Z0-9_áéíóúñÁÉÍÓÚÑ]+|@[a-zA-Z0-9_]+)/g);
  return parts.map((part, i) => {
    if (part.startsWith('#')) return <Link key={i} to={`/explore?q=${encodeURIComponent(part)}`} className="hashtag" style={{ color: 'var(--text)', textDecoration: 'underline' }} onClick={(e)=>e.stopPropagation()}>{part}</Link>;
    if (part.startsWith('@')) { const handle = part.slice(1); return <Link key={i} to={`/profile/${handle}`} className="mention" style={{ color: 'var(--text)', textDecoration: 'underline' }} onClick={(e)=>e.stopPropagation()}>{part}</Link>; }
    return <span key={i}>{part}</span>;
  });
}

export function PostCard({ post, showReplyContext = false, compact = false }: { post: Post; showReplyContext?: boolean; compact?: boolean }) {
  const { user, settings } = useAuth();
  const [revealed, setRevealed] = useState(false);
  const navigate = useNavigate();
  const [author, setAuthor] = useState<User | null>(null);
  const [stats, setStats] = useState({ likes: 0, comments: 0, reposts: 0, bookmarks: 0, liked: false, reposted: false, bookmarked: false });
  const [menuOpen, setMenuOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editText, setEditText] = useState(post.content);
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [quoteText, setQuoteText] = useState('');
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [quoteOf, setQuoteOf] = useState<Post | null>(null);
  const [quoteAuthor, setQuoteAuthor] = useState<User | null>(null);
  const [replyTo, setReplyTo] = useState<Post | null>(null);

  const load = async () => {
    try {
      const [a, s, q, r] = await Promise.all([
        getUserById(post.authorId),
        getPostStats(post.id, user?.id),
        post.quoteOfPostId ? getPost(post.quoteOfPostId) : Promise.resolve(null),
        post.replyToPostId ? getPost(post.replyToPostId) : Promise.resolve(null),
      ]);
      setAuthor(a); setStats(s); setQuoteOf(q); setReplyTo(r);
      if (q) setQuoteAuthor(await getUserById(q.authorId)); else setQuoteAuthor(null);
    } catch (e: any) { setErr(e?.message || 'Error al cargar publicación.'); }
  };

  useEffect(() => { void load(); }, [post.id, post.authorId, post.quoteOfPostId, post.replyToPostId, user?.id]);

  if (err && !author) return <div style={{ padding: 16, borderBottom: '1px solid var(--border-soft)', color: 'var(--text-muted)', display:'flex', gap:8 }}><AlertCircle size={16}/><span>{err}</span></div>;
  if (!author) return <div style={{ padding: 16, borderBottom: '1px solid var(--border-soft)' }}><div className="skeleton" style={{ height: 60 }} /></div>;
  const isOwner = user?.id === author.id;
  const sensitive = !!(post.isSensitive || author.isAdult || author.underReview);
  const hidden = sensitive && !!settings?.content.sensitiveFilter && !revealed;

  const wrap = (name: string, fn: () => Promise<void>) => async (e: React.MouseEvent) => {
    e.stopPropagation(); if (!user) return; setBusy(name); setErr('');
    try { await fn(); await load(); emitRefresh(); } catch (er: any) { setErr(er?.message || 'No se pudo completar la acción.'); } finally { setBusy(''); }
  };

  const onLike = wrap('like', async () => { await toggleLike(user!.id, post.id); });
  const onBookmark = wrap('bookmark', async () => { await toggleBookmark(user!.id, post.id); });
  const onRepost = wrap('repost', async () => { await toggleRepost(user!.id, post.id); });
  const onShare = async (e: React.MouseEvent) => { e.stopPropagation(); const url = `${window.location.origin}/post/${post.id}`; try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch {} };
  const onDelete = async () => { if (!user) return; if (!confirm('¿Eliminar esta publicación? Esta acción no se puede deshacer.')) return; try { await deletePost(post.id, user.id); emitRefresh(); } catch (e: any) { setErr(e?.message || 'No se pudo eliminar.'); } };
  const onSaveEdit = async () => { if (!user || !editText.trim()) return; try { await editPost(post.id, user.id, editText); setEditing(false); await load(); emitRefresh(); } catch (e: any) { setErr(e?.message || 'No se pudo editar.'); } };
  const onQuote = async () => { if (!user || !quoteText.trim()) return; try { await createPost(user.id, quoteText, [], { quoteOfPostId: post.id }); setQuoteText(''); setQuoteOpen(false); emitRefresh(); } catch (e: any) { setErr(e?.message || 'No se pudo citar.'); } };

  const statBtn = (active: boolean) => ({ background: 'none', border: 'none', color: active ? 'var(--text)' : 'var(--text-muted)', fontWeight: active ? 700 : 400, cursor: 'pointer', display:'inline-flex', alignItems:'center', gap:5, minHeight:36, minWidth:36, padding:'6px 0' } as const);

  return (
    <article className="fade-in post-interactive" onClick={() => navigate(`/post/${post.id}`)} style={{ padding: compact ? '10px 14px' : '12px 16px', borderBottom: '1px solid var(--border-soft)', cursor: 'pointer' }}>
      {showReplyContext && replyTo && <div style={{ marginLeft: 52, marginBottom: 6, fontSize: 13, color: 'var(--text-faint)' }}>Respondiendo a una publicación</div>}
      <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
        <Link to={`/profile/${author.handle}`} onClick={(e) => e.stopPropagation()}>
          <img src={author.avatar} alt={author.name} style={{ width: 38, height: 38, borderRadius: 11, objectFit: 'cover', background: '#2a2a2a', flexShrink: 0 }} />
        </Link>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0, flexWrap: 'wrap' }}>
              <Link to={`/profile/${author.handle}`} onClick={(e) => e.stopPropagation()} style={{ fontWeight: 700, fontSize: 14, color: 'var(--text)' }}>{author.name}</Link>
              {author.verified && <BadgeCheck size={14} color="var(--text-muted)" />}
              {author.kind === 'bot' && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 10, fontWeight: 700, color: 'var(--text)', background: 'var(--bg-elev-2)', padding: '1px 6px', borderRadius: 999, border: '1px solid var(--border)' }}><Bot size={11} /> {author.botBadge || 'Bot'}</span>}
              {sensitive && <span className="adult-badge">+18</span>}
              <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>@{author.handle}</span>
              <span style={{ color: 'var(--text-faint)', fontSize: 12 }}>· {timeAgo(post.createdAt)}</span>
              {post.editedAt && <span style={{ color: 'var(--text-faint)', fontSize: 12 }}>(editado)</span>}
            </div>
            {isOwner && (
              <div style={{ position: 'relative' }}>
                <button onClick={(e) => { e.stopPropagation(); setMenuOpen((v) => !v); }} style={{ background: 'none', border: 'none', color: 'var(--text-faint)', padding: 6, borderRadius: 8, cursor: 'pointer', minWidth:36, minHeight:36 }}><MoreHorizontal size={17} /></button>
                {menuOpen && (
                  <div style={{ position: 'absolute', right: 0, top: 40, background: 'var(--bg-elev)', border: '1px solid var(--border)', borderRadius: 12, minWidth: 170, boxShadow: 'var(--shadow)', zIndex: 20, overflow: 'hidden' }} onClick={(e) => e.stopPropagation()}>
                    <button onClick={() => { setEditing(true); setMenuOpen(false); }} style={{ display: 'flex', width: '100%', gap: 10, alignItems: 'center', padding: '12px 14px', background: 'none', border: 'none', color: 'var(--text)', cursor: 'pointer', textAlign: 'left', minHeight:44 }}><Pencil size={15} /> Editar</button>
                    <button onClick={() => { void onDelete(); setMenuOpen(false); }} style={{ display: 'flex', width: '100%', gap: 10, alignItems: 'center', padding: '12px 14px', background: 'none', border: 'none', color: 'var(--text)', cursor: 'pointer', textAlign: 'left', minHeight:44 }}><Trash2 size={15} /> Eliminar</button>
                  </div>
                )}
              </div>
            )}
          </div>

          {hidden && (
            <div onClick={(e) => e.stopPropagation()} style={{ marginTop: 8, padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border)', background: 'var(--bg-elev)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--text-muted)' }}><ShieldAlert size={16} /><span>Contenido sensible (+18) oculto.</span></div>
              <button className="vibe-btn vibe-btn-ghost" style={{ padding: '8px 12px', minHeight: 36 }} onClick={() => setRevealed(true)}>Mostrar de todos modos</button>
            </div>
          )}

          {!hidden && (<>{editing ? (
            <div style={{ marginTop: 10 }} onClick={(e) => e.stopPropagation()}>
              <textarea className="vibe-input" value={editText} onChange={(e) => setEditText(e.target.value)} rows={3} style={{ resize: 'vertical' }} />
              <div style={{ display: 'flex', gap: 8, marginTop: 8, justifyContent: 'flex-end' }}>
                <button className="vibe-btn vibe-btn-ghost" style={{ padding: '8px 14px' }} onClick={() => { setEditing(false); setEditText(post.content); }}>Cancelar</button>
                <button className="vibe-btn vibe-btn-primary" style={{ padding: '8px 14px' }} onClick={() => void onSaveEdit()}>Guardar</button>
              </div>
            </div>
          ) : (
            <div className="post-content" style={{ marginTop: 4, fontSize: 14, lineHeight: 1.55, color: 'var(--text)', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{renderContent(post.content)}</div>
          )}

          {post.media && post.media.length > 0 && (
            <div style={{ marginTop: 12, borderRadius: 16, overflow: 'hidden', border: '1px solid var(--border)', background: '#0f0f0f' }}>
              {post.media.map((m) => m.type === 'image' ? <img key={m.id} src={m.url} alt={m.alt || ''} style={{ width: '100%', display: 'block', maxHeight: 320, objectFit: 'cover' }} /> : <video key={m.id} src={m.url} controls style={{ width: '100%', display: 'block', maxHeight: 320 }} />)}
            </div>
          )}

          {quoteOf && (
            <div onClick={(e) => { e.stopPropagation(); navigate(`/post/${quoteOf.id}`); }} style={{ marginTop: 12, border: '1px solid var(--border)', borderRadius: 14, padding: 12, background: 'rgba(255,255,255,0.02)' }}>
              <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 4 }}>{quoteAuthor ? `${quoteAuthor.name} @${quoteAuthor.handle}` : 'Publicación'}</div>
              <div style={{ fontSize: 14, color: 'var(--text)', whiteSpace: 'pre-wrap' }}>{quoteOf.content || 'Publicación multimedia'}</div>
            </div>
          )}</>)}

          {err && <div style={{ marginTop: 8, fontSize: 13, color: 'var(--text-muted)', display:'flex', gap:6, alignItems:'center' }}><AlertCircle size={14}/><span>{err}</span></div>}

          {!hidden && <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 6, maxWidth: 400, gap: 2 }}>
            <button style={statBtn(false)} onClick={(e) => { e.stopPropagation(); navigate(`/post/${post.id}`); }} aria-label="Comentarios"><MessageCircle size={16} /><span style={{ fontSize: 12 }}>{stats.comments || ''}</span></button>
            <button style={statBtn(stats.reposted)} onClick={onRepost} disabled={busy==='repost'} aria-label="Republicar"><Repeat2 size={16} /><span style={{ fontSize: 12 }}>{stats.reposts || ''}</span></button>
            <button style={statBtn(stats.liked)} onClick={onLike} disabled={busy==='like'} aria-label="Me gusta"><Heart size={16} fill={stats.liked ? 'currentColor' : 'none'} /><span style={{ fontSize: 12 }}>{stats.likes || ''}</span></button>
            <button style={statBtn(stats.bookmarked)} onClick={onBookmark} disabled={busy==='bookmark'} aria-label="Guardar"><Bookmark size={16} fill={stats.bookmarked ? 'currentColor' : 'none'} /></button>
            <button style={statBtn(false)} onClick={(e) => { e.stopPropagation(); setQuoteOpen((v) => !v); }} aria-label="Citar"><Quote size={16} /></button>
            <button style={statBtn(false)} onClick={onShare} aria-label="Compartir"><Share size={16} /><span style={{ fontSize: 12 }}>{copied ? 'Copiado' : ''}</span></button>
          </div>}

          {quoteOpen && (
            <div style={{ marginTop: 12 }} onClick={(e) => e.stopPropagation()}>
              <textarea className="vibe-input" rows={2} placeholder="Añade un comentario..." value={quoteText} onChange={(e) => setQuoteText(e.target.value)} />
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
                <button className="vibe-btn vibe-btn-primary" style={{ padding: '8px 14px' }} onClick={() => void onQuote()}>Citar</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}


