# Vendored Supabase self-hosting files

Copied from [supabase/supabase](https://github.com/supabase/supabase/tree/fa9594b21317f6042c389014d7e797224ba734a9/docker)
at commit `fa9594b21317f6042c389014d7e797224ba734a9` (2026-11-28): `docker-compose.yml`, `.env.example`,
`volumes/` (without `logs/`, `proxy/`, `db/init/`) and `utils/`.

Do not edit these files. eGebelik's changes live in `infra/stack/compose.yml`, which is merged on top
(see `docs/runbooks/vps.md`). To upgrade, copy the same paths from a newer commit, update the SHA
above, read Supabase's changelog for breaking changes and deploy to staging first.
