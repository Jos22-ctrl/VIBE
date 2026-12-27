-- VIBE Support / Recommendations (tickets + chat messages)
-- Run after supabase/schema.sql and supabase/security_fixes.sql (and after phase1_additions.sql if used).
-- Idempotent: safe to re-run.

begin;

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Admin designation (managed outside client; no client write policies)
-- ---------------------------------------------------------------------------
create table if not exists public.support_admins (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.support_admins enable row level security;

drop policy if exists "support_admins_select_own" on public.support_admins;
create policy "support_admins_select_own"
on public.support_admins for select
using (auth.uid() = user_id);

revoke all on table public.support_admins from anon, authenticated;
grant select on table public.support_admins to authenticated;

create or replace function public.is_support_admin(uid uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.support_admins sa where sa.user_id = uid);
$$;

revoke all on function public.is_support_admin(uuid) from public;
grant execute on function public.is_support_admin(uid uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Tickets
-- ---------------------------------------------------------------------------
create table if not exists public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null check (type in ('problema', 'recomendacion')),
  status text not null default 'abierto' check (status in ('abierto', 'respondido', 'cerrado')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_message_at timestamptz not null default now()
);

create index if not exists support_tickets_user_id_idx on public.support_tickets(user_id, created_at desc);
create index if not exists support_tickets_status_idx on public.support_tickets(status, updated_at desc);

alter table public.support_tickets enable row level security;

-- ---------------------------------------------------------------------------
-- Messages
-- ---------------------------------------------------------------------------
create table if not exists public.support_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.support_tickets(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  sender_role text not null check (sender_role in ('user', 'admin')),
  content text not null,
  created_at timestamptz not null default now(),
  constraint support_messages_content_len check (char_length(btrim(content)) >= 1 and char_length(content) <= 1000)
);

create index if not exists support_messages_ticket_id_idx on public.support_messages(ticket_id, created_at asc);
create index if not exists support_messages_sender_created_idx on public.support_messages(sender_id, created_at desc);

alter table public.support_messages enable row level security;

-- ---------------------------------------------------------------------------
-- Validation / spam-limit triggers
-- ---------------------------------------------------------------------------
create or replace function public.support_tickets_before_write()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  open_count integer;
begin
  if tg_op = 'INSERT' then
    if new.user_id is distinct from auth.uid() then
      raise exception 'support_ticket_invalid_user';
    end if;
    if new.status <> 'abierto' then
      raise exception 'support_ticket_invalid_status';
    end if;

    select count(*) into open_count
    from public.support_tickets t
    where t.user_id = new.user_id and t.status in ('abierto', 'respondido');

    if open_count >= 10 then
      raise exception 'support_ticket_limit_open';
    end if;

    new.created_at := now();
    new.updated_at := now();
    new.last_message_at := now();
    return new;
  end if;

  if tg_op = 'UPDATE' then
    -- Only admins may update tickets (status/updated_at). Users cannot mutate tickets.
    if not public.is_support_admin(auth.uid()) then
      raise exception 'support_ticket_update_not_allowed';
    end if;
    if new.id <> old.id or new.user_id <> old.user_id or new.type <> old.type or new.created_at <> old.created_at then
      raise exception 'support_ticket_immutable_field';
    end if;
    if new.status not in ('abierto', 'respondido', 'cerrado') then
      raise exception 'support_ticket_invalid_status';
    end if;
    new.updated_at := now();
    return new;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_support_tickets_before_write on public.support_tickets;
create trigger trg_support_tickets_before_write
before insert or update on public.support_tickets
for each row execute procedure public.support_tickets_before_write();

create or replace function public.support_messages_before_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  t record;
  msg_count integer;
  daily_count integer;
  is_admin boolean;
begin
  select id, user_id, status into t
  from public.support_tickets
  where id = new.ticket_id
  for update;

  if not found then
    raise exception 'support_ticket_not_found';
  end if;

  is_admin := public.is_support_admin(auth.uid());

  if new.sender_id is distinct from auth.uid() then
    raise exception 'support_message_invalid_sender';
  end if;

  if is_admin then
    new.sender_role := 'admin';
  else
    if t.user_id <> auth.uid() then
      raise exception 'support_message_not_allowed';
    end if;
    new.sender_role := 'user';
  end if;

  if char_length(btrim(new.content)) < 1 or char_length(new.content) > 1000 then
    raise exception 'support_message_invalid_length';
  end if;

  if t.status = 'cerrado' and not is_admin then
    raise exception 'support_ticket_closed';
  end if;

  select count(*) into msg_count
  from public.support_messages m
  where m.ticket_id = new.ticket_id;
  if msg_count >= 30 then
    raise exception 'support_ticket_message_limit';
  end if;

  select count(*) into daily_count
  from public.support_messages m
  where m.sender_id = auth.uid()
    and m.created_at >= date_trunc('day', now());
  if daily_count >= 20 then
    raise exception 'support_daily_message_limit';
  end if;

  new.created_at := now();
  return new;
end;
$$;

drop trigger if exists trg_support_messages_before_insert on public.support_messages;
create trigger trg_support_messages_before_insert
before insert on public.support_messages
for each row execute procedure public.support_messages_before_insert();

create or replace function public.support_messages_after_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.support_tickets
  set
    updated_at = now(),
    last_message_at = new.created_at,
    status = case
      when public.is_support_admin(new.sender_id) and status <> 'cerrado' then 'respondido'
      when not public.is_support_admin(new.sender_id) and status = 'respondido' then 'abierto'
      else status
    end
  where id = new.ticket_id;
  return new;
end;
$$;

drop trigger if exists trg_support_messages_after_insert on public.support_messages;
create trigger trg_support_messages_after_insert
after insert on public.support_messages
for each row execute procedure public.support_messages_after_insert();

-- ---------------------------------------------------------------------------
-- RLS policies
-- ---------------------------------------------------------------------------
drop policy if exists "support_tickets_select_own_or_admin" on public.support_tickets;
drop policy if exists "support_tickets_insert_own" on public.support_tickets;
drop policy if exists "support_tickets_update_admin" on public.support_tickets;
drop policy if exists "support_tickets_delete_none" on public.support_tickets;

create policy "support_tickets_select_own_or_admin"
on public.support_tickets for select
using (auth.uid() = user_id or public.is_support_admin(auth.uid()));

create policy "support_tickets_insert_own"
on public.support_tickets for insert
with check (auth.uid() = user_id);

create policy "support_tickets_update_admin"
on public.support_tickets for update
using (public.is_support_admin(auth.uid()))
with check (public.is_support_admin(auth.uid()));

drop policy if exists "support_messages_select_own_or_admin" on public.support_messages;
drop policy if exists "support_messages_insert_own_or_admin" on public.support_messages;
drop policy if exists "support_messages_update_none" on public.support_messages;
drop policy if exists "support_messages_delete_none" on public.support_messages;

create policy "support_messages_select_own_or_admin"
on public.support_messages for select
using (
  public.is_support_admin(auth.uid())
  or exists (
    select 1 from public.support_tickets t
    where t.id = ticket_id and t.user_id = auth.uid()
  )
);

create policy "support_messages_insert_own_or_admin"
on public.support_messages for insert
with check (
  sender_id = auth.uid()
  and (
    public.is_support_admin(auth.uid())
    or exists (
      select 1 from public.support_tickets t
      where t.id = ticket_id and t.user_id = auth.uid()
    )
  )
);

-- ---------------------------------------------------------------------------
-- Grants (RLS enforces row access)
-- ---------------------------------------------------------------------------
revoke all on table public.support_tickets from anon, authenticated;
revoke all on table public.support_messages from anon, authenticated;
grant select, insert, update on table public.support_tickets to authenticated;
grant select, insert on table public.support_messages to authenticated;

-- ---------------------------------------------------------------------------
-- Admin view (tickets + status + user identity + message count)
-- Uses security_invoker so underlying RLS applies (admins only see all rows).
-- ---------------------------------------------------------------------------
create or replace view public.support_tickets_admin_view
with (security_invoker = true)
as
select
  t.id,
  t.user_id,
  p.handle as user_handle,
  p.name as user_name,
  t.type,
  t.status,
  t.created_at,
  t.updated_at,
  t.last_message_at,
  (
    select count(*)::int from public.support_messages m where m.ticket_id = t.id
  ) as message_count,
  (
    select m.content
    from public.support_messages m
    where m.ticket_id = t.id
    order by m.created_at desc
    limit 1
  ) as last_message
from public.support_tickets t
join public.profiles p on p.id = t.user_id;

revoke all on table public.support_tickets_admin_view from anon, authenticated;
grant select on table public.support_tickets_admin_view to authenticated;

commit;
