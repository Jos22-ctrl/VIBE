-- ============================================================================
-- VIBE: Settings enforcement, +18 / under-review safety and message privacy
-- Run AFTER schema.sql, phase1_additions.sql, security_fixes.sql,
-- support_tickets.sql and login_support.sql. Safe to re-run (idempotent).
-- ============================================================================

-- 1) New columns -------------------------------------------------------------
alter table public.profiles add column if not exists is_adult boolean not null default false;
alter table public.profiles add column if not exists under_review boolean not null default false;
alter table public.posts add column if not exists is_sensitive boolean not null default false;

-- Profiles: read the new flags, but do NOT allow clients to set them directly.
revoke select, insert, update on table public.profiles from anon, authenticated;
grant select (id, name, handle, bio, avatar, cover, location, website, joined_at, kind, bot_badge, verified, is_private, is_adult, under_review, pinned_post_id)
  on table public.profiles to anon, authenticated;
grant update (name, handle, bio, location, website, avatar, cover, is_private, pinned_post_id)
  on table public.profiles to authenticated;

-- 2) Confirm +18 / under review after the user accepts the in-app warning -----
create or replace function public.confirm_sensitive_account()
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_content jsonb;
begin
  if v_uid is null then
    raise exception 'authentication_required';
  end if;

  update public.profiles
    set is_adult = true, under_review = true
    where id = v_uid;

  select content into v_content from public.user_settings where user_id = v_uid;
  v_content := coalesce(v_content, '{}'::jsonb) || '{"isAdult": true, "underReview": true}'::jsonb;
  insert into public.user_settings (user_id, content) values (v_uid, v_content)
    on conflict (user_id) do update set content = excluded.content;

  return true;
end;
$$;

revoke all on function public.confirm_sensitive_account() from public;
grant execute on function public.confirm_sensitive_account() to authenticated;

-- 3) Respect "Quién puede enviarte mensajes" at database level ---------------
create or replace function public.can_send_message(p_sender uuid, p_recipient uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_pref text;
begin
  if p_sender is null or p_recipient is null or p_sender = p_recipient then
    return true;
  end if;

  select us.privacy ->> 'allowMessagesFrom' into v_pref
  from public.user_settings us where us.user_id = p_recipient;

  if coalesce(v_pref, 'everyone') = 'none' then
    return false;
  end if;
  if v_pref = 'following' then
    return exists (
      select 1 from public.follows f
      where f.follower_id = p_recipient
        and f.following_id = p_sender
        and f.status = 'active'
    );
  end if;
  return true;
end;
$$;

revoke all on function public.can_send_message(uuid, uuid) from public;
grant execute on function public.can_send_message(uuid, uuid) to authenticated;

create or replace function public.enforce_message_privacy()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_recipient uuid;
begin
  for v_recipient in
    select cp.user_id from public.conversation_participants cp
    where cp.conversation_id = new.conversation_id and cp.user_id <> new.sender_id
  loop
    if not public.can_send_message(new.sender_id, v_recipient) then
      raise exception 'recipient_does_not_allow_messages';
    end if;
  end loop;
  return new;
end;
$$;

drop trigger if exists trg_enforce_message_privacy on public.messages;
create trigger trg_enforce_message_privacy
before insert on public.messages
for each row execute procedure public.enforce_message_privacy();

-- 4) Force sensitive marking for +18 accounts and offensive language ---------
create or replace function public.enforce_sensitive_post()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_adult boolean;
  v_text text;
begin
  select (p.is_adult or p.under_review) into v_adult
  from public.profiles p where p.id = new.author_id;

  if coalesce(v_adult, false) then
    new.is_sensitive := true;
    return new;
  end if;

  v_text := lower(coalesce(new.content, ''));
  if v_text ~ '(^|[^a-z])(puta|puto|putas|putos|mierda|cabron|cabrona|marica|pendejo|idiota|imbecil|estupido|estupida|chingar|joder|maldito|maldita|concha|verga|culero|bastardo|fuck|shit|bitch)([^a-z]|$)' then
    new.is_sensitive := true;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_enforce_sensitive_post on public.posts;
create trigger trg_enforce_sensitive_post
before insert or update of content on public.posts
for each row execute procedure public.enforce_sensitive_post();
