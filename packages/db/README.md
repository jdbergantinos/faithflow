# @faithflow/db

Generated database types, seed data, and DB-level tests.

- **Migrations live in `/supabase/migrations`** (single source of truth — this
  package intentionally does not duplicate them).
- `src/database.types.ts` — hand-authored for now; regenerate from the live
  project with `npm run db:types` once one exists.
- `src/seed.ts` — creates the demo church ("Grace Fellowship Olongapo").
  Requires `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` env vars.
- `tests/` — cross-tenant RLS isolation tests. They run against a real
  Supabase instance and **skip automatically** when env vars are absent.
