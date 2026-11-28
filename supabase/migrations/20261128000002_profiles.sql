-- One profile per auth user. Named `profiles` to avoid confusion with auth.users.
create type public.user_role as enum ('mother', 'partner', 'obgyn_doctor', 'content_expert', 'admin');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.user_role not null,
  full_name text check (full_name is null or char_length(full_name) between 1 and 120),
  preferred_locale text not null default 'tr' references public.locales (code),
  timezone text not null default 'Europe/Istanbul' check (char_length(timezone) <= 64),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- Helpers for policies. SECURITY DEFINER so they can read profiles without recursing into its RLS.
create function public.auth_role()
returns public.user_role
language sql
stable
security definer
set search_path = ''
as $$
  select role from public.profiles where id = (select auth.uid());
$$;

create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select role = 'admin' from public.profiles where id = (select auth.uid())), false);
$$;

revoke execute on function public.auth_role() from public, anon;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.auth_role() to authenticated;
grant execute on function public.is_admin() to authenticated;

-- Policies. A partner (or anyone else) never sees another user's profile here;
-- partner access to pregnancy data will require an accepted invite link (Phase 3).
create policy "users read their own profile"
  on public.profiles for select
  to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));

create policy "users update their own profile"
  on public.profiles for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- No insert policy: rows are created by the signup trigger below. No delete policy:
-- rows go away with auth.users (account deletion).

-- Users may only change these columns. Role changes go through admin tooling (service role).
revoke insert, update, delete on public.profiles from anon, authenticated;
grant update (full_name, preferred_locale, timezone) on public.profiles to authenticated;

create function public.profiles_before_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.id <> old.id or new.created_at <> old.created_at then
    raise exception 'profiles.id and created_at are immutable';
  end if;
  if new.role <> old.role and current_user in ('anon', 'authenticated') then
    raise exception 'role can only be changed by an administrator';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_before_update
  before update on public.profiles
  for each row execute function public.profiles_before_update();

-- Create the profile from signup metadata. Only these roles are self-selectable.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested_role text := new.raw_user_meta_data ->> 'role';
  requested_locale text := new.raw_user_meta_data ->> 'preferred_locale';
begin
  if requested_role is null or requested_role not in ('mother', 'partner', 'obgyn_doctor') then
    raise exception 'invalid signup role: %', coalesce(requested_role, '<none>');
  end if;

  if requested_locale is null
     or not exists (select 1 from public.locales where code = requested_locale) then
    requested_locale := 'tr';
  end if;

  insert into public.profiles (id, role, full_name, preferred_locale)
  values (
    new.id,
    requested_role::public.user_role,
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    requested_locale
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
