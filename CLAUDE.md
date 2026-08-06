# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Demo Account

Status: Disabled on 2026-07-28.

Credentials are intentionally not stored in source files or repository history.
Create and manage test users through the approved non-production environment.
## What This Is

FaithFlow — a multi-tenant SaaS church management + discipleship platform aimed at Filipino churches. Positioning: "Planning Center + Disciple.Tools + Subsplash, built and priced for the Philippines." The discipleship data model (seeker → disciple-maker, mentor–mentee links, generational multiplication) is the core differentiator, not attendance tracking.

## Tech Stack

- **Frontend:** Next.js 14+ (App Router) + TypeScript + Tailwind + shadcn/ui. PWA-capable.
- **Backend/DB:** Supabase (Postgres + Auth + RLS + Storage + Edge Functions + Realtime).
- **Hosting:** Vercel.
- **Payments:** PayMongo (GCash/Maya/GrabPay/cards/QRPh), abstracted behind a `PaymentProvider` interface so Xendit can be swapped in.
- **SMS:** Semaphore/Movider behind an `SmsProvider` interface. **Email:** Resend behind an `EmailProvider` interface.
- **Background jobs:** Supabase Edge Functions + `pg_cron`.

## Monorepo Layout (target)

```
faithflow/
├── apps/web/          # Next.js: admin dashboard + member portal + public pages
│                      # (check-in kiosk starts as a route here; splits into apps/kiosk in Phase 2)
├── packages/
│   ├── db/            # SQL migrations, generated types, seed data
│   ├── core/          # domain engines (pathway, workflow, scheduling)
│   └── providers/     # payment/sms/email interfaces + implementations
└── supabase/
    ├── migrations/
    └── functions/     # edge functions: webhooks, reminders, workflow-runner
```

## Architecture — the parts that require reading multiple files

### Multi-tenancy (touches every table)
- **One shared Postgres DB.** Every tenant-owned table carries `church_id UUID NOT NULL REFERENCES churches(id)`.
- **RLS on every table**, keyed on `church_id = auth.jwt() ->> 'church_id'`. The `church_id` claim is injected via a Supabase custom access token hook based on the user's *active* membership.
- A user can belong to **multiple churches**; the active one lives in the JWT claim and is switchable in the UI.
- Roles per church: `owner`, `admin`, `staff`, `group_leader`, `volunteer`, `member`, enforced in RLS policies plus a `permissions` JSONB for fine-grained module access.

### Core engines (`packages/core`) — pure domain logic, unit-tested with Vitest
1. **Pathway Engine** — computes a person's discipleship stage from milestone records; recomputes funnel metrics nightly.
2. **Workflow Engine** — `workflows` rows define a `trigger_type` (person_created, tag_added, event_registered, first_visit, gift_received, milestone_reached, date_based) + JSONB conditions + ordered `workflow_steps` (create_task, send_sms, send_email, add_tag, add_to_group, wait_days). A `pg_cron` runner processes `workflow_runs` every 5 minutes.
3. **Scheduling Engine** — volunteer conflict detection (same person, overlapping service times, or blockout dates).
4. **Offline Check-in Sync** — kiosk queues check-ins in IndexedDB and syncs via an idempotent `checkin-sync` edge function; client-generated UUIDs (`checkins.client_uuid UNIQUE`) prevent duplicates.

### Provider abstraction (hard rule)
Never call a vendor SDK directly from app code. Everything goes through `PaymentProvider` / `SmsProvider` / `EmailProvider` in `packages/providers`. This is what makes the "email now, SMS later" and "manual giving now, PayMongo later" transitions schema-free.

## Data Model Conventions

- All tables: `id UUID PK DEFAULT gen_random_uuid()`, `church_id` (except global tables), `created_at`, `updated_at`, RLS enabled. Soft-delete via `archived_at` where noted in the spec.
- **All money in centavos** (`BIGINT`), currency `PHP`. Default timezone `Asia/Manila`.
- Phone numbers normalized to `+63` format.
- Full schema (People, Groups/Attendance, Discipleship, Check-in, Events, Volunteers/Worship, Giving, Communication, Workflows/Media, Billing) is in `spec.md` §5 — treat it as the source of truth for column names.

## Locked Decisions (do not relitigate)

1. **Build order:** Admin dashboard first; member-facing PWA deferred to Phase 4.
2. **Not yet business-registered.** Therefore PayMongo/Xendit onboarding and SMS sender-ID are **blocked**:
   - Giving ships the **manual verification flow first** (donor uploads GCash/bank-transfer proof → admin confirms → donation recorded). Gateway checkout is added later behind the existing `PaymentProvider` interface with **zero schema changes** (`method='gcash'`, `source='online'` already exist).
   - Communication ships **email first** (Resend); SMS activates once sender ID is approved.
3. **English only at launch**, but keep all UI strings in a central dictionary file so Tagalog/Cebuano can be added later without refactoring. This is locked.
4. **The People module is free forever** (acquisition engine), and the platform **never takes a cut of tithes/offerings** beyond payment-gateway pass-through fees — revenue comes from subscriptions, SMS credits, and an optional donor-covers-fees toggle. Don't design features that violate this.

## Working Agreements

- Work **phase by phase** (see `spec.md` §7). Each checklist item = one PR-sized change bundling **migration + RLS policy + TS types regeneration + UI + test**.
- **Every new table** ships with a migration, an RLS policy, regenerated TS types, and a **cross-tenant isolation test** asserting one church cannot read another's rows.
- Feature-flag each module against `churches.plan` (`free`/`essentials`/`growth`/`unlimited`) for tier gating.
- The seed script creates a demo church ("Grace Fellowship Olongapo") with 60 people, 6 groups, 1 pathway, 2 events, 1 service plan — so every feature is instantly demoable.

## Testing

- **Vitest** for core engines (pathway, workflow, scheduling conflicts).
- **Playwright** smoke tests for auth, people CRUD, check-in, and giving checkout.
- Cross-tenant RLS isolation tests are mandatory per table (see Working Agreements).

## Non-Functional Guardrails

- Webhook signature verification on all inbound webhooks; rate-limit public endpoints; audit-log sensitive actions (giving edits, exports, deletions).
- Paginate everything; dashboard aggregates via materialized views refreshed nightly.
- Kiosk check-in must fully function with zero connectivity and sync idempotently.
- Data Privacy Act of 2012: consent capture on member forms, plus data export & delete tooling.

## Commands

Run from the repo root (npm workspaces). **Environment gotchas on this machine:** fresh PowerShell sessions don't see `node`/`npm` — prepend `$env:Path = [System.Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path","User")`. Anything that fetches HTTPS from Node (Google Fonts at build time, shadcn registry, Supabase API) also needs `$env:NODE_OPTIONS="--use-system-ca"`. The Bash tool has no node at all.

- `npm run dev` — Next.js dev server (apps/web)
- `npm run build` — production build (needs `NODE_OPTIONS=--use-system-ca` for the Google Fonts fetch)
- `npm run lint` — ESLint over apps/web
- `npm run test -w @faithflow/core` — Vitest unit tests for domain logic
- `npm run test -w @faithflow/db` — cross-tenant RLS isolation tests; **skip automatically** unless `SUPABASE_URL`/`SUPABASE_ANON_KEY`/`SUPABASE_SERVICE_ROLE_KEY` are set (e.g. in `packages/db/.env`)
- Single Vitest test: `npx vitest run src/tenancy.test.ts -t "name"` from the package dir
- `npx shadcn@latest add <component>` — from `apps/web`; project uses the **Base UI** (base-nova) preset, so components use `render` props, not `asChild`
- Seed: `npx tsx packages/db/src/seed.ts` (needs `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY`)

`create-next-app` fails with a bogus "path is not writable" error when run with a cwd above the target on this drive — run it from the immediate parent directory.

## Post-scaffold Notes (things not obvious from the spec)

- **Next 16**: request interception lives in `src/proxy.ts` (exported function `proxy`), NOT `middleware.ts`. `cookies()`/`headers()`/`searchParams` are async. Read `node_modules/next/dist/docs/` before using unfamiliar APIs.
- **Active church claim flow**: `church_memberships.is_active` (partial unique index per user) → `custom_access_token_hook` injects `church_id`/`church_role` JWT claims → `public.current_church_id()`/`is_church_admin()` helpers drive every RLS policy. Church creation and switching go through security-definer RPCs (`create_church`, `set_active_church`); after either, the client must `refreshSession()` for new claims to take effect. The hook must be registered manually in Supabase (Auth → Hooks → Custom Access Token) — it is not part of the migration.
- **RLS recursion rule**: policies on `church_memberships` must use JWT-claim helpers (not subqueries into `church_memberships` itself) to avoid infinite recursion.
- **UI strings**: every user-facing string goes in `apps/web/src/lib/i18n/index.ts` (`t.*`) — never hardcode copy in components (locked decision 3).
- **Auth/route guards**: `requireUser` / `requireChurch` / `requireRole` in `apps/web/src/lib/auth.ts`; `requireChurch` redirects to `/onboarding` when the user has no active membership.
- `packages/db/src/database.types.ts` is hand-authored until a live project exists; regenerate via Supabase type-gen after applying migrations and keep the RPC `Functions` entries.

## Known gap: RLS isolation tests have never run

`packages/db/tests/rls-isolation.test.ts` skips silently when SUPABASE_URL,
SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY are absent. CI runs
`@faithflow/core` only (29 unit tests). A green CI badge does NOT mean tenant
isolation is verified. It has never been verified.

Blocked on: a dedicated Supabase test project. Free-tier slot deliberately
reserved for deployment work instead. Decided 2026-08-06.

LAUNCH BLOCKER - protocol S17 lists unverified tenant isolation as a production
stop condition. Before onboarding any real congregation:

1. Create a separate `faithflow-test` Supabase project (never the production one).
2. Port the `tests/db-guard.ts` pattern from FreshOps so the suite refuses to run
   when the test URL resolves to the same project as the app.
3. Add SUPABASE_URL / SUPABASE_ANON_KEY / SUPABASE_SERVICE_ROLE_KEY as GitHub
   secrets.
4. Extend `.github/workflows/ci.yml` with a job running `-w @faithflow/db`.
5. Confirm the suite actually RUNS - a skipped suite reporting success is the
   failure mode this note exists to prevent.
