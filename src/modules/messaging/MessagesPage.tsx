import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, BadgeCheck, Bot, Image as ImageIcon, Info, Search, Send, X } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useRefresh, emitRefresh } from '@/hooks/useAppData';
import { getDb } from '@/lib/db';
import { getConversationMessages, getOtherParticipant, listConversations, markConversationRead, sendMessage, getOrCreateConversation } from '@/services/messaging';
import { formatTime, timeAgo, fileToDataUrl } from '@/lib/utils';

export default function MessagesPage() {
  const { user } = useAuth();
  useRefresh();
  const { conversationId } = useParams();
  const navigate = useNavigate();
  const db = getDb();
  const [query, setQuery] = useState('');
  const [text, setText] = useState('');
  const [image, setImage] = useState<string | null>(null);
  const [newOpen, setNewOpen] = useState(false);
  const [peopleQuery, setPeopleQuery] = useState('');
  const [typingFor, setTypingFor] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const convs = useMemo(() => (user ? listConversations(user.id) : []), [user?.id, db.conversations, db.messages]);
  const active = useMemo(() => convs.find((c) => c.id === conversationId) || null, [convs, conversationId]);
  const other = active && user ? getOtherParticipant(active, user.id) : null;
  const messages = useMemo(() => (active ? getConversationMessages(active.id) : []), [active?.id, db.messages]);

  useEffect(() => {
    if (active && user) {
      markConversationRead(active.id, user.id);
      emitRefresh();
    }
  }, [active, user?.id, messages.length]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, typingFor]);

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail as { conversationId?: string } | undefined;
      if (detail?.conversationId && detail.conversationId === active?.id) {
        setTypingFor(null);
        emitRefresh();
      }
    };
    window.addEventListener('vibe:messages-updated', handler as EventListener);
    return () => window.removeEventListener('vibe:messages-updated', handler as EventListener);
  }, [active?.id]);

  if (!user) return null;

  const filteredConvs = convs.filter((c) => {
    const o = getOtherParticipant(c, user.id);
    if (!o) return false;
    const q = query.toLowerCase().trim();
    if (!q) return true;
    return o.name.toLowerCase().includes(q) || o.handle.toLowerCase().includes(q);
  });

  const people = db.users.filter(
    (u) =>
      u.id !== user.id &&
      (u.name.toLowerCase().includes(peopleQuery.toLowerCase()) || u.handle.toLowerCase().includes(peopleQuery.toLowerCase())),
  );

  const openConversationWith = (otherId: string) => {
    const conv = getOrCreateConversation(user.id, otherId);
    setNewOpen(false);
    setPeopleQuery('');
    emitRefresh();
    navigate(`/messages/${conv.id}`);
  };

  const onSend = async () => {
    if (!active || (!text.trim() && !image)) return;
    const content = text.trim() || (image ? 'Imagen' : '');
    sendMessage(active.id, user.id, content, image || undefined);
    const otherUser = getOtherParticipant(active, user.id);
    setText('');
    setImage(null);
    emitRefresh();
    if (otherUser?.id === 'u_sydia') {
      setTypingFor(active.id);
      setTimeout(() => {
        setTypingFor((curr) => (curr === active.id ? null : curr));
      }, 2500);
    }
  };

  const onPickImage = async (file: File | null) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      alert('Para la demo, usa imágenes de hasta 5 MB.');
      return;
    }
    const url = await fileToDataUrl(file);
    setImage(url);
  };

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column' }}>
      <header style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)', background: 'rgba(10,14,20,0.82)', backdropFilter: 'blur(14px)', position: 'sticky', top: 0, zIndex: 10 }}>
        <h1 className="page-title" style={{ margin: 0 }}>Mensajes</h1>
      </header>

      <div style={{ display: 'grid', gridTemplateColumns: active ? '340px minmax(0,1fr)' : '1fr', minHeight: 0, flex: 1 }} className="messages-grid">
        <div style={{ borderRight: active ? '1px solid var(--border)' : 'none', minHeight: 0, overflowY: 'auto', display: 'block' }} className={active ? 'msg-list-pane' : ''}>
          <div style={{ padding: 16, display: 'flex', gap: 8 }}>
            <div style={{ position: 'relative', flex: 1 }}>
              <Search size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-faint)' }} />
              <input className="vibe-input vibe-input-icon" placeholder="Buscar conversaciones" value={query} onChange={(e) => setQuery(e.target.value)} style={{ padding: '10px 12px 10px 38px' }} />
            </div>
            <button className="vibe-btn vibe-btn-primary" style={{ padding: '10px 14px' }} onClick={() => setNewOpen(true)}>Nuevo</button>
          </div>

          {newOpen && (
            <div style={{ margin: '0 16px 16px 16px', padding: 14, border: '1px solid var(--border)', borderRadius: 14, background: 'var(--bg-elev)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <div style={{ fontWeight: 700 }}>Nuevo mensaje</div>
                <button onClick={() => setNewOpen(false)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}><X size={16} /></button>
              </div>
              <input className="vibe-input" placeholder="Buscar persona..." value={peopleQuery} onChange={(e) => setPeopleQuery(e.target.value)} style={{ marginBottom: 10 }} />
              <div style={{ maxHeight: 220, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 4 }}>
                {people.map((p) => (
                  <button key={p.id} onClick={() => openConversationWith(p.id)} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 8px', background: 'transparent', border: 'none', borderRadius: 10, cursor: 'pointer', textAlign: 'left', color: 'var(--text)' }}>
                    <img src={p.avatar} alt={p.name} style={{ width: 36, height: 36, borderRadius: 12, objectFit: 'cover' }} />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 14, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6 }}>
                        {p.name}
                        {p.kind === 'bot' && <span style={{ fontSize: 10, color: '#8fb0ff', background: 'rgba(59,111,240,0.12)', padding: '2px 6px', borderRadius: 999 }}>Bot</span>}
                      </div>
                      <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>@{p.handle}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {filteredConvs.length === 0 ? (
            <div style={{ padding: 28, color: 'var(--text-muted)', textAlign: 'center', lineHeight: 1.7 }}>
              No tienes conversaciones todavía. Empieza una nueva con alguien o escribe a{' '}
              <button onClick={() => openConversationWith('u_sydia')} style={{ color: 'var(--accent)', background: 'none', border: 'none', cursor: 'pointer', font: 'inherit' }}>@Sydia</button>.
            </div>
          ) : (
            filteredConvs.map((c) => {
              const o = getOtherParticipant(c, user.id);
              if (!o) return null;
              const msgs = getConversationMessages(c.id);
              const last = msgs[msgs.length - 1];
              const unread = msgs.filter((m) => m.senderId !== user.id && !m.readBy.includes(user.id)).length;
              const isActive = c.id === active?.id;
              return (
                <button key={c.id} onClick={() => navigate(`/messages/${c.id}`)} style={{ width: '100%', padding: '14px 16px', display: 'flex', gap: 12, alignItems: 'center', background: isActive ? 'rgba(59,111,240,0.08)' : 'transparent', border: 'none', borderBottom: '1px solid var(--border-soft)', cursor: 'pointer', textAlign: 'left' }}>
                  <img src={o.avatar} alt={o.name} style={{ width: 48, height: 48, borderRadius: 16, objectFit: 'cover', background: '#1a2332' }} />
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'baseline' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                        <span style={{ fontWeight: 700, fontSize: 14, color: 'var(--text)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{o.name}</span>
                        {o.kind === 'bot' && <Bot size={13} color="#8fb0ff" />}
                      </div>
                      <span style={{ fontSize: 12, color: 'var(--text-faint)', flexShrink: 0 }}>{last ? timeAgo(last.createdAt) : ''}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, marginTop: 4 }}>
                      <span style={{ fontSize: 13, color: unread ? 'var(--text)' : 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', fontWeight: unread ? 600 : 400 }}>
                        {last ? `${last.senderId === user.id ? 'Tú: ' : ''}${last.content}` : 'Sin mensajes'}
                      </span>
                      {unread > 0 && <span style={{ minWidth: 20, height: 20, borderRadius: 999, background: 'var(--accent)', color: 'white', fontSize: 11, fontWeight: 700, display: 'grid', placeItems: 'center', padding: '0 5px' }}>{unread}</span>}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {active ? (
          <div style={{ minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column', background: '#0b1018' }} className="msg-thread-pane">
            <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: 12, background: 'rgba(10,14,20,0.9)' }}>
              <button className="msg-back" onClick={() => navigate('/messages')} style={{ display: 'none', background: 'none', border: 'none', color: 'var(--text)', cursor: 'pointer', padding: 4 }}><ArrowLeft size={20} /></button>
              {other && (
                <>
                  <Link to={`/profile/${other.handle}`}>
                    <img src={other.avatar} alt={other.name} style={{ width: 40, height: 40, borderRadius: 14, objectFit: 'cover' }} />
                  </Link>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Link to={`/profile/${other.handle}`} style={{ fontWeight: 700 }}>{other.name}</Link>
                      {other.verified && <BadgeCheck size={16} color="var(--accent)" />}
                      {other.kind === 'bot' && <span style={{ fontSize: 11, color: '#8fb0ff', background: 'rgba(59,111,240,0.12)', padding: '2px 8px', borderRadius: 999, border: '1px solid rgba(59,111,240,0.2)' }}>{other.botBadge || 'Bot'}</span>}
                    </div>
                    <div style={{ fontSize: 13, color: other.kind === 'bot' ? '#8fb0ff' : 'var(--text-muted)' }}>
                      {other.kind === 'bot' ? 'Cuenta automatizada · Respuestas de prueba' : `@${other.handle}`}
                    </div>
                  </div>
                  {other.kind === 'bot' && (
                    <div title="Sydia es un bot de prueba" style={{ color: 'var(--text-faint)' }}><Info size={18} /></div>
                  )}
                </>
              )}
            </div>

            <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: 20, display: 'flex', flexDirection: 'column', gap: 10 }}>
              {other?.kind === 'bot' && (
                <div style={{ alignSelf: 'center', maxWidth: 420, textAlign: 'center', padding: '10px 14px', background: 'rgba(59,111,240,0.08)', border: '1px solid rgba(59,111,240,0.18)', borderRadius: 14, color: 'var(--text-muted)', fontSize: 13, lineHeight: 1.6, marginBottom: 8 }}>
                  Conversación con una cuenta automatizada de prueba. Sydia no es una persona real.
                </div>
              )}
              {messages.map((m) => {
                const mine = m.senderId === user.id;
                return (
                  <div key={m.id} style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: 'min(78%, 560px)' }}>
                    {m.imageUrl && (
                      <img src={m.imageUrl} alt="Imagen enviada" style={{ width: '100%', borderRadius: 16, border: '1px solid var(--border)', marginBottom: m.content && m.content !== 'Imagen' ? 6 : 0, display: 'block' }} />
                    )}
                    {(!m.imageUrl || (m.content && m.content !== 'Imagen')) && (
                      <div style={{ padding: '12px 14px', borderRadius: mine ? '18px 18px 6px 18px' : '18px 18px 18px 6px', background: mine ? 'var(--accent)' : '#182233', color: 'white', border: mine ? 'none' : '1px solid var(--border)', lineHeight: 1.55, fontSize: 14, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                        {m.content}
                      </div>
                    )}
                    <div style={{ fontSize: 11, color: 'var(--text-faint)', marginTop: 4, textAlign: mine ? 'right' : 'left', padding: '0 4px' }}>
                      {formatTime(m.createdAt)} {mine && (m.readBy.some((id) => id !== user.id) ? '· Leído' : '· Enviado')}
                    </div>
                  </div>
                );
              })}
              {typingFor === active.id && (
                <div style={{ alignSelf: 'flex-start', padding: '12px 14px', borderRadius: '18px 18px 18px 6px', background: '#182233', border: '1px solid var(--border)', color: 'var(--text-muted)', fontSize: 14 }}>
                  <span style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}>
                    <span>Sydia está escribiendo</span>
                    <span style={{ display: 'inline-flex', gap: 3 }}>
                      <i style={{ width: 5, height: 5, borderRadius: 999, background: '#8fb0ff', display: 'inline-block' }} />
                      <i style={{ width: 5, height: 5, borderRadius: 999, background: '#8fb0ff', display: 'inline-block' }} />
                      <i style={{ width: 5, height: 5, borderRadius: 999, background: '#8fb0ff', display: 'inline-block' }} />
                    </span>
                  </span>
                </div>
              )}
              <div ref={bottomRef} />
            </div>

            <div style={{ padding: 16, borderTop: '1px solid var(--border)', background: 'rgba(10,14,20,0.95)' }}>
              {image && (
                <div style={{ marginBottom: 10, position: 'relative', width: 'fit-content' }}>
                  <img src={image} alt="Vista previa" style={{ width: 120, height: 90, objectFit: 'cover', borderRadius: 12, border: '1px solid var(--border)' }} />
                  <button onClick={() => setImage(null)} style={{ position: 'absolute', top: -6, right: -6, width: 24, height: 24, borderRadius: 999, background: '#222', color: 'white', border: '1px solid var(--border)', cursor: 'pointer', display: 'grid', placeItems: 'center' }}><X size={12} /></button>
                </div>
              )}
              <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end' }}>
                <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => onPickImage(e.target.files?.[0] || null)} />
                <button onClick={() => fileRef.current?.click()} style={{ background: 'none', border: '1px solid var(--border)', color: 'var(--text-muted)', width: 44, height: 44, borderRadius: 12, cursor: 'pointer', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
                  <ImageIcon size={18} />
                </button>
                <textarea
                  className="vibe-input"
                  rows={1}
                  placeholder="Escribe un mensaje..."
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void onSend(); } }}
                  style={{ resize: 'none', minHeight: 44, maxHeight: 140 }}
                />
                <button className="vibe-btn vibe-btn-primary" onClick={() => void onSend()} disabled={!text.trim() && !image} style={{ width: 44, height: 44, padding: 0, flexShrink: 0 }}>
                  <Send size={18} />
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="msg-empty-pane" style={{ display: 'grid', placeItems: 'center', padding: 40, color: 'var(--text-muted)', minHeight: 400 }}>
            <div style={{ textAlign: 'center', maxWidth: 340 }}>
              <div style={{ width: 72, height: 72, borderRadius: 24, background: 'rgba(59,111,240,0.12)', color: 'var(--accent)', display: 'grid', placeItems: 'center', margin: '0 auto 16px auto' }}><Send size={30} /></div>
              <h2 style={{ margin: '0 0 8px 0', color: 'var(--text)' }}>Tus mensajes</h2>
              <p style={{ margin: 0, lineHeight: 1.7 }}>Selecciona una conversación o inicia una nueva. También puedes hablar con Sydia, el bot de prueba de VIBE.</p>
            </div>
          </div>
        )}
      </div>

      <style>{`
        @media (max-width: 900px) {
          .messages-grid { grid-template-columns: 1fr !important; }
          .msg-list-pane { display: ${active ? 'none' : 'block'} !important; }
          .msg-thread-pane { display: ${active ? 'flex' : 'none'} !important; min-height: calc(100vh - 130px); }
          .msg-empty-pane { display: none !important; }
          .msg-back { display: inline-grid !important; }
        }
      `}</style>
    </div>
  );
}

