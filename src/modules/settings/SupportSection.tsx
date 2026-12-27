import { useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, LifeBuoy, MessageSquarePlus, Send, ShieldCheck } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import {
  SUPPORT_LIMITS,
  createSupportTicket,
  isSupportAdmin,
  listAllSupportTicketsAdmin,
  listMySupportTickets,
  listSupportMessages,
  sendSupportMessage,
  updateSupportTicketStatus,
  type SupportMessage,
  type SupportTicket,
  type SupportTicketStatus,
  type SupportTicketType,
} from "@/services/support";

const SUPPORT_EMAIL = "soporte.vibex21@gmail.com";

function fmtDate(iso?: string) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("es-GT", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}

function statusLabel(s: SupportTicketStatus) {
  if (s === "abierto") return "Abierto";
  if (s === "respondido") return "Respondido";
  return "Cerrado";
}

function typeLabel(t: SupportTicketType) {
  return t === "problema" ? "Problema" : "Recomendación";
}

export function SupportSection() {
  const { user } = useAuth();
  const [admin, setAdmin] = useState(false);
  const [adminView, setAdminView] = useState(false);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [type, setType] = useState<SupportTicketType>("problema");
  const [newMessage, setNewMessage] = useState("");
  const [reply, setReply] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const selected = useMemo(() => tickets.find((t) => t.id === selectedId) || null, [tickets, selectedId]);

  const loadTickets = async (preferId?: string | null) => {
    if (!user) return;
    const list = adminView ? await listAllSupportTicketsAdmin() : await listMySupportTickets(user.id);
    setTickets(list);
    const nextId = preferId && list.some((t) => t.id === preferId) ? preferId : (list[0]?.id ?? null);
    setSelectedId(nextId);
    return nextId;
  };

  const loadMessages = async (ticketId: string | null) => {
    if (!ticketId) { setMessages([]); return; }
    setLoadingMessages(true);
    try {
      const m = await listSupportMessages(ticketId);
      setMessages(m);
    } finally {
      setLoadingMessages(false);
    }
  };

  useEffect(() => {
    let alive = true;
    (async () => {
      if (!user) return;
      setLoading(true);
      setError("");
      try {
        const isAdmin = await isSupportAdmin(user.id);
        if (!alive) return;
        setAdmin(isAdmin);
        setAdminView(isAdmin); // admins land in admin view by default; can switch.
      } catch {
        if (!alive) return;
        setAdmin(false);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [user?.id]);

  useEffect(() => {
    let alive = true;
    (async () => {
      if (!user) return;
      setLoading(true);
      setError("");
      try {
        const nextId = await loadTickets(selectedId);
        if (!alive) return;
        await loadMessages(nextId ?? null);
      } catch (e: any) {
        if (alive) setError(e?.message || "No se pudo cargar soporte.");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, adminView]);

  useEffect(() => { void loadMessages(selectedId); /* eslint-disable-next-line */ }, [selectedId]);
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages.length, selectedId]);

  const onCreate = async () => {
    if (!user) return;
    const content = newMessage.trim();
    if (!content) { setError("Escribe un mensaje."); return; }
    if (content.length > SUPPORT_LIMITS.maxChars) { setError(`Máximo ${SUPPORT_LIMITS.maxChars} caracteres.`); return; }
    setSending(true); setError(""); setOk("");
    try {
      const t = await createSupportTicket({ userId: user.id, type, message: content });
      setNewMessage("");
      setOk("Mensaje enviado. Te responderemos cuando podamos.");
      const nextId = await loadTickets(t.id);
      await loadMessages(nextId ?? t.id);
    } catch (e: any) {
      setError(e?.message || "No se pudo enviar.");
    } finally { setSending(false); }
  };

  const onReply = async () => {
    if (!user || !selected) return;
    const content = reply.trim();
    if (!content) return;
    if (content.length > SUPPORT_LIMITS.maxChars) { setError(`Máximo ${SUPPORT_LIMITS.maxChars} caracteres.`); return; }
    setSending(true); setError(""); setOk("");
    try {
      await sendSupportMessage({ ticketId: selected.id, senderId: user.id, content, asAdmin: admin && adminView, ticketStatus: selected.status });
      setReply("");
      const nextId = await loadTickets(selected.id);
      await loadMessages(nextId ?? selected.id);
    } catch (e: any) {
      setError(e?.message || "No se pudo enviar.");
    } finally { setSending(false); }
  };

  const onChangeStatus = async (status: SupportTicketStatus) => {
    if (!selected || !admin) return;
    setSending(true); setError(""); setOk("");
    try {
      await updateSupportTicketStatus(selected.id, status);
      await loadTickets(selected.id);
      await loadMessages(selected.id);
      setOk("Estado actualizado.");
    } catch (e: any) {
      setError(e?.message || "No se pudo actualizar el estado.");
    } finally { setSending(false); }
  };

  if (!user) return null;

  const openCount = tickets.filter((t) => t.status !== "cerrado" && t.userId === user.id).length;

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div className="vibe-card" style={{ padding: 18 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "flex-start", flexWrap: "wrap" }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
              <LifeBuoy size={18} color="var(--text-muted)" />
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>Soporte y Recomendaciones</h3>
            </div>
            <p style={{ margin: 0, color: "var(--text-muted)", lineHeight: 1.7, fontSize: 14 }}>
              Envíanos un problema o una recomendación. <span style={{ color: "var(--text)" }}>Te responderemos cuando podamos.</span>
            </p>
            <p style={{ margin: "8px 0 0 0", color: "var(--text-muted)", fontSize: 13 }}>
              También puedes escribir a <a href={`mailto:${SUPPORT_EMAIL}`} style={{ color: "var(--text)", textDecoration: "underline" }}>{SUPPORT_EMAIL}</a>
            </p>
          </div>
          {admin && (
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <span style={{ fontSize: 12, color: "var(--text-muted)", display: "inline-flex", alignItems: "center", gap: 6 }}><ShieldCheck size={14} /> Admin</span>
              <button className={adminView ? "vibe-btn vibe-btn-primary" : "vibe-btn vibe-btn-ghost"} style={{ padding: "8px 12px", minHeight: 38 }} onClick={() => setAdminView(true)}>Panel admin</button>
              <button className={!adminView ? "vibe-btn vibe-btn-primary" : "vibe-btn vibe-btn-ghost"} style={{ padding: "8px 12px", minHeight: 38 }} onClick={() => setAdminView(false)}>Mi vista</button>
            </div>
          )}
        </div>
      </div>

      {error && <div style={{ padding: "10px 12px", borderRadius: 10, background: "var(--bg-elev)", border: "1px solid var(--border)", color: "var(--text)", fontSize: 14, display: "flex", gap: 8 }}><AlertCircle size={16} /><span>{error}</span></div>}
      {ok && <div style={{ padding: "10px 12px", borderRadius: 10, background: "var(--bg-elev)", border: "1px solid var(--border)", color: "var(--text)", fontSize: 14 }}>{ok}</div>}

      {!adminView && (
        <div className="vibe-card" style={{ padding: 18 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
            <MessageSquarePlus size={16} color="var(--text-muted)" />
            <div style={{ fontWeight: 700 }}>Nuevo mensaje</div>
          </div>
          <div style={{ display: "grid", gap: 12 }}>
            <div>
              <div style={{ fontSize: 13, color: "var(--text-muted)", marginBottom: 6 }}>Tipo</div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {(["problema", "recomendacion"] as SupportTicketType[]).map((t) => (
                  <button key={t} type="button" onClick={() => setType(t)} className={type === t ? "vibe-btn vibe-btn-primary" : "vibe-btn vibe-btn-ghost"} style={{ padding: "10px 14px", minHeight: 40 }}>
                    {typeLabel(t)}
                  </button>
                ))}
              </div>
            </div>
            <label style={{ display: "block" }}>
              <div style={{ fontSize: 13, color: "var(--text-muted)", marginBottom: 6 }}>Mensaje</div>
              <textarea className="vibe-input" rows={4} value={newMessage} onChange={(e) => setNewMessage(e.target.value)} maxLength={SUPPORT_LIMITS.maxChars} placeholder="Describe tu problema o recomendación..." style={{ resize: "vertical", minHeight: 110 }} />
              <div style={{ marginTop: 6, display: "flex", justifyContent: "space-between", gap: 10, color: "var(--text-faint)", fontSize: 12, flexWrap: "wrap" }}>
                <span>Límites: {SUPPORT_LIMITS.maxChars} caracteres, {SUPPORT_LIMITS.maxMessagesPerDay} mensajes/día, {SUPPORT_LIMITS.maxOpenTicketsPerUser} tickets abiertos.</span>
                <span>{newMessage.length}/{SUPPORT_LIMITS.maxChars}</span>
              </div>
            </label>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
              <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Tickets abiertos: {openCount}/{SUPPORT_LIMITS.maxOpenTicketsPerUser}</div>
              <button className="vibe-btn vibe-btn-primary" onClick={() => void onCreate()} disabled={sending || !newMessage.trim()} style={{ minWidth: 140 }}>
                <Send size={15} /> {sending ? "Enviando..." : "Enviar"}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="vibe-card" style={{ padding: 0, overflow: "hidden" }}>
        <div style={{ display: "grid", gridTemplateColumns: "320px minmax(0,1fr)", minHeight: 420 }} className="support-grid">
          <div style={{ borderRight: "1px solid var(--border)", minWidth: 0 }}>
            <div style={{ padding: "14px 16px", borderBottom: "1px solid var(--border)", fontWeight: 700, fontSize: 14 }}>
              {adminView ? "Todos los tickets" : "Mis tickets"}
            </div>
            <div style={{ maxHeight: 520, overflowY: "auto" }}>
              {loading ? (
                <div style={{ padding: 16, color: "var(--text-muted)", fontSize: 14 }}>Cargando...</div>
              ) : tickets.length === 0 ? (
                <div style={{ padding: 16, color: "var(--text-muted)", fontSize: 14, lineHeight: 1.7 }}>No hay tickets todavía.</div>
              ) : tickets.map((t) => {
                const active = t.id === selectedId;
                return (
                  <button key={t.id} onClick={() => { setSelectedId(t.id); setError(""); setOk(""); }} style={{ width: "100%", textAlign: "left", padding: "12px 14px", border: "none", borderBottom: "1px solid var(--border-soft)", background: active ? "var(--bg-elev-2)" : "transparent", color: "var(--text)", cursor: "pointer" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center" }}>
                      <div style={{ fontSize: 13, fontWeight: 700 }}>{typeLabel(t.type)}</div>
                      <span style={{ fontSize: 11, padding: "3px 8px", borderRadius: 999, border: "1px solid var(--border)", color: "var(--text-muted)", background: "var(--bg-elev)" }}>{statusLabel(t.status)}</span>
                    </div>
                    {adminView && <div style={{ marginTop: 4, fontSize: 12, color: "var(--text-muted)" }}>@{t.userHandle || "usuario"} {t.userName ? `· ${t.userName}` : ""}</div>}
                    <div style={{ marginTop: 6, fontSize: 12, color: "var(--text-faint)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{t.lastMessage || "Sin mensajes"}</div>
                    <div style={{ marginTop: 6, fontSize: 11, color: "var(--text-faint)" }}>{fmtDate(t.updatedAt)}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div style={{ minWidth: 0, display: "flex", flexDirection: "column" }}>
            {!selected ? (
              <div style={{ padding: 20, color: "var(--text-muted)", fontSize: 14 }}>Selecciona un ticket para ver la conversación.</div>
            ) : (
              <>
                <div style={{ padding: "14px 16px", borderBottom: "1px solid var(--border)", display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: 14 }}>{typeLabel(selected.type)} · {statusLabel(selected.status)}</div>
                    <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 4 }}>
                      Creado: {fmtDate(selected.createdAt)}{adminView && selected.userHandle ? ` · @${selected.userHandle}` : ""}
                    </div>
                  </div>
                  {admin && adminView && (
                    <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "var(--text-muted)" }}>
                      Estado
                      <select className="vibe-input" value={selected.status} onChange={(e) => void onChangeStatus(e.target.value as SupportTicketStatus)} disabled={sending} style={{ width: 160, minHeight: 38, padding: "8px 10px" }}>
                        <option value="abierto">Abierto</option>
                        <option value="respondido">Respondido</option>
                        <option value="cerrado">Cerrado</option>
                      </select>
                    </label>
                  )}
                </div>

                <div style={{ flex: 1, minHeight: 260, maxHeight: 420, overflowY: "auto", padding: 16, display: "flex", flexDirection: "column", gap: 10, background: "rgba(255,255,255,0.01)" }}>
                  {loadingMessages ? <div style={{ color: "var(--text-muted)", fontSize: 14 }}>Cargando mensajes...</div> : messages.length === 0 ? <div style={{ color: "var(--text-muted)", fontSize: 14 }}>Sin mensajes.</div> : messages.map((m) => {
                    const mine = m.senderId === user.id;
                    const isAdminMsg = m.senderRole === "admin";
                    return (
                      <div key={m.id} style={{ alignSelf: mine ? "flex-end" : "flex-start", maxWidth: "min(85%, 620px)" }}>
                        <div style={{ fontSize: 11, color: "var(--text-faint)", marginBottom: 4, textAlign: mine ? "right" : "left" }}>
                          {isAdminMsg ? "Soporte VIBE" : (mine ? "Tú" : "Usuario")} · {fmtDate(m.createdAt)}
                        </div>
                        <div style={{ padding: "10px 12px", borderRadius: 14, border: "1px solid var(--border)", background: mine ? "var(--bg-elev-2)" : "var(--bg-elev)", color: "var(--text)", whiteSpace: "pre-wrap", lineHeight: 1.6, fontSize: 14 }}>
                          {m.content}
                        </div>
                      </div>
                    );
                  })}
                  <div ref={bottomRef} />
                </div>

                <div style={{ padding: 14, borderTop: "1px solid var(--border)", display: "grid", gap: 8 }}>
                  {selected.status === "cerrado" && !adminView && <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Este ticket está cerrado. Si necesitas más ayuda, crea un ticket nuevo.</div>}
                  <div style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
                    <textarea
                      className="vibe-input"
                      rows={2}
                      value={reply}
                      onChange={(e) => setReply(e.target.value)}
                      maxLength={SUPPORT_LIMITS.maxChars}
                      placeholder={adminView ? "Responder como soporte..." : "Escribe un mensaje para este ticket..."}
                      style={{ resize: "vertical", minHeight: 72 }}
                      disabled={sending || (!adminView && selected.status === "cerrado")}
                    />
                    <button className="vibe-btn vibe-btn-primary" onClick={() => void onReply()} disabled={sending || !reply.trim() || (!adminView && selected.status === "cerrado")} style={{ minHeight: 44 }}>
                      <Send size={15} />
                    </button>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 10, color: "var(--text-faint)", fontSize: 12 }}>
                    <span>{adminView ? "Responder actualiza el estado a respondido (si no está cerrado)." : "Te responderemos cuando podamos."}</span>
                    <span>{reply.length}/{SUPPORT_LIMITS.maxChars}</span>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      <style>{`@media (max-width: 900px){ .support-grid{ grid-template-columns: 1fr !important; } .support-grid > div:first-child{ border-right:none !important; border-bottom:1px solid var(--border); } }`}</style>
    </div>
  );
}

