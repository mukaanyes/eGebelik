# ADR 0001: Self-hosted Supabase on one VPS with Docker Compose

* Status: accepted (2026-11-28)
* Context: PROJECT_PLAN.md §6, CLAUDE.md §6

## Context

Code and database must run on our own Hostinger VPS (KVM 8, 32 GB RAM, Germany), not on Vercel or
Supabase Cloud. The server runs Debian 12 and already hosts other services, so eGebelik must not depend on host changes beyond Docker. Production and staging share the server. Backups are deferred for now.

## Decision

* **Upstream files, unmodified.** `infra/supabase/` is a verbatim copy of Supabase's `docker/` directory at
  a pinned commit (`UPSTREAM.md`). Our changes live in `infra/stack/compose.yml`, merged on top with
  Compose's `!reset` / `!override` tags. Upgrades are a re-copy plus a staging deploy, not a manual merge.
* **One Compose project per environment** (`egebelik-production`, `egebelik-staging`), each with its own
  env file, data directory and keys. Upstream `container_name`s are reset so both can run side by side.
* **Only the app is public, behind the host's existing Apache.** Apache already serves other sites on
  80/443, so eGebelik adds its own vhosts (`infra/apache/`, installed by `setup-apache.sh` with a config
  test and rollback) and certbot certificates, and proxies to the app on `127.0.0.1:3100` (production)
  and `127.0.0.1:3101` (staging). We considered putting Caddy in front of everything; rejected because it
  would move live sites. Apache has no access log for these vhosts (paths may carry personal data). The app reaches Supabase internally at `http://kong:8000`; the API
  gateway is bound to `127.0.0.1` only (Studio via SSH tunnel). Supavisor is disabled because it
  publishes Postgres ports and we do not need a pooler yet. A public `api.egebelik.com` is added later
  only if the browser must talk to Supabase directly (e.g. Realtime).
* **Same image everywhere.** Configuration is read at runtime; the image is tagged `sha-<short sha>` and
  promoted from staging to production unchanged.
* **Migrations ship in the image** and are applied by `infra/scripts/deploy.sh` with `psql` inside the db
  container, one transaction per file, recorded in `supabase_migrations.schema_migrations` (the CLI's
  table). This avoids exposing Postgres or installing the Supabase CLI on the server.
* **Legacy symmetric API keys** (`ANON_KEY`, `SERVICE_ROLE_KEY`) for now; the new asymmetric keys are
  generated but not enabled, to keep the vendored compose file untouched.
* **Branches:** no `develop`; `main` deploys to staging automatically, production by manual dispatch
  behind a GitHub environment approval.

## Consequences

* ~10 Supabase containers per environment; fine on 32 GB.
* Security patches and Supabase upgrades are our job.
* With no backups, data loss risk is accepted until real users arrive; production deploys keep a
  one-off `pg_dump` before migrations as a minimal safety net.
