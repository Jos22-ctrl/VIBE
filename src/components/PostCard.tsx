import { Link, useNavigate } from 'react-router-dom';
import { BadgeCheck, Bot, Heart, MessageCircle, MoreHorizontal, Repeat2, Bookmark, Share, Trash2, Pencil, Quote } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { Post } from '@/types';
import { getDb } from '@/lib/db';
import { useAuth } from '@/hooks/useAuth';
import { timeAgo, cn } from '@/lib/utils';
import { getPostStats, toggleLike, toggleBookmark, toggleRepost, deletePost, editPost, createPost } from '@/services/posts';
import { emitRefresh } from '@/hooks/useAppData';

function renderContent(text: string) {
  // split by mentions/hashtags
  const parts = text.split(/(#[a-zA-Z0-9_áéíóúñÁÉÍÓÚÑ]+|@[a-zA-Z0-9_]+)/g);
  return parts.map((part, i) => {
    if (part.startsWith('#')) {
      return <Link key={i} to={`/explore?q=${encodeURIComponent(part)}`} className="hashtag" style={{ color: 'var(--accent)' }}>{part}</Link>;
    }
    if (part.startsWith('@')) {
      const handle = part.slice(1);
      return <Link key={i} to={`/profile/${handle}`} className="mention" style={{ color: 'var(--accent)' }}>{part}</Link>;
    }
    return <span key={i}>{part}</span>;
  });
}

export function PostCard({ post, showReplyContext = false, compact = false }: { post: Post; showReplyContext?: boolean; compact?: boolean }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const db = getDb();
  const author = db.users.find((u) => u.id === post.authorId);
  const stats = getPostStats(post.id, user?.id);
  const [menuOpen, setMenuOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editText, setEditText] = useState(post.content);
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [quoteText, setQuoteText] = useState('');
  const [copied, setCopied] = useState(false);

  const replyTo = useMemo(() => post.replyToPostId ? db.posts.find((p) => p.id === post.replyToPostId) : null, [post.replyToPostId, db.posts]);
  const quoteOf = useMemo(() => post.quoteOfPostId ? db.posts.find((p) => p.id === post.quoteOfPostId) : null, [post.quoteOfPostId, db.posts]);
  const quoteAuthor = quoteOf ? db.users.find((u) => u.id === quoteOf.authorId) : null;

  if (!author) return null;
  const isOwner = user?.id === author.id;

  const onLike = (e: React.MouseEvent) => { e.stopPropagation(); if (!user) return; toggleLike(user.id, post.id); emitRefresh(); };
  const onBookmark = (e: React.MouseEvent) => { e.stopPropagation(); if (!user) return; toggleBookmark(user.id, post.id); emitRefresh(); };
  const onRepost = (e: React.MouseEvent) => { e.stopPropagation(); if (!user) return; toggleRepost(user.id, post.id); emitRefresh(); };
  const onShare = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const url = `${window.location.origin}/post/${post.id}`;
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* ignore */ }
  };
  const onDelete = () => {
    if (!user) return;
    if (confirm('¿Eliminar esta publicación? Esta acción no se puede deshacer.')) {
      deletePost(post.id, user.id);
      emitRefresh();
    }
  };
  const onSaveEdit = () => {
    if (!user || !editText.trim()) return;
    editPost(post.id, user.id, editText);
    setEditing(false);
    emitRefresh();
  };
  const onQuote = () => {
    if (!user || !quoteText.trim()) return;
    createPost(user.id, quoteText, [], { quoteOfPostId: post.id });
    setQuoteText('');
    setQuoteOpen(false);
    emitRefresh();
  };

  return (
    <article
      className="fade-in"
      onClick={() => navigate(`/post/${post.id}`)}
      style={{ padding: compact ? '14px 16px' : '16px 20px', borderBottom: '1px solid var(--border)', cursor: 'pointer', transition: 'background .15s ease' }}
      onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.015)'; }}
      onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
    >
      {showReplyContext && replyTo && (
        <div style={{ marginLeft: 52, marginBottom: 6, fontSize: 13, color: 'var(--text-faint)' }}>
          Respondiendo a una publicación
        </div>
      )}
      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
        <Link to={`/profile/${author.handle}`} onClick={(e) => e.stopPropagation()}>
          <img src={author.avatar} alt={author.name} style={{ width: 44, height: 44, borderRadius: 14, objectFit: 'cover', background: '#1a2332', flexShrink: 0 }} />
        </Link>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0, flexWrap: 'wrap' }}>
              <Link to={`/profile/${author.handle}`} onClick={(e) => e.stopPropagation()} style={{ fontWeight: 700, fontSize: 15, color: 'var(--text)' }}>{author.name}</Link>
              {author.verified && <BadgeCheck size={16} color="var(--accent)" />}
              {author.kind === 'bot' && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, fontWeight: 700, color: '#8fb0ff', background: 'rgba(59,111,240,0.12)', padding: '2px 8px', borderRadius: 999, border: '1px solid rgba(59,111,240,0.2)' }}>
                  <Bot size={12} /> {author.botBadge || 'Bot'}
                </span>
              )}
              <span style={{ color: 'var(--text-muted)', fontSize: 14 }}>@{author.handle}</span>
              <span style={{ color: 'var(--text-faint)', fontSize: 14 }}>· {timeAgo(post.createdAt)}</span>
              {post.editedAt && <span style={{ color: 'var(--text-faint)', fontSize: 12 }}>(editado)</span>}
            </div>
            {isOwner && (
              <div style={{ position: 'relative' }}>
                <button onClick={(e) => { e.stopPropagation(); setMenuOpen((v) => !v); }} style={{ background: 'none', border: 'none', color: 'var(--text-faint)', padding: 6, borderRadius: 8, cursor: 'pointer' }}>
                  <MoreHorizontal size={18} />
                </button>
                {menuOpen && (
                  <div style={{ position: 'absolute', right: 0, top: 32, background: '#141c28', border: '1px solid var(--border)', borderRadius: 12, minWidth: 170, boxShadow: 'var(--shadow)', zIndex: 20, overflow: 'hidden' }} onClick={(e) => e.stopPropagation()}>
                    <button onClick={() => { setEditing(true); setMenuOpen(false); }} style={{ display: 'flex', width: '100%', gap: 10, alignItems: 'center', padding: '10px 14px', background: 'none', border: 'none', color: 'var(--text)', cursor: 'pointer', textAlign: 'left' }}>
                      <Pencil size={15} /> Editar
                    </button>
                    <button onClick={() => { onDelete(); setMenuOpen(false); }} style={{ display: 'flex', width: '100%', gap: 10, alignItems: 'center', padding: '10px 14px', background: 'none', border: 'none', color: '#ff7b85', cursor: 'pointer', textAlign: 'left' }}>
                      <Trash2 size={15} /> Eliminar
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {editing ? (
            <div style={{ marginTop: 10 }} onClick={(e) => e.stopPropagation()}>
              <textarea className="vibe-input" value={editText} onChange={(e) => setEditText(e.target.value)} rows={3} style={{ resize: 'vertical' }} />
              <div style={{ display: 'flex', gap: 8, marginTop: 8, justifyContent: 'flex-end' }}>
                <button className="vibe-btn vibe-btn-ghost" style={{ padding: '8px 14px' }} onClick={() => { setEditing(false); setEditText(post.content); }}>Cancelar</button>
                <button className="vibe-btn vibe-btn-primary" style={{ padding: '8px 14px' }} onClick={onSaveEdit}>Guardar</button>
              </div>
            </div>
          ) : (
            <div className="post-content" style={{ marginTop: 6, fontSize: 15, lineHeight: 1.65, color: 'var(--text)', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
              {renderContent(post.content)}
            </div>
          )}

          {post.media && post.media.length > 0 && (
            <div style={{ marginTop: 12, borderRadius: 16, overflow: 'hidden', border: '1px solid var(--border)', background: '#0d131d' }}>
              {post.media.map((m) => (
                m.type === 'image' ? (
                  <img key={m.id} src={m.url} alt={m.alt || 'Imagen de publicación'} style={{ width: '100%', maxHeight: 420, objectFit: 'cover', display: 'block' }} loading="lazy" />
                ) : (
                  <video key={m.id} src={m.url} controls style={{ width: '100%', maxHeight: 420, display: 'block' }} />
                )
              ))}
            </div>
          )}

          {quoteOf && (
            <div onClick={(e) => { e.stopPropagation(); navigate(`/post/${quoteOf.id}`); }} style={{ marginTop: 12, border: '1px solid var(--border)', borderRadius: 14, padding: 12, background: 'rgba(255,255,255,0.02)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: 'var(--text-muted)', marginBottom: 4 }}>
                <span style={{ fontWeight: 700, color: 'var(--text)' }}>{quoteAuthor?.name || 'Usuario'}</span>
                <span>@{quoteAuthor?.handle || 'usuario'}</span>
              </div>
              <div style={{ fontSize: 14, color: 'var(--text-muted)', whiteSpace: 'pre-wrap' }}>{quoteOf.content}</div>
            </div>
          )}

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 12, maxWidth: 460, color: 'var(--text-muted)' }}>
            <button onClick={(e) => { e.stopPropagation(); navigate(`/post/${post.id}`); }} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', padding: 6, borderRadius: 8 }}>
              <MessageCircle size={18} /><span style={{ fontSize: 13 }}>{stats.comments || ''}</span>
            </button>
            <div style={{ position: 'relative', display: 'inline-flex' }}>
              <button onClick={onRepost} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: 'none', border: 'none', color: stats.reposted ? '#34C78A' : 'inherit', cursor: 'pointer', padding: 6, borderRadius: 8 }}>
                <Repeat2 size={18} /><span style={{ fontSize: 13 }}>{stats.reposts || ''}</span>
              </button>
              <button onClick={(e) => { e.stopPropagation(); setQuoteOpen((v) => !v); }} title="Citar" style={{ background: 'none', border: 'none', color: 'var(--text-faint)', cursor: 'pointer', padding: 6, marginLeft: -2 }}>
                <Quote size={14} />
              </button>
            </div>
            <button onClick={onLike} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: 'none', border: 'none', color: stats.liked ? '#F0547A' : 'inherit', cursor: 'pointer', padding: 6, borderRadius: 8 }}>
              <Heart size={18} fill={stats.liked ? '#F0547A' : 'none'} /><span style={{ fontSize: 13 }}>{stats.likes || ''}</span>
            </button>
            <button onClick={onBookmark} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: 'none', border: 'none', color: stats.bookmarked ? 'var(--accent)' : 'inherit', cursor: 'pointer', padding: 6, borderRadius: 8 }}>
              <Bookmark size={18} fill={stats.bookmarked ? 'var(--accent)' : 'none'} />
            </button>
            <button onClick={onShare} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: 'none', border: 'none', color: copied ? 'var(--accent)' : 'inherit', cursor: 'pointer', padding: 6, borderRadius: 8 }}>
              <Share size={18} /><span style={{ fontSize: 12 }}>{copied ? 'Copiado' : ''}</span>
            </button>
          </div>

          {quoteOpen && (
            <div style={{ marginTop: 10, padding: 12, background: '#0f1622', border: '1px solid var(--border)', borderRadius: 12 }} onClick={(e) => e.stopPropagation()}>
              <textarea className="vibe-input" rows={2} placeholder="Añade un comentario..." value={quoteText} onChange={(e) => setQuoteText(e.target.value)} />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 8 }}>
                <button className="vibe-btn vibe-btn-ghost" style={{ padding: '7px 12px' }} onClick={() => setQuoteOpen(false)}>Cancelar</button>
                <button className="vibe-btn vibe-btn-primary" style={{ padding: '7px 12px' }} onClick={onQuote} disabled={!quoteText.trim()}>Citar</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
