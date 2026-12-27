import { hasSupabase, requireSupabase } from "@/lib/supabase";

export type SupportTicketType = "problema" | "recomendacion";
export type SupportTicketStatus = "abierto" | "respondido" | "cerrado";
export type SupportSenderRole = "user" | "admin";

export type SupportTicket = {
  id: string;
  userId: string;
  type: SupportTicketType;
  status: SupportTicketStatus;
  createdAt: string;
  updatedAt: string;
  lastMessageAt: string;
  userHandle?: string;
  userName?: string;
  messageCount?: number;
  lastMessage?: string | null;
};

export type SupportMessage = {
  id: string;
  ticketId: string;
  senderId: string;
  senderRole: SupportSenderRole;
  content: string;
  createdAt: string;
};

export const SUPPORT_LIMITS = {
  maxChars: 1000,
  maxMessagesPerTicket: 30,
  maxOpenTicketsPerUser: 10,
  maxMessagesPerDay: 20,
} as const;

function mapTicket(r: any): SupportTicket {
  return {
    id: r.id,
    userId: r.user_id ?? r.userId,
    type: r.type,
    status: r.status,
    createdAt: r.created_at ?? r.createdAt,
    updatedAt: r.updated_at ?? r.updatedAt,
    lastMessageAt: r.last_message_at ?? r.lastMessageAt ?? r.updated_at ?? r.createdAt,
    userHandle: r.user_handle ?? r.userHandle ?? undefined,
    userName: r.user_name ?? r.userName ?? undefined,
    messageCount: r.message_count ?? r.messageCount ?? undefined,
    lastMessage: r.last_message ?? r.lastMessage ?? undefined,
  };
}

function mapMessage(r: any): SupportMessage {
  return {
    id: r.id,
    ticketId: r.ticket_id ?? r.ticketId,
    senderId: r.sender_id ?? r.senderId,
    senderRole: r.sender_role ?? r.senderRole,
    content: r.content ?? "",
    createdAt: r.created_at ?? r.createdAt,
  };
}

function cleanContent(v: string) {
  return v.trim();
}

function friendlySupportError(err: any): Error {
  const raw = String(err?.message || err || "");
  const m = raw.toLowerCase();
  if (m.includes("support_ticket_limit_open")) return new Error("Tienes demasiados tickets abiertos (máximo 10). Cierra uno para crear otro.");
  if (m.includes("support_ticket_message_limit")) return new Error("Este ticket llegó al límite de 30 mensajes.");
  if (m.includes("support_daily_message_limit")) return new Error("Llegaste al límite diario de 20 mensajes de soporte.");
  if (m.includes("support_message_invalid_length")) return new Error("El mensaje debe tener entre 1 y 1000 caracteres.");
  if (m.includes("support_ticket_closed")) return new Error("Este ticket está cerrado.");
  if (m.includes("row-level security") || m.includes("permission denied") || m.includes("not allowed")) return new Error("No tienes permisos para esta acción.");
  return err instanceof Error ? err : new Error(raw || "Ocurrió un error de soporte.");
}

export async function isSupportAdmin(userId?: string): Promise<boolean> {
  if (!userId) return false;
  if (!hasSupabase()) return false;
  const sb = requireSupabase();
  const { data, error } = await sb.from("support_admins").select("user_id").eq("user_id", userId).maybeSingle();
  if (error) {
    // If table missing/not migrated yet, treat as non-admin.
    console.warn("[VIBE] support admin check error", error.message);
    return false;
  }
  return !!data;
}

export async function listMySupportTickets(userId: string): Promise<SupportTicket[]> {
  if (!hasSupabase()) return [];
  const sb = requireSupabase();
  const { data, error } = await sb
    .from("support_tickets")
    .select("id,user_id,type,status,created_at,updated_at,last_message_at")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false });
  if (error) throw friendlySupportError(error);
  return (data || []).map(mapTicket);
}

export async function listAllSupportTicketsAdmin(): Promise<SupportTicket[]> {
  if (!hasSupabase()) return [];
  const sb = requireSupabase();
  // Prefer view (includes user handle/name/count), fallback to base table.
  const view = await sb
    .from("support_tickets_admin_view")
    .select("id,user_id,user_handle,user_name,type,status,created_at,updated_at,last_message_at,message_count,last_message")
    .order("updated_at", { ascending: false });
  if (!view.error) return (view.data || []).map(mapTicket);

  const { data, error } = await sb
    .from("support_tickets")
    .select("id,user_id,type,status,created_at,updated_at,last_message_at")
    .order("updated_at", { ascending: false });
  if (error) throw friendlySupportError(error);
  return (data || []).map(mapTicket);
}

export async function listSupportMessages(ticketId: string): Promise<SupportMessage[]> {
  if (!hasSupabase()) return [];
  const sb = requireSupabase();
  const { data, error } = await sb
    .from("support_messages")
    .select("id,ticket_id,sender_id,sender_role,content,created_at")
    .eq("ticket_id", ticketId)
    .order("created_at", { ascending: true });
  if (error) throw friendlySupportError(error);
  return (data || []).map(mapMessage);
}

export async function createSupportTicket(args: { userId: string; type: SupportTicketType; message: string }): Promise<SupportTicket> {
  if (!hasSupabase()) throw new Error("Supabase no está configurado.");
  const sb = requireSupabase();
  const content = cleanContent(args.message);
  if (!content) throw new Error("Escribe un mensaje.");
  if (content.length > SUPPORT_LIMITS.maxChars) throw new Error(`El mensaje no puede superar ${SUPPORT_LIMITS.maxChars} caracteres.`);

  // Client-side spam guard (DB enforces real limit too).
  const { count: openCount, error: countErr } = await sb
    .from("support_tickets")
    .select("id", { count: "exact", head: true })
    .eq("user_id", args.userId)
    .in("status", ["abierto", "respondido"]);
  if (!countErr && (openCount || 0) >= SUPPORT_LIMITS.maxOpenTicketsPerUser) {
    throw new Error("Tienes demasiados tickets abiertos (máximo 10). Cierra uno para crear otro.");
  }

  const { data: ticket, error: tErr } = await sb
    .from("support_tickets")
    .insert({ user_id: args.userId, type: args.type, status: "abierto" })
    .select("id,user_id,type,status,created_at,updated_at,last_message_at")
    .single();
  if (tErr) throw friendlySupportError(tErr);

  const { error: mErr } = await sb.from("support_messages").insert({
    ticket_id: ticket.id,
    sender_id: args.userId,
    sender_role: "user",
    content,
  });
  if (mErr) {
    // Best effort cleanup so a failed first message doesn't leave an empty ticket.
    await sb.from("support_tickets").delete().eq("id", ticket.id).eq("user_id", args.userId);
    throw friendlySupportError(mErr);
  }

  return mapTicket(ticket);
}

export async function sendSupportMessage(args: { ticketId: string; senderId: string; content: string; asAdmin: boolean; ticketStatus?: SupportTicketStatus }): Promise<SupportMessage> {
  if (!hasSupabase()) throw new Error("Supabase no está configurado.");
  const sb = requireSupabase();
  const content = cleanContent(args.content);
  if (!content) throw new Error("Escribe un mensaje.");
  if (content.length > SUPPORT_LIMITS.maxChars) throw new Error(`El mensaje no puede superar ${SUPPORT_LIMITS.maxChars} caracteres.`);
  if (!args.asAdmin && args.ticketStatus === "cerrado") throw new Error("Este ticket está cerrado.");

  // Client-side daily limit guard (DB enforces real limit too).
  const dayStart = new Date();
  dayStart.setHours(0, 0, 0, 0);
  const { count: dailyCount } = await sb
    .from("support_messages")
    .select("id", { count: "exact", head: true })
    .eq("sender_id", args.senderId)
    .gte("created_at", dayStart.toISOString());
  if ((dailyCount || 0) >= SUPPORT_LIMITS.maxMessagesPerDay) {
    throw new Error("Llegaste al límite diario de 20 mensajes de soporte.");
  }

  const { count: msgCount } = await sb
    .from("support_messages")
    .select("id", { count: "exact", head: true })
    .eq("ticket_id", args.ticketId);
  if ((msgCount || 0) >= SUPPORT_LIMITS.maxMessagesPerTicket) {
    throw new Error("Este ticket llegó al límite de 30 mensajes.");
  }

  const { data, error } = await sb
    .from("support_messages")
    .insert({
      ticket_id: args.ticketId,
      sender_id: args.senderId,
      sender_role: args.asAdmin ? "admin" : "user",
      content,
    })
    .select("id,ticket_id,sender_id,sender_role,content,created_at")
    .single();
  if (error) throw friendlySupportError(error);
  return mapMessage(data);
}

export async function updateSupportTicketStatus(ticketId: string, status: SupportTicketStatus): Promise<void> {
  if (!hasSupabase()) throw new Error("Supabase no está configurado.");
  const sb = requireSupabase();
  const { error } = await sb.from("support_tickets").update({ status }).eq("id", ticketId);
  if (error) throw friendlySupportError(error);
}
