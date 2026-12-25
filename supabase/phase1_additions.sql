-- VIBE additions (run after schema.sql in Supabase SQL Editor)
-- 1) Realtime for messages + notifications
-- Run these to enable postgres_changes realtime:
alter publication supabase_realtime add table public.messages;
alter publication supabase_realtime add table public.notifications;
alter publication supabase_realtime add table public.conversations;

-- 2) Storage bucket for media (avatars/covers/post images)
insert into storage.buckets (id, name, public)
values ('vibe-media', 'vibe-media', true)
on conflict (id) do nothing;

-- Storage policies (public read, authenticated users write to their own folder: {uid}/...)
drop policy if exists "vibe media public read" on storage.objects;
drop policy if exists "vibe media authenticated insert" on storage.objects;
drop policy if exists "vibe media owner update" on storage.objects;
drop policy if exists "vibe media owner delete" on storage.objects;

create policy "vibe media public read"
on storage.objects for select
using (bucket_id = 'vibe-media');

create policy "vibe media authenticated insert"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'vibe-media'
  and (storage.foldername(name))[1] = auth.uid()::text
);

create policy "vibe media owner update"
on storage.objects for update
to authenticated
using (bucket_id = 'vibe-media' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "vibe media owner delete"
on storage.objects for delete
to authenticated
using (bucket_id = 'vibe-media' and (storage.foldername(name))[1] = auth.uid()::text);

-- 3) Move Sydia welcome to server-side trigger (no client writes as Sydia)
-- NOTE: This replaces handle_new_user() to also create Sydia follow + conversation + welcome message + notification.
create or replace function public.handle_new_user()
returns trigger as $$
declare
  sydia_id uuid := '00000000-0000-0000-0000-000000000001';
  conv_id uuid;
begin
  insert into public.profiles (id, name, handle, email, avatar, cover)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data->>'handle', 'user_' || substr(new.id::text, 1, 8)),
    new.email,
    'https://api.dicebear.com/9.x/thumbs/svg?seed=' || coalesce(new.raw_user_meta_data->>'handle', new.id::text) || '&backgroundColor=2a2a2a,3a3a3a,1f1f1f',
    'https://picsum.photos/seed/' || coalesce(new.raw_user_meta_data->>'handle', new.id::text) || '/1200/420?grayscale'
  )
  on conflict (id) do update set
    name = excluded.name,
    handle = coalesce(public.profiles.handle, excluded.handle),
    email = excluded.email;

  insert into public.user_settings (user_id) values (new.id) on conflict (user_id) do nothing;

  -- follow Sydia (if exists)
  if exists (select 1 from public.profiles where id = sydia_id) then
    insert into public.follows (follower_id, following_id, status)
    values (new.id, sydia_id, 'active')
    on conflict do nothing;

    -- create conversation with Sydia
    insert into public.conversations (is_bot) values (true) returning id into conv_id;
    insert into public.conversation_participants (conversation_id, user_id) values (conv_id, new.id) on conflict do nothing;
    insert into public.conversation_participants (conversation_id, user_id) values (conv_id, sydia_id) on conflict do nothing;

    insert into public.messages (conversation_id, sender_id, content, read_by)
    values (conv_id, sydia_id, 'Hola, soy Sydia 🤖. Soy una cuenta automatizada de prueba dentro de VIBE. Puedo responderte con reglas simples cuando me escribas o me menciones.', array[sydia_id]::uuid[]);

    insert into public.notifications (user_id, actor_id, type, conversation_id, message)
    values (new.id, sydia_id, 'system', conv_id, 'te dio la bienvenida a VIBE.');
  end if;

  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 4) PRIVACY NOTE (important): the base schema currently allows selecting profiles for everyone.
-- The client MUST NOT select/read/show the `email` column. If you want strict DB-level privacy,
-- create a view without email and tighten policies. Example (optional, breaking if clients select *):
--   create view public.public_profiles as select id,name,handle,bio,avatar,cover,location,website,joined_at,kind,bot_badge,verified,is_private,pinned_post_id from public.profiles;
-- Then update client to query public_profiles instead of profiles.

-- 5) Sydia auto-replies on server (no client writes as Sydia)
-- Simple rule-based replies when a user sends a message in a bot conversation.
create or replace function public.sydia_auto_reply()
returns trigger as $$
declare
  sydia_id uuid := '00000000-0000-0000-0000-000000000001';
  conv_is_bot boolean;
  reply text;
  incoming text;
begin
  if NEW.sender_id = sydia_id then
    return NEW;
  end if;

  select is_bot into conv_is_bot from public.conversations where id = NEW.conversation_id;
  if not coalesce(conv_is_bot, false) then
    return NEW;
  end if;

  incoming := lower(coalesce(NEW.content,''));
  reply := case
    when incoming like '%hola%' or incoming like '%hey%' then 'Hola 👋 Soy Sydia, una cuenta automatizada de prueba en VIBE. ¿En qué te puedo ayudar?'
    when incoming like '%ayuda%' or incoming like '%help%' then 'Puedo darte tips básicos de VIBE: publica desde Inicio, busca personas en Explorar y ajusta tu cuenta en Configuración.'
    when incoming like '%vibe%' then 'VIBE es una red social en desarrollo. Estoy aquí como bot de prueba para demostrar automatizaciones.'
    when incoming like '%gracias%' then '¡De nada! Estoy aquí para ayudarte.'
    else 'Recibí tu mensaje. Soy Sydia (bot de prueba) y respondo con reglas simples por ahora.'
  end;

  insert into public.messages (conversation_id, sender_id, content, read_by)
  values (NEW.conversation_id, sydia_id, reply, array[sydia_id]::uuid[]);

  update public.conversations set updated_at = now() where id = NEW.conversation_id;
  return NEW;
end;
$$ language plpgsql security definer;

drop trigger if exists on_message_sydia_reply on public.messages;
create trigger on_message_sydia_reply
  after insert on public.messages
  for each row execute procedure public.sydia_auto_reply();
