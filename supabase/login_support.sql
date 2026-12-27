-- Username login support (run after schema/security fixes)
-- Allows resolving handle -> email for sign-in without exposing profiles.email via table SELECT.

create or replace function public.get_login_email_by_handle(p_handle text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_handle text;
  v_email text;
begin
  v_handle := lower(regexp_replace(coalesce(p_handle, ''), '^@', ''));
  if v_handle !~ '^[a-z0-9_]{3,20}$' then
    return null;
  end if;

  select p.email into v_email
  from public.profiles p
  where lower(p.handle) = v_handle
  limit 1;

  return v_email;
end;
$$;

revoke all on function public.get_login_email_by_handle(text) from public;
grant execute on function public.get_login_email_by_handle(text) to anon, authenticated;
