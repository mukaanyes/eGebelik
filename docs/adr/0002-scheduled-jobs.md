# ADR 0002: Scheduled jobs

* Status: accepted (2026-11-28)
* Context: CLAUDE.md §6 (no Vercel Cron)

## Decision

* **Database-side recurring work** (cleanups, reminder fan-out queries) uses **`pg_cron`**, which ships
  with the Supabase Postgres image. Jobs are created in migrations so they are versioned like the schema.
* **Work that needs the app or external APIs** (push notifications, emails, AI calls) runs in a
  **worker container** added to `infra/stack/compose.yml` when the first such job appears (Phase 2
  reminders). It reads due jobs from a table that `pg_cron` fills, so scheduling stays in one place.
* **Host cron** is reserved for server maintenance (future backups, image pruning).

## Consequences

No extra service until a job actually needs one. Each new job documents which of the three it uses.
