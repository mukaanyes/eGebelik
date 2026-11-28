-- Supported UI/content locales. Must match src/i18n/config.ts (checked by tests/rls/locales.test.ts).
create table public.locales (
  code text primary key check (code ~ '^[a-z]{2}(-[A-Z]{2})?$')
);

alter table public.locales enable row level security;

create policy "locales are readable by everyone"
  on public.locales for select
  to anon, authenticated
  using (true);

-- No insert/update/delete policies: locales change only through migrations.

insert into public.locales (code) values ('tr'), ('en');
