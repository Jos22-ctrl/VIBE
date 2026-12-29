-- VIBE fixes 2 (security/db hardening)
-- Run AFTER: schema.sql, phase1_additions.sql, security_fixes.sql,
-- support_tickets.sql, login_support.sql, settings_safety.sql
-- Idempotent: safe to re-run.

begin;

-- ---------------------------------------------------------------------------
-- 1) Posts visibility: explicit author-or-can_view_post rule
-- ---------------------------------------------------------------------------
drop policy if exists "posts are viewable by everyone" on public.posts;
create policy "posts are viewable by everyone"
on public.posts for select
using (author_id = auth.uid() or public.can_view_post(id));

-- ---------------------------------------------------------------------------
-- 2) Disable handle->email login lookup (replaced by Edge Function login-handle)
-- ---------------------------------------------------------------------------
revoke execute on function public.get_login_email_by_handle(text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3) Follows: no direct client updates (approvals go through RPC only)
-- ---------------------------------------------------------------------------
drop policy if exists "follows update owner" on public.follows;
revoke update on public.follows from anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4) Sensitive-post enforcement on any insert/update (not only content changes)
-- ---------------------------------------------------------------------------
drop trigger if exists trg_enforce_sensitive_post on public.posts;
create trigger trg_enforce_sensitive_post
before insert or update on public.posts
for each row execute procedure public.enforce_sensitive_post();

-- ---------------------------------------------------------------------------
-- 5) Storage bucket limits (10 MB, image/video types used by VIBE)
-- ---------------------------------------------------------------------------
update storage.buckets
set
  file_size_limit = 10485760,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/webm']
where id = 'vibe-media';

-- ---------------------------------------------------------------------------
-- 6) Rate-limit store for login-handle Edge Function (service role only)
-- ---------------------------------------------------------------------------
create table if not exists public.login_handle_attempts (
  kind text not null check (kind in ('handle', 'ip')),
  value text not null,
  fail_count integer not null default 0,
  window_started_at timestamptz not null default now(),
  blocked_until timestamptz,
  updated_at timestamptz not null default now(),
  primary key (kind, value)
);

alter table public.login_handle_attempts enable row level security;

revoke all on table public.login_handle_attempts from anon, authenticated;
grant select, insert, update, delete on table public.login_handle_attempts to service_role;

commit;
