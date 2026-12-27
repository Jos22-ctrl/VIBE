import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, BadgeCheck, Bot, Image as ImageIcon, Info, Search, Send, X, AlertCircle, MessageSquarePlus } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { emitRefresh, useRefresh } from '@/hooks/useAppData';
import { getConversationMessages, getOtherParticipant, listConversations, markConversationRead, sendMessage, getOrCreateConversation, subscribeToConversationMessages } from '@/services/messaging';
import { searchUsers } from '@/services/users';
import { formatTime, timeAgo } from '@/lib/utils';
import type { Conversation, Message, User } from '@/types';

type ConvRow = { conv: Conversation; other: User | null; last: Message | null; unread: number };

export default function MessagesPage() {
  const { user } = useAuth();
  const refreshTick = useRefresh();
  const { conversationId } = useParams();
  const navigate = useNavigate();
  const [rows, setRows] = useState<ConvRow[]>([]);
  const [active, setActive] = useState<Conversation | null>(null);
  const [other, setOther] = useState<User | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [query, setQuery] = useState('');
  const [text, setText] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [newOpen, setNewOpen] = useState(false);
  const [peopleQuery, setPeopleQuery] = useState('');
  const [people, setPeople] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const loadConversations = async () => {
    if (!user) return;
    const convs = await listConversations(user.id);
    const enriched: ConvRow[] = [];
    for (const c of convs) {
      const [o, msgs] = await Promise.all([getOtherParticipant(c, user.id), getConversationMessages(c.id)]);
      const last = msgs[msgs.length - 1] || null;
      const unread = msgs.filter((m) => m.senderId !== user.id && !m.readBy.includes(user.id)).length;
      enriched.push({ conv: c, other: o, last, unread });
    }
    setRows(enriched);
  };

  const loadActive = async () => {
    if (!user || !conversationId) { setActive(null); setOther(null); setMessages([]); return; }
    const convs = await listConversations(user.id);
    const conv = convs.find((c) => c.id === conversationId) || null;
    setActive(conv);
    if (conv) {
      const [o, msgs] = await Promise.all([getOtherParticipant(conv, user.id), getConversationMessages(conv.id)]);
      setOther(o); setMessages(msgs);
      await markConversationRead(conv.id, user.id);
    } else {
      setOther(null); setMessages([]);
    }
  };

  useEffect(() => { let alive = true; (async () => { setLoading(true); setError(''); try { await loadConversations(); await loadActive(); } catch(e:any){ if(alive) setError(e?.message||'No se pudieron cargar mensajes.'); } finally { if(alive) setLoading(false);} })(); return ()=>{alive=false;}; }, [user?.id, conversationId, refreshTick]);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages.length]);
  useEffect(() => { if (!conversationId) return; const unsub = subscribeToConversationMessages(conversationId, () => { void loadActive(); void loadConversations(); }); return unsub; }, [conversationId, user?.id]);

  useEffect(() => { let alive = true; (async () => { if (!newOpen) return; try { const r = peopleQuery.trim() ? await searchUsers(peopleQuery.trim()) : []; if (alive) setPeople(r.filter((u)=>u.id!==user?.id)); } catch { if (alive) setPeople([]);} })(); return ()=>{alive=false;}; }, [peopleQuery, newOpen, user?.id]);

  if (!user) return null;
  const filteredRows = rows.filter((r) => { const q = query.toLowerCase().trim(); if (!q) return true; return !!r.other && (r.other.name.toLowerCase().includes(q) || r.other.handle.toLowerCase().includes(q)); });

  const openConversationWith = async (otherId: string) => {
    try { const conv = await getOrCreateConversation(user.id, otherId); setNewOpen(false); setPeopleQuery(''); emitRefresh(); navigate(`/messages/${conv.id}`); } catch(e:any){ setError(e?.message||'No se pudo abrir conversación.'); }
  };

  const onPickImage = (file: File | null) => {
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) { setError('Imagen demasiado grande (máx 8MB).'); return; }
    setImageFile(file); setImagePreview(URL.createObjectURL(file));
  };

  const onSend = async () => {
    if (!active || (!text.trim() && !imageFile)) return;
    setSending(true); setError('');
    try {
      await sendMessage(active.id, user.id, text, imageFile);
      setText(''); setImageFile(null); setImagePreview(null);
      await loadActive(); await loadConversations(); emitRefresh();
    } catch (e:any) { setError(e?.message || 'No se pudo enviar el mensaje.'); }
    finally { setSending(false); }
  };

  return (
    <div style={{ height: '100dvh', display: 'flex', flexDirection: 'column', background: 'var(--bg)' }}>
      <header style={{ padding: 'calc(14px + env(safe-area-inset-top, 0px)) 20px 14px 20px', borderBottom: '1px solid var(--border-soft)', background: 'var(--overlay)', backdropFilter: 'blur(14px)', WebkitBackdropFilter: 'blur(14px)', position: 'sticky', top: 0, zIndex: 10 }}>
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', gap:12 }}>
          <div>
            <h1 className="page-title" style={{ margin: 0, fontSize: 22 }}>Mensajes</h1>
            <p style={{ margin:'4px 0 0 0', color:'var(--text-muted)', fontSize:13 }}>Conversaciones privadas</p>
          </div>
          <button className="vibe-btn vibe-btn-primary" style={{ padding: '10px 14px' }} onClick={() => setNewOpen((v)=>!v)}><MessageSquarePlus size={16}/> Nuevo</button>
        </div>
      </header>

      {error && <div style={{ padding: '10px 20px', color: 'var(--text-muted)', display:'flex', gap:8, borderBottom:'1px solid var(--border-soft)' }}><AlertCircle size={16}/><span>{error}</span></div>}
      <div className={`messages-grid ${active ? '' : 'no-active'}`} style={{ display: 'grid', gridTemplateColumns: active ? '340px minmax(0,1fr)' : '1fr', minHeight: 0, flex: 1 }}>
        <div className={active ? 'msg-list-pane' : ''} style={{ borderRight: active ? '1px solid var(--border-soft)' : 'none', minHeight: 0, overflowY: 'auto', display: 'block', background: 'var(--bg)' }}>
          <div style={{ padding: 14, borderBottom:'1px solid var(--border-soft)' }}>
            <div style={{ position: 'relative' }}>
              <Search size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-faint)' }} />
              <input className="vibe-input vibe-input-icon" placeholder="Buscar conversaciones" value={query} onChange={(e) => setQuery(e.target.value)} style={{ padding: '10px 12px 10px 38px', background:'var(--bg-elev)' }} />
            </div>
          </div>

          {newOpen && (
            <div style={{ margin: 14, padding: 14, border: '1px solid var(--border)', borderRadius: 16, background: 'var(--bg-elev)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}><div style={{ fontWeight: 700 }}>Nuevo mensaje</div><button onClick={() => setNewOpen(false)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', minWidth:44, minHeight:44 }}><X size={16} /></button></div>
              <input className="vibe-input" placeholder="Buscar persona por usuario o nombre..." value={peopleQuery} onChange={(e) => setPeopleQuery(e.target.value)} style={{ marginBottom: 10 }} />
              <div style={{ maxHeight: 220, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 4 }}>
                {people.length === 0 ? <div style={{ color:'var(--text-muted)', fontSize:13, padding:'8px 4px' }}>Escribe para buscar usuarios.</div> : people.map((p) => (
                  <button key={p.id} onClick={() => void openConversationWith(p.id)} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 8px', background: 'transparent', border: 'none', borderRadius: 10, cursor: 'pointer', textAlign: 'left', color: 'var(--text)', minHeight:44 }}>
                    <img src={p.avatar} alt={p.name} style={{ width: 36, height: 36, borderRadius: 12, objectFit: 'cover' }} />
                    <div style={{ minWidth: 0 }}><div style={{ fontSize: 14, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6 }}>{p.name}{p.kind === 'bot' && <span style={{ fontSize: 10, color: 'var(--text)', background: 'var(--bg-elev-2)', padding: '2px 6px', borderRadius: 999, border:'1px solid var(--border)' }}>Bot</span>}</div><div style={{ fontSize: 13, color: 'var(--text-muted)' }}>@{p.handle}</div></div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {loading ? <div style={{ padding: 16, display:'grid', gap:10 }}>{[1,2,3,4].map(i=><div key={i} className="skeleton" style={{height:72, borderRadius:14}}/>)}</div> : filteredRows.length === 0 ? (
            <div style={{ padding: 28, color: 'var(--text-muted)', textAlign: 'center', lineHeight: 1.7 }}>
              <div style={{ width:52, height:52, borderRadius:16, border:'1px solid var(--border)', background:'var(--bg-elev)', display:'grid', placeItems:'center', margin:'0 auto 12px auto' }}><MessageSquarePlus size={20}/></div>
              <div style={{ color:'var(--text)', fontWeight:700, marginBottom:6 }}>No hay conversaciones</div>
              Usa “Nuevo” para buscar un usuario y empezar un chat.
            </div>
          ) : filteredRows.map((row) => {
            const { conv: c, other: o, last, unread } = row; if (!o) return null; const isActive = c.id === active?.id;
            return (
              <button key={c.id} onClick={() => navigate(`/messages/${c.id}`)} style={{ width: '100%', padding: '12px 14px', display: 'flex', gap: 12, alignItems: 'center', background: isActive ? 'var(--bg-elev)' : 'transparent', border: 'none', borderBottom: '1px solid var(--border-soft)', cursor: 'pointer', textAlign: 'left', minHeight:76 }}>
                <div style={{ position:'relative', flexShrink:0 }}>
                  <img src={o.avatar} alt={o.name} style={{ width: 48, height: 48, borderRadius: 16, objectFit: 'cover', background: '#2a2a2a' }} />
                  {unread > 0 && <span style={{ position:'absolute', right:-2, top:-2, minWidth:18, height:18, padding:'0 4px', borderRadius:999, background:'var(--text)', color:'var(--bg)', fontSize:10, fontWeight:700, display:'grid', placeItems:'center', border:'2px solid var(--bg)' }}>{unread > 9 ? '9+' : unread}</span>}
                </div>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'baseline' }}><div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}><span style={{ fontWeight: 700, fontSize: 14, color: 'var(--text)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{o.name}</span>{o.kind === 'bot' && <Bot size={13} color="var(--text-muted)" />}</div><span style={{ fontSize: 12, color: 'var(--text-faint)', flexShrink: 0 }}>{last ? timeAgo(last.createdAt) : ''}</span></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, marginTop: 4 }}><span style={{ fontSize: 13, color: unread ? 'var(--text)' : 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', fontWeight: unread ? 600 : 400 }}>{last ? `${last.senderId === user.id ? 'Tú: ' : ''}${last.content}` : 'Sin mensajes'}</span></div>
                </div>
              </button>
            );
          })}
        </div>

        {active ? (
          <div className="msg-thread-pane" style={{ minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column', background: 'linear-gradient(180deg, var(--bg) 0%, #0d0d0d 100%)' }}>
            <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border-soft)', display: 'flex', alignItems: 'center', gap: 12, background: 'var(--overlay)', backdropFilter:'blur(10px)' }}>
              <button className="msg-back" onClick={() => navigate('/messages')} style={{ display: 'none', background: 'none', border: 'none', color: 'var(--text)', cursor: 'pointer', padding: 4, minWidth:44, minHeight:44 }}><ArrowLeft size={20} /></button>
              {other && (<>
                <Link to={`/profile/${other.handle}`}><img src={other.avatar} alt={other.name} style={{ width: 42, height: 42, borderRadius: 14, objectFit: 'cover' }} /></Link>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Link to={`/profile/${other.handle}`} style={{ fontWeight: 700, color:'var(--text)' }}>{other.name}</Link>{other.verified && <BadgeCheck size={16} color="var(--text-muted)" />}{other.kind === 'bot' && <span style={{ fontSize: 11, color: 'var(--text)', background: 'var(--bg-elev-2)', padding: '2px 8px', borderRadius: 999, border: '1px solid var(--border)' }}>{other.botBadge || 'Bot'}</span>}</div>
                  <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>{other.kind === 'bot' ? 'Cuenta automatizada · respuestas de prueba' : `@${other.handle}`}</div>
                </div>
                {other.kind === 'bot' && <div title="Sydia es un bot de prueba" style={{ color: 'var(--text-faint)' }}><Info size={18} /></div>}
              </>)}
            </div>

            <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '18px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
              {other?.kind === 'bot' && <div style={{ alignSelf: 'center', maxWidth: 440, textAlign: 'center', padding: '10px 14px', background: 'var(--bg-elev)', border: '1px solid var(--border)', borderRadius: 14, color: 'var(--text-muted)', fontSize: 13, lineHeight: 1.6, marginBottom: 6 }}>Conversación con una cuenta automatizada de prueba. Sydia no es una persona real.</div>}
              {messages.length === 0 && <div style={{ margin:'auto', textAlign:'center', color:'var(--text-muted)', padding:20 }}><div style={{ color:'var(--text)', fontWeight:700, marginBottom:6 }}>Empieza la conversación</div><div style={{ fontSize:14 }}>Envía un mensaje para saludar.</div></div>}
              {messages.map((m) => {
                const mine = m.senderId === user.id;
                return (
                  <div key={m.id} style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: 'min(78%, 560px)' }}>
                    {m.imageUrl && <img src={m.imageUrl} alt="Imagen enviada" style={{ width: '100%', borderRadius: 18, border: '1px solid var(--border)', marginBottom: m.content && m.content !== 'Imagen' ? 6 : 0, display: 'block' }} />}
                    {(!m.imageUrl || (m.content && m.content !== 'Imagen')) && <div style={{ padding: '12px 14px', borderRadius: mine ? '18px 18px 6px 18px' : '18px 18px 18px 6px', background: mine ? '#F2F2F2' : 'var(--bg-elev)', color: mine ? '#0A0A0A' : 'var(--text)', border: mine ? '1px solid #E5E5E5' : '1px solid var(--border)', lineHeight: 1.55, fontSize: 14, whiteSpace: 'pre-wrap', wordBreak: 'break-word', boxShadow: mine ? 'none' : '0 1px 0 rgba(255,255,255,0.02)' }}>{m.content}</div>}
                    <div style={{ fontSize: 11, color: 'var(--text-faint)', marginTop: 4, textAlign: mine ? 'right' : 'left', padding: '0 4px' }}>{formatTime(m.createdAt)} {mine && (m.readBy.some((id) => id !== user.id) ? '· Leído' : '· Enviado')}</div>
                  </div>
                );
              })}
              <div ref={bottomRef} />
            </div>

            <div style={{ padding: '12px 16px calc(12px + env(safe-area-inset-bottom, 0px))', borderTop: '1px solid var(--border-soft)', background: 'var(--overlay)', backdropFilter:'blur(10px)' }}>
              {imagePreview && <div style={{ marginBottom: 10, position: 'relative', width: 'fit-content' }}><img src={imagePreview} alt="Vista previa" style={{ width: 120, height: 90, objectFit: 'cover', borderRadius: 12, border: '1px solid var(--border)' }} /><button onClick={() => { setImageFile(null); setImagePreview(null); }} style={{ position: 'absolute', top: -6, right: -6, width: 28, height: 28, borderRadius: 999, background: '#222', color: 'white', border: '1px solid var(--border)', cursor: 'pointer', display: 'grid', placeItems: 'center' }}><X size={12} /></button></div>}
              <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end' }}>
                <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => onPickImage(e.target.files?.[0] || null)} />
                <button onClick={() => fileRef.current?.click()} style={{ background: 'var(--bg-elev)', border: '1px solid var(--border)', color: 'var(--text-muted)', width: 44, height: 44, borderRadius: 12, cursor: 'pointer', display: 'grid', placeItems: 'center', flexShrink: 0 }}><ImageIcon size={18} /></button>
                <textarea className="vibe-input" rows={1} placeholder="Escribe un mensaje..." value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void onSend(); } }} style={{ resize: 'none', minHeight: 44, maxHeight: 140, background:'var(--bg-elev)' }} />
                <button className="vibe-btn vibe-btn-primary" onClick={() => void onSend()} disabled={sending || (!text.trim() && !imageFile)} style={{ minWidth: 44, minHeight: 44, padding: '10px 14px' }}><Send size={16} /></button>
              </div>
            </div>
          </div>
        ) : (
          <div className="msg-thread-pane" style={{ display: 'grid', placeItems: 'center', color: 'var(--text-muted)', padding: 24 }}><div style={{ textAlign: 'center', maxWidth: 360 }}><div style={{ width:64, height:64, borderRadius:20, border:'1px solid var(--border)', background:'var(--bg-elev)', display:'grid', placeItems:'center', margin:'0 auto 14px auto' }}><MessageSquarePlus size={24}/></div><h3 style={{ color: 'var(--text)', margin: 0 }}>Tus mensajes</h3><p style={{ lineHeight:1.7 }}>Elige una conversación o crea una nueva para empezar.</p></div></div>
        )}
      </div>
      <style>{`
        @media (max-width: 860px) {
          .messages-grid { grid-template-columns: 1fr !important; }
          .messages-grid .msg-list-pane { display: ${active ? 'none' : 'block'} !important; border-right: none !important; }
          .messages-grid .msg-thread-pane { display: ${active ? 'flex' : 'none'} !important; }
          .msg-back { display: grid !important; place-items:center; }
        }
      `}</style>
    </div>
  );
}
