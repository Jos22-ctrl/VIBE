-- VIBE security fixes
-- Run AFTER supabase/schema.sql and supabase/phase1_additions.sql
-- Idempotent: safe to re-run.

begin;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.is_participant(conv uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.conversation_participants cp
    where cp.conversation_id = conv
      and cp.user_id = auth.uid()
  );
$$;

revoke all on function public.is_participant(uuid) from public;
grant execute on function public.is_participant(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Conversations / participants / messages (fix recursion + tighten)
-- ---------------------------------------------------------------------------
drop policy if exists "conversations select participants" on public.conversations;
drop policy if exists "conversations insert" on public.conversations;
drop policy if exists "participants select own" on public.conversation_participants;
drop policy if exists "participants insert" on public.conversation_participants;
drop policy if exists "messages select participants" on public.messages;
drop policy if exists "messages insert sender" on public.messages;
drop policy if exists "messages update participants" on public.messages;

create policy "conversations select participants"
on public.conversations for select
using (public.is_participant(id));

-- No direct client insert into conversations/participants: use start_conversation() RPC.
create policy "participants select own"
on public.conversation_participants for select
using (public.is_participant(conversation_id));

create policy "messages select participants"
on public.messages for select
using (public.is_participant(conversation_id));

create policy "messages insert sender"
on public.messages for insert
with check (
  sender_id = auth.uid()
  and public.is_participant(conversation_id)
);

-- No direct client update of messages (read_by updates go through mark_read() RPC).
-- (No update policy created.)

-- ---------------------------------------------------------------------------
-- start_conversation RPC
-- ---------------------------------------------------------------------------
create or replace function public.start_conversation(other uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  conv uuid;
  other_settings jsonb;
  allow_from text;
  is_following_me boolean;
begin
  if me is null then
    raise exception 'not_authenticated';
  end if;
  if other is null or other = me then
    raise exception 'invalid_target';
  end if;
  if not exists (select 1 from public.profiles p where p.id = other) then
    raise exception 'target_not_found';
  end if;

  select us.privacy into other_settings
  from public.user_settings us
  where us.user_id = other;

  allow_from := coalesce(other_settings ->> 'allowMessagesFrom', 'everyone');
  if allow_from = 'none' then
    raise exception 'messages_not_allowed';
  elsif allow_from = 'following' then
    select exists(
      select 1 from public.follows f
      where f.follower_id = other and f.following_id = me and f.status = 'active'
    ) into is_following_me;
    if not is_following_me then
      raise exception 'messages_not_allowed';
    end if;
  end if;

  select c.id into conv
  from public.conversations c
  join public.conversation_participants p1 on p1.conversation_id = c.id and p1.user_id = me
  join public.conversation_participants p2 on p2.conversation_id = c.id and p2.user_id = other
  where c.is_bot = false
  order by c.created_at asc
  limit 1;

  if conv is not null then
    return conv;
  end if;

  insert into public.conversations (is_bot) values (false) returning id into conv;
  insert into public.conversation_participants (conversation_id, user_id)
  values (conv, me), (conv, other);
  return conv;
end;
$$;

revoke all on function public.start_conversation(uuid) from public;
grant execute on function public.start_conversation(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- mark_read RPC (only current user can add themselves to read_by)
-- ---------------------------------------------------------------------------
create or replace function public.mark_read(conv uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'not_authenticated';
  end if;
  if not public.is_participant(conv) then
    raise exception 'not_allowed';
  end if;

  update public.messages m
  set read_by = array_append(m.read_by, me)
  where m.conversation_id = conv
    and not (m.read_by @> array[me]::uuid[]);
end;
$$;

revoke all on function public.mark_read(uuid) from public;
grant execute on function public.mark_read(uuid) to authenticated;

-- Prevent direct message updates from client roles.
revoke update on table public.messages from anon, authenticated;
grant update (read_by) on table public.messages to authenticated; -- harmless without policy, but kept narrow
-- (No update RLS policy exists, so direct updates are blocked.)

-- ---------------------------------------------------------------------------
-- Profiles: column privileges + protect sensitive fields
-- ---------------------------------------------------------------------------
revoke select, insert, update on table public.profiles from anon, authenticated;
grant select (id, name, handle, bio, avatar, cover, location, website, joined_at, kind, bot_badge, verified, is_private, pinned_post_id)
  on table public.profiles to anon, authenticated;
grant update (name, handle, bio, location, website, avatar, cover, is_private, pinned_post_id)
  on table public.profiles to authenticated;
-- inserts are performed by trigger (security definer)

drop policy if exists "profiles are viewable by everyone" on public.profiles;
drop policy if exists "users can insert own profile" on public.profiles;
drop policy if exists "users can update own profile" on public.profiles;
create policy "profiles are viewable by everyone"
on public.profiles for select
using (true);
create policy "users can update own profile"
on public.profiles for update
using (auth.uid() = id)
with check (auth.uid() = id);

alter table public.profiles drop constraint if exists profiles_handle_format_chk;
alter table public.profiles add constraint profiles_handle_format_chk check (handle is null or handle ~ '^[A-Za-z0-9_]{3,20}$');

-- Extra DB guard: block changes to protected fields even if someone bypasses column grants.
create or replace function public.protect_profile_fields()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.id <> old.id
    or new.email is distinct from old.email
    or new.joined_at is distinct from old.joined_at
    or new.verified is distinct from old.verified
    or new.kind is distinct from old.kind
    or new.bot_badge is distinct from old.bot_badge
  then
    raise exception 'profile_field_not_allowed';
  end if;
  if new.handle is distinct from old.handle then
    if old.id = '00000000-0000-0000-0000-000000000001'::uuid then
      raise exception 'profile_field_not_allowed';
    end if;
    if new.handle !~ '^[a-z0-9_]{3,20}$' then
      raise exception 'invalid_handle';
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists trg_protect_profile_fields on public.profiles;
create trigger trg_protect_profile_fields
before update on public.profiles
for each row execute procedure public.protect_profile_fields();

-- ---------------------------------------------------------------------------
-- Private accounts / followers-only posts visibility
-- ---------------------------------------------------------------------------
create or replace function public.can_view_profile(target uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = target
      and (
        p.is_private = false
        or p.id = auth.uid()
        or exists (
          select 1 from public.follows f
          where f.following_id = p.id
            and f.follower_id = auth.uid()
            and f.status = 'active'
        )
      )
  );
$$;
revoke all on function public.can_view_profile(uuid) from public;
grant execute on function public.can_view_profile(uuid) to anon, authenticated;

create or replace function public.can_view_post(post uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.posts p
    join public.profiles a on a.id = p.author_id
    where p.id = post
      and (
        a.id = auth.uid()
        or (
          (a.is_private = false or exists (
            select 1 from public.follows f
            where f.following_id = a.id and f.follower_id = auth.uid() and f.status = 'active'
          ))
          and (
            p.visibility = 'public'
            or p.author_id = auth.uid()
            or exists (
              select 1 from public.follows f2
              where f2.following_id = p.author_id and f2.follower_id = auth.uid() and f2.status = 'active'
            )
          )
        )
      )
  );
$$;
revoke all on function public.can_view_post(uuid) from public;
grant execute on function public.can_view_post(uuid) to anon, authenticated;

drop policy if exists "posts are viewable by everyone" on public.posts;
create policy "posts are viewable by everyone"
on public.posts for select
using (public.can_view_post(id));

drop policy if exists "comments are viewable by everyone" on public.comments;
create policy "comments are viewable by everyone"
on public.comments for select
using (public.can_view_post(post_id));

drop policy if exists "likes viewable by everyone" on public.likes;
create policy "likes viewable by everyone"
on public.likes for select
using (public.can_view_post(post_id));

drop policy if exists "reposts viewable by everyone" on public.reposts;
create policy "reposts viewable by everyone"
on public.reposts for select
using (public.can_view_post(post_id));

-- Restrict inserts to visible posts
drop policy if exists "users can insert own comments" on public.comments;
create policy "users can insert own comments"
on public.comments for insert
with check (auth.uid() = author_id and public.can_view_post(post_id));

drop policy if exists "likes insert own" on public.likes;
create policy "likes insert own"
on public.likes for insert
with check (auth.uid() = user_id and public.can_view_post(post_id));

drop policy if exists "reposts insert own" on public.reposts;
create policy "reposts insert own"
on public.reposts for insert
with check (auth.uid() = user_id and public.can_view_post(post_id));

-- ---------------------------------------------------------------------------
-- Follows: private account => pending, only owner can approve/reject
-- ---------------------------------------------------------------------------
create or replace function public.enforce_follow_rules()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  target_private boolean;
begin
  if new.follower_id = new.following_id then
    raise exception 'cannot_follow_self';
  end if;

  select p.is_private into target_private
  from public.profiles p where p.id = new.following_id;

  if coalesce(target_private, false) then
    new.status := 'pending';
  else
    new.status := 'active';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_enforce_follow_rules on public.follows;
create trigger trg_enforce_follow_rules
before insert on public.follows
for each row execute procedure public.enforce_follow_rules();

drop policy if exists "follows insert own" on public.follows;
create policy "follows insert own"
on public.follows for insert
with check (auth.uid() = follower_id);

drop policy if exists "follows delete own" on public.follows;
create policy "follows delete own"
on public.follows for delete
using (auth.uid() = follower_id or auth.uid() = following_id);

drop policy if exists "follows update owner" on public.follows;
create policy "follows update owner"
on public.follows for update
using (auth.uid() = following_id)
with check (auth.uid() = following_id and status in ('active','pending'));

-- approve/reject RPCs (owner only)
create or replace function public.approve_follow(follower uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  update public.follows
  set status = 'active'
  where follower_id = follower and following_id = auth.uid() and status = 'pending';
end;
$$;

create or replace function public.reject_follow(follower uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  delete from public.follows
  where follower_id = follower and following_id = auth.uid() and status = 'pending';
end;
$$;

revoke all on function public.approve_follow(uuid) from public;
grant execute on function public.approve_follow(uuid) to authenticated;
revoke all on function public.reject_follow(uuid) from public;
grant execute on function public.reject_follow(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Notifications: DB triggers, no public insert
-- ---------------------------------------------------------------------------
drop policy if exists "notifications insert" on public.notifications;

create or replace function public.notify_on_follow()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = 'pending' then
    insert into public.notifications (user_id, actor_id, type, message)
    values (new.following_id, new.follower_id, 'follow', 'solicitó seguirte.');
  else
    insert into public.notifications (user_id, actor_id, type, message)
    values (new.following_id, new.follower_id, 'follow', 'empezó a seguirte.');
  end if;
  return new;
end;
$$;

drop trigger if exists trg_notify_on_follow on public.follows;
create trigger trg_notify_on_follow
after insert on public.follows
for each row execute procedure public.notify_on_follow();

create or replace function public.notify_follow_approved()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.status = 'pending' and new.status = 'active' then
    insert into public.notifications (user_id, actor_id, type, message)
    values (new.follower_id, new.following_id, 'follow', 'aprobó tu solicitud de seguimiento.');
  end if;
  return new;
end;
$$;
drop trigger if exists trg_notify_follow_approved on public.follows;
create trigger trg_notify_follow_approved
after update on public.follows
for each row execute procedure public.notify_follow_approved();

create or replace function public.notify_on_like()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare target_author uuid;
begin
  select author_id into target_author from public.posts where id = new.post_id;
  if target_author is not null and target_author <> new.user_id then
    insert into public.notifications (user_id, actor_id, type, post_id, message)
    values (target_author, new.user_id, 'like', new.post_id, 'le dio me gusta a tu publicación.');
  end if;
  return new;
end;
$$;
drop trigger if exists trg_notify_on_like on public.likes;
create trigger trg_notify_on_like
after insert on public.likes
for each row execute procedure public.notify_on_like();

create or replace function public.notify_on_repost()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare target_author uuid;
begin
  select author_id into target_author from public.posts where id = new.post_id;
  if target_author is not null and target_author <> new.user_id then
    insert into public.notifications (user_id, actor_id, type, post_id, message)
    values (target_author, new.user_id, 'repost', new.post_id, 'republicó tu publicación.');
  end if;
  return new;
end;
$$;
drop trigger if exists trg_notify_on_repost on public.reposts;
create trigger trg_notify_on_repost
after insert on public.reposts
for each row execute procedure public.notify_on_repost();

create or replace function public.notify_on_comment()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare target_author uuid;
begin
  select author_id into target_author from public.posts where id = new.post_id;
  if target_author is not null and target_author <> new.author_id then
    insert into public.notifications (user_id, actor_id, type, post_id, comment_id, message)
    values (target_author, new.author_id, 'comment', new.post_id, new.id, 'comentó tu publicación.');
  end if;
  return new;
end;
$$;
drop trigger if exists trg_notify_on_comment on public.comments;
create trigger trg_notify_on_comment
after insert on public.comments
for each row execute procedure public.notify_on_comment();

-- ---------------------------------------------------------------------------
-- conversations.updated_at on message insert
-- ---------------------------------------------------------------------------
create or replace function public.touch_conversation_updated_at()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.conversations set updated_at = now() where id = new.conversation_id;
  return new;
end;
$$;
drop trigger if exists trg_touch_conversation_updated_at on public.messages;
create trigger trg_touch_conversation_updated_at
after insert on public.messages
for each row execute procedure public.touch_conversation_updated_at();

-- ---------------------------------------------------------------------------
-- Post stats RPC (single call for many posts)
-- ---------------------------------------------------------------------------
create or replace function public.get_post_stats(post_ids uuid[])
returns table (
  post_id uuid,
  likes_count integer,
  comments_count integer,
  reposts_count integer,
  bookmarks_count integer,
  liked boolean,
  reposted boolean,
  bookmarked boolean
)
language sql
stable
security invoker
set search_path = public
as $$
  select
    p.id as post_id,
    (select count(*)::int from public.likes l where l.post_id = p.id) as likes_count,
    (select count(*)::int from public.comments c where c.post_id = p.id) as comments_count,
    (select count(*)::int from public.reposts r where r.post_id = p.id) as reposts_count,
    (select count(*)::int from public.bookmarks b where b.post_id = p.id and b.user_id = auth.uid()) as bookmarks_count,
    exists(select 1 from public.likes l2 where l2.post_id = p.id and l2.user_id = auth.uid()) as liked,
    exists(select 1 from public.reposts r2 where r2.post_id = p.id and r2.user_id = auth.uid()) as reposted,
    exists(select 1 from public.bookmarks b2 where b2.post_id = p.id and b2.user_id = auth.uid()) as bookmarked
  from public.posts p
  where p.id = any(post_ids);
$$;

revoke all on function public.get_post_stats(uuid[]) from public;
grant execute on function public.get_post_stats(uuid[]) to anon, authenticated;

commit;


