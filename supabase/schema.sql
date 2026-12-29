-- VIBE (Supabase) schema
-- Run in Supabase SQL Editor.
-- Safe to re-run: uses IF NOT EXISTS / ADD COLUMN IF NOT EXISTS / DROP POLICY IF EXISTS.

create extension if not exists "pgcrypto";

-- Profiles (linked to auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default '',
  handle text unique,
  email text,
  bio text not null default '',
  avatar text not null default '',
  cover text not null default '',
  location text,
  website text,
  joined_at timestamptz not null default now(),
  kind text not null default 'person' check (kind in ('person','bot')),
  bot_badge text,
  verified boolean not null default false,
  is_private boolean not null default false,
  pinned_post_id uuid
);

-- If a profiles table already existed (e.g. Supabase starter), ensure required columns exist.
alter table public.profiles add column if not exists name text not null default '';
alter table public.profiles add column if not exists handle text;
alter table public.profiles add column if not exists email text;
alter table public.profiles add column if not exists bio text not null default '';
alter table public.profiles add column if not exists avatar text not null default '';
alter table public.profiles add column if not exists cover text not null default '';
alter table public.profiles add column if not exists location text;
alter table public.profiles add column if not exists website text;
alter table public.profiles add column if not exists joined_at timestamptz not null default now();
alter table public.profiles add column if not exists kind text not null default 'person';
alter table public.profiles add column if not exists bot_badge text;
alter table public.profiles add column if not exists verified boolean not null default false;
alter table public.profiles add column if not exists is_private boolean not null default false;
alter table public.profiles add column if not exists pinned_post_id uuid;
create unique index if not exists profiles_handle_unique_idx on public.profiles (lower(handle)) where handle is not null;

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  content text not null default '',
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  media jsonb not null default '[]'::jsonb,
  reply_to_post_id uuid references public.posts(id) on delete set null,
  quote_of_post_id uuid references public.posts(id) on delete set null,
  repost_of_post_id uuid references public.posts(id) on delete set null,
  visibility text not null default 'public' check (visibility in ('public','followers'))
);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  content text not null,
  created_at timestamptz not null default now(),
  reply_to_comment_id uuid references public.comments(id) on delete set null
);

create table if not exists public.likes (
  user_id uuid not null references public.profiles(id) on delete cascade,
  post_id uuid not null references public.posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);

create table if not exists public.bookmarks (
  user_id uuid not null references public.profiles(id) on delete cascade,
  post_id uuid not null references public.posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);

create table if not exists public.reposts (
  user_id uuid not null references public.profiles(id) on delete cascade,
  post_id uuid not null references public.posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);

create table if not exists public.follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  following_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  status text not null default 'active' check (status in ('active','pending')),
  primary key (follower_id, following_id)
);

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  is_bot boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.conversation_participants (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  primary key (conversation_id, user_id)
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  content text not null default '',
  image_url text,
  created_at timestamptz not null default now(),
  read_by uuid[] not null default '{}'::uuid[]
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  type text not null,
  post_id uuid references public.posts(id) on delete cascade,
  comment_id uuid references public.comments(id) on delete cascade,
  conversation_id uuid references public.conversations(id) on delete cascade,
  message text not null,
  created_at timestamptz not null default now(),
  read boolean not null default false
);

create table if not exists public.user_settings (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  appearance jsonb not null default '{"theme":"dark","accent":"#3B6FF0","fontSize":"md"}'::jsonb,
  notifications jsonb not null default '{"likes":true,"comments":true,"follows":true,"reposts":true,"mentions":true,"messages":true}'::jsonb,
  privacy jsonb not null default '{"privateProfile":false,"allowMessagesFrom":"everyone","showActivity":true}'::jsonb,
  content jsonb not null default '{"sensitiveFilter":true,"mutedWords":[]}'::jsonb
);

-- Seed Sydia bot profile (no auth user; used as a system/bot identity)
insert into auth.users (id) values ('00000000-0000-0000-0000-000000000001')
on conflict (id) do nothing;
insert into public.profiles (id, name, handle, email, bio, avatar, cover, location, kind, bot_badge, verified, is_private)
values (
  '00000000-0000-0000-0000-000000000001',
  'Sydia',
  'Sydia',
  'sydia@vibe.local',
  'Tu asistente experimental dentro de VIBE. Cuenta automatizada de prueba.',
  'https://api.dicebear.com/9.x/thumbs/svg?seed=SydiaBot&backgroundColor=1b2330,243044,17202d',
  'https://picsum.photos/seed/sydia-cover/1200/420',
  'Dentro de VIBE',
  'bot',
  'Bot oficial de prueba',
  true,
  false
) on conflict (id) do nothing;

-- RLS (basic, recommended to review before production)
alter table public.profiles enable row level security;
alter table public.posts enable row level security;
alter table public.comments enable row level security;
alter table public.likes enable row level security;
alter table public.bookmarks enable row level security;
alter table public.reposts enable row level security;
alter table public.follows enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_participants enable row level security;
alter table public.messages enable row level security;
alter table public.notifications enable row level security;
alter table public.user_settings enable row level security;

-- Profiles
drop policy if exists "profiles are viewable by everyone" on public.profiles;
drop policy if exists "users can insert own profile" on public.profiles;
drop policy if exists "users can update own profile" on public.profiles;
create policy "profiles are viewable by everyone" on public.profiles for select using (true);
create policy "users can insert own profile" on public.profiles for insert with check (auth.uid() = id);
create policy "users can update own profile" on public.profiles for update using (auth.uid() = id);

-- Posts
drop policy if exists "posts are viewable by everyone" on public.posts;
drop policy if exists "users can insert own posts" on public.posts;
drop policy if exists "users can update own posts" on public.posts;
drop policy if exists "users can delete own posts" on public.posts;
create policy "posts are viewable by everyone" on public.posts for select using (true);
create policy "users can insert own posts" on public.posts for insert with check (auth.uid() = author_id);
create policy "users can update own posts" on public.posts for update using (auth.uid() = author_id);
create policy "users can delete own posts" on public.posts for delete using (auth.uid() = author_id);

-- Comments
drop policy if exists "comments are viewable by everyone" on public.comments;
drop policy if exists "users can insert own comments" on public.comments;
drop policy if exists "users can delete own comments" on public.comments;
create policy "comments are viewable by everyone" on public.comments for select using (true);
create policy "users can insert own comments" on public.comments for insert with check (auth.uid() = author_id);
create policy "users can delete own comments" on public.comments for delete using (auth.uid() = author_id);

-- Likes/bookmarks/reposts/follows
drop policy if exists "likes viewable by everyone" on public.likes;
drop policy if exists "likes insert own" on public.likes;
drop policy if exists "likes delete own" on public.likes;
create policy "likes viewable by everyone" on public.likes for select using (true);
create policy "likes insert own" on public.likes for insert with check (auth.uid() = user_id);
create policy "likes delete own" on public.likes for delete using (auth.uid() = user_id);

drop policy if exists "bookmarks viewable by owner" on public.bookmarks;
drop policy if exists "bookmarks insert own" on public.bookmarks;
drop policy if exists "bookmarks delete own" on public.bookmarks;
create policy "bookmarks viewable by owner" on public.bookmarks for select using (auth.uid() = user_id);
create policy "bookmarks insert own" on public.bookmarks for insert with check (auth.uid() = user_id);
create policy "bookmarks delete own" on public.bookmarks for delete using (auth.uid() = user_id);

drop policy if exists "reposts viewable by everyone" on public.reposts;
drop policy if exists "reposts insert own" on public.reposts;
drop policy if exists "reposts delete own" on public.reposts;
create policy "reposts viewable by everyone" on public.reposts for select using (true);
create policy "reposts insert own" on public.reposts for insert with check (auth.uid() = user_id);
create policy "reposts delete own" on public.reposts for delete using (auth.uid() = user_id);

drop policy if exists "follows viewable by everyone" on public.follows;
drop policy if exists "follows insert own" on public.follows;
drop policy if exists "follows delete own" on public.follows;
create policy "follows viewable by everyone" on public.follows for select using (true);
create policy "follows insert own" on public.follows for insert with check (auth.uid() = follower_id);
create policy "follows delete own" on public.follows for delete using (auth.uid() = follower_id);

-- Conversations/messages: basic policies (tighten for production)
drop policy if exists "conversations select participants" on public.conversations;
drop policy if exists "conversations insert" on public.conversations;
create policy "conversations select participants" on public.conversations for select using (
  exists (select 1 from public.conversation_participants cp where cp.conversation_id = id and cp.user_id = auth.uid())
);
create policy "conversations insert" on public.conversations for insert with check (auth.uid() is not null);

drop policy if exists "participants select own" on public.conversation_participants;
drop policy if exists "participants insert" on public.conversation_participants;
create policy "participants select own" on public.conversation_participants for select using (
  user_id = auth.uid() or exists (select 1 from public.conversation_participants cp where cp.conversation_id = conversation_id and cp.user_id = auth.uid())
);
create policy "participants insert" on public.conversation_participants for insert with check (auth.uid() is not null);

drop policy if exists "messages select participants" on public.messages;
drop policy if exists "messages insert sender" on public.messages;
drop policy if exists "messages update participants" on public.messages;
create policy "messages select participants" on public.messages for select using (
  exists (select 1 from public.conversation_participants cp where cp.conversation_id = conversation_id and cp.user_id = auth.uid())
);
create policy "messages insert sender" on public.messages for insert with check (auth.uid() = sender_id);
create policy "messages update participants" on public.messages for update using (
  exists (select 1 from public.conversation_participants cp where cp.conversation_id = conversation_id and cp.user_id = auth.uid())
);

-- Notifications/settings
drop policy if exists "notifications select own" on public.notifications;
drop policy if exists "notifications insert" on public.notifications;
drop policy if exists "notifications update own" on public.notifications;
create policy "notifications select own" on public.notifications for select using (auth.uid() = user_id);
create policy "notifications insert" on public.notifications for insert with check (auth.uid() is not null);
create policy "notifications update own" on public.notifications for update using (auth.uid() = user_id);

drop policy if exists "settings select own" on public.user_settings;
drop policy if exists "settings insert own" on public.user_settings;
drop policy if exists "settings update own" on public.user_settings;
create policy "settings select own" on public.user_settings for select using (auth.uid() = user_id);
create policy "settings insert own" on public.user_settings for insert with check (auth.uid() = user_id);
create policy "settings update own" on public.user_settings for update using (auth.uid() = user_id);

-- Create profile row automatically on signup
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, name, handle, email, avatar, cover)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data->>'handle', 'user_' || substr(new.id::text, 1, 8)),
    new.email,
    'https://api.dicebear.com/9.x/thumbs/svg?seed=' || coalesce(new.raw_user_meta_data->>'handle', new.id::text) || '&backgroundColor=1b2330,243044',
    'https://picsum.photos/seed/' || coalesce(new.raw_user_meta_data->>'handle', new.id::text) || '/1200/420'
  )
  on conflict (id) do update set
    name = excluded.name,
    handle = coalesce(public.profiles.handle, excluded.handle),
    email = excluded.email;
  insert into public.user_settings (user_id) values (new.id) on conflict (user_id) do nothing;
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
