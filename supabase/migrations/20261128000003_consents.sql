-- KVKK consent records: which text version, in which language, when granted / revoked.
-- Rows are never deleted by users so the history stays auditable.
create type public.consent_type as enum ('kvkk_notice', 'explicit_health', 'marketing');

create table public.consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  type public.consent_type not null,
  document_version text not null check (char_length(document_version) between 1 and 32),
  locale text not null references public.locales (code),
  granted_at timestamptz not null default now(),
  revoked_at timestamptz,
  check (revoked_at is null or revoked_at >= granted_at)
);

create index consents_user_id_type_idx on public.consents (user_id, type);
create unique index consents_one_active_idx
  on public.consents (user_id, type, document_version)
  where revoked_at is null;

alter table public.consents enable row level security;

create policy "users read their own consents"
  on public.consents for select
  to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

create policy "users grant consents for themselves"
  on public.consents for insert
  to authenticated
  with check (user_id = (select auth.uid()) and revoked_at is null);

create policy "users revoke their own active consents"
  on public.consents for update
  to authenticated
  using (user_id = (select auth.uid()) and revoked_at is null)
  with check (user_id = (select auth.uid()));

revoke insert, update, delete on public.consents from anon, authenticated;
grant insert (type, document_version, locale) on public.consents to authenticated;
grant update (revoked_at) on public.consents to authenticated;

-- Timestamps come from the server, never from the client.
create function public.consents_set_timestamps()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.granted_at := now();
    new.revoked_at := null;
  elsif new.revoked_at is not null then
    new.revoked_at := now();
  end if;
  return new;
end;
$$;

create trigger consents_set_timestamps
  before insert or update on public.consents
  for each row execute function public.consents_set_timestamps();
