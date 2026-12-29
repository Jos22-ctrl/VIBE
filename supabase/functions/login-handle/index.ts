import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const GENERIC_ERROR = "Usuario/correo o contraseña incorrectos.";
const MAX_FAILS = 10;
const WINDOW_MS = 15 * 60 * 1000;
const BLOCK_MS = 15 * 60 * 1000;

type AttemptRow = {
  kind: string;
  value: string;
  fail_count: number;
  window_started_at: string;
  blocked_until: string | null;
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
  });
}

function normalizeHandle(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const handle = raw.trim().toLowerCase().replace(/^@/, "");
  if (!/^[a-z0-9_]{3,20}$/.test(handle)) return null;
  return handle;
}

function getClientIp(req: Request): string {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) {
    const first = xff.split(",")[0]?.trim();
    if (first) return first.slice(0, 120);
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, 120);
  return "unknown";
}

async function readAttempt(admin: any, kind: "handle" | "ip", value: string): Promise<AttemptRow | null> {
  const { data } = await admin
    .from("login_handle_attempts")
    .select("kind,value,fail_count,window_started_at,blocked_until")
    .eq("kind", kind)
    .eq("value", value)
    .maybeSingle();
  return (data as AttemptRow | null) ?? null;
}

function isBlocked(row: AttemptRow | null, now: Date): boolean {
  if (!row?.blocked_until) return false;
  const until = new Date(row.blocked_until).getTime();
  return Number.isFinite(until) && until > now.getTime();
}

async function clearAttempt(admin: any, kind: "handle" | "ip", value: string): Promise<void> {
  await admin.from("login_handle_attempts").delete().eq("kind", kind).eq("value", value);
}

async function registerFailure(admin: any, kind: "handle" | "ip", value: string, now: Date): Promise<void> {
  const row = await readAttempt(admin, kind, value);
  const nowIso = now.toISOString();

  let failCount = 1;
  let windowStartedAt = nowIso;

  if (row) {
    const windowStart = new Date(row.window_started_at).getTime();
    const inWindow = Number.isFinite(windowStart) && now.getTime() - windowStart <= WINDOW_MS;
    if (inWindow) {
      failCount = (row.fail_count || 0) + 1;
      windowStartedAt = row.window_started_at;
    }
  }

  const blockedUntil = failCount >= MAX_FAILS ? new Date(now.getTime() + BLOCK_MS).toISOString() : null;

  await admin.from("login_handle_attempts").upsert({
    kind,
    value,
    fail_count: failCount,
    window_started_at: windowStartedAt,
    blocked_until: blockedUntil,
    updated_at: nowIso,
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: CORS_HEADERS });
  }
  if (req.method !== "POST") {
    return json({ error: GENERIC_ERROR }, 405);
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !anonKey || !serviceRoleKey) {
      return json({ error: GENERIC_ERROR }, 500);
    }

    let payload: { handle?: unknown; password?: unknown };
    try {
      payload = await req.json();
    } catch {
      return json({ error: GENERIC_ERROR }, 400);
    }

    const handle = normalizeHandle(payload.handle);
    const password = typeof payload.password === "string" ? payload.password : "";
    if (!handle || !password) {
      return json({ error: GENERIC_ERROR }, 400);
    }

    const ip = getClientIp(req);
    const now = new Date();

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const [handleAttempt, ipAttempt] = await Promise.all([
      readAttempt(admin, "handle", handle),
      readAttempt(admin, "ip", ip),
    ]);

    if (isBlocked(handleAttempt, now) || isBlocked(ipAttempt, now)) {
      return json({ error: GENERIC_ERROR }, 429);
    }

    const { data: profile } = await admin
      .from("profiles")
      .select("email")
      .ilike("handle", handle)
      .maybeSingle();

    const email = typeof profile?.email === "string" ? profile.email.trim().toLowerCase() : "";
    if (!email) {
      await Promise.all([
        registerFailure(admin, "handle", handle, now),
        registerFailure(admin, "ip", ip, now),
      ]);
      return json({ error: GENERIC_ERROR }, 401);
    }

    const anon = createClient(supabaseUrl, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await anon.auth.signInWithPassword({ email, password });

    if (error || !data.session?.access_token || !data.session?.refresh_token) {
      await Promise.all([
        registerFailure(admin, "handle", handle, now),
        registerFailure(admin, "ip", ip, now),
      ]);
      return json({ error: GENERIC_ERROR }, 401);
    }

    await Promise.all([
      clearAttempt(admin, "handle", handle),
      clearAttempt(admin, "ip", ip),
    ]);

    return json({
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
    });
  } catch {
    // Never leak internal details, emails, or credentials.
    return json({ error: GENERIC_ERROR }, 500);
  }
});
