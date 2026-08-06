# FaithFlow — All-in-One Church Management & Discipleship Platform
## Claude Code Build Specification (spec.md)

> **Mission:** Help Filipino churches and believers grow in discipleship while sustaining the mission through ethical monetization.
> **Positioning:** "Planning Center + Disciple.Tools + Subsplash — built for the Philippines, priced for the Philippines."

---

## 1. Product Vision

A **multi-tenant SaaS** platform where any church can sign up, get a workspace, and manage its entire ministry life: people, groups, discipleship pathways, events, volunteers, check-in, giving (GCash/Maya/cards), communication (SMS/email), worship planning, and automation — with a member-facing app (like Planning Center's "Church Center").

**Differentiators vs. the 9 reference apps:**
1. **Discipleship-first data model** (from Disciple.Tools): track seekers → believers → disciples → disciple-makers, mentoring relationships, baptisms, and generational multiplication — not just attendance.
2. **Philippine-native payments & messaging:** GCash, Maya, GrabPay, bank transfer via PayMongo/Xendit; SMS-first communication (SMS penetration >> email in PH).
3. **Modular pricing** (from Planning Center): free core People module; churches subscribe only to what they need.
4. **Offline-tolerant check-in** (rural PH connectivity): PWA with local queue + sync.
5. **Workflows/automations** (from Breeze, ChurchTrac, Rock RMS): "new visitor → auto follow-up task → SMS after 3 days."

---

## 2. Feature Synthesis from Reference Apps

| Module | Borrowed From | Best-in-class Ideas to Copy & Improve |
|---|---|---|
| **People/Members** | Planning Center People (free tier), Breeze, Realm | Profiles, households, custom fields, tags, notes, timeline of engagement, duplicate merge |
| **Groups** | Planning Center Groups, ChMeetings, ChurchTeams | Small groups, attendance per meeting, group leader dashboard, group chat/announcements, health metrics |
| **Discipleship** | Disciple.Tools, ChurchTeams | Pathways/benchmarks (seeker → baptized → in group → serving → leading), mentor–mentee links, coaching notes, generational tree of who discipled whom |
| **Check-in** | Planning Center Check-Ins, Breeze | Kids security codes + label printing, self check-in kiosk (QR), volunteer check-in, offline mode |
| **Events & Registration** | Realm, ChMeetings, Subsplash | Registration forms, paid/free tickets, capacity, waitlist, auto reminders (SMS/email), post-event follow-up workflow |
| **Volunteers/Serving** | Planning Center Services, ChurchTeams | Teams & positions, scheduling with conflict detection, blockout dates, accept/decline via SMS link, auto-reminders |
| **Worship Planning** | Planning Center Services, ChurchTrac | Service plans, song library w/ keys & CCLI number, set lists, rehearsal files, team assignments per service |
| **Giving** | Subsplash Giving, Realm, ChurchTrac | Online giving (GCash/Maya/card), recurring gifts, funds/designations, pledge campaigns, cash/check batch entry, annual statements (BIR-friendly), giver portal |
| **Communication** | ChurchTeams (texting), Breeze | Bulk SMS + email, templates, 2-way SMS inbox, segmented sends by tag/group, delivery reports |
| **Workflows/Automation** | Rock RMS, ChurchTrac, Breeze | Trigger → condition → action engine; follow-up task queues; assignment to staff/leaders |
| **Media & App Presence** | Subsplash | Sermon library (YouTube/Facebook embed), livestream link hub, church public mini-site, branded member app (PWA) |
| **Admin/Reports** | Rock RMS, Realm | Dashboards: attendance trends, giving trends, discipleship funnel, group health, volunteer engagement |

---

## 3. Tech Stack (opinionated — optimized for solo founder + Claude Code)

| Layer | Choice | Why |
|---|---|---|
| Frontend | **Next.js 14+ (App Router) + TypeScript + Tailwind + shadcn/ui** | Fast to build with Claude Code, SSR for public pages, PWA-capable |
| Backend/DB | **Supabase** (Postgres + Auth + RLS + Storage + Edge Functions + Realtime) | Multi-tenancy via Row Level Security, generous free tier, you already use it |
| Hosting | **Vercel** | Zero-ops, preview deployments |
| Payments | **PayMongo** (primary: GCash, Maya, GrabPay, cards, QRPh) — abstract behind a `PaymentProvider` interface so **Xendit** can be swapped in | PH-native, easy API |
| SMS | **Semaphore** or **Movider** (PH SMS gateways) behind a `SmsProvider` interface | Cheap PH rates (~₱0.50/SMS) |
| Email | **Resend** | Simple API, free tier |
| Label printing (check-in) | Browser print → Brother QL / thermal via 62mm PDF template | No native driver needed |
| Mobile | **PWA first** (installable, offline check-in queue); native wrapper (Capacitor) later | One codebase |
| Background jobs | Supabase Edge Functions + `pg_cron` (reminders, statement generation, workflow ticks) | No extra infra |

**Monorepo layout:**
```
faithflow/
├── apps/
│   ├── web/            # Next.js — admin dashboard + member portal + public pages
│   └── kiosk/          # (Phase 2) check-in kiosk PWA (can start as route in web)
├── packages/
│   ├── db/             # SQL migrations, generated types, seed data
│   ├── core/           # shared domain logic (pathway engine, workflow engine)
│   └── providers/      # payment, sms, email provider interfaces + implementations
├── supabase/
│   ├── migrations/
│   └── functions/      # edge functions: webhooks, reminders, workflow-runner
└── spec.md
```

---

## 4. Architecture

### 4.1 Multi-Tenancy Model
- **One shared Postgres database**, every tenant-owned table carries `church_id UUID NOT NULL`.
- **Row Level Security (RLS)** on every table: `church_id = auth.jwt() ->> 'church_id'` (claim injected via Supabase custom access token hook based on the user's active membership).
- A user can belong to **multiple churches** (e.g., a consultant or network leader) — active church stored in JWT claim, switchable in UI.
- **Roles per church:** `owner`, `admin`, `staff`, `group_leader`, `volunteer`, `member`. Permissions enforced in RLS policies + a `permissions` JSONB on role for fine-grained module access.

### 4.2 High-Level Diagram
```
[Member PWA / Admin Dashboard / Public Church Page / Check-in Kiosk]
                    │  (Next.js on Vercel)
                    ▼
        [Supabase Auth + PostgREST + RLS Postgres]
                    │
   ┌────────────────┼──────────────────────┐
   ▼                ▼                      ▼
[Edge Functions] [pg_cron jobs]      [Storage: photos,
 - paymongo-webhook - reminder-sender   rehearsal files,
 - sms-webhook      - workflow-runner   sermon assets]
 - checkin-sync     - statement-gen
                    │
                    ▼
     [PayMongo]  [Semaphore SMS]  [Resend Email]
```

### 4.3 Key Engines (in `packages/core`)
1. **Pathway Engine** — evaluates a person's discipleship stage from milestone records; recomputes funnel metrics nightly.
2. **Workflow Engine** — rows in `workflows` define `trigger_type` (person_created, tag_added, event_registered, first_visit, gift_received, milestone_reached, date_based), optional conditions (JSONB), and ordered `workflow_steps` (create_task, send_sms, send_email, add_tag, add_to_group, wait_days). A `pg_cron` runner processes `workflow_runs` every 5 minutes.
3. **Scheduling Engine** — volunteer conflict detection: same person, overlapping service times, or blockout dates.
4. **Offline Check-in Sync** — kiosk queues check-ins in IndexedDB, syncs via idempotent `checkin-sync` edge function (client-generated UUIDs prevent duplicates).

---

## 5. Database Schema (Postgres / Supabase)

> Conventions: all tables have `id UUID PK DEFAULT gen_random_uuid()`, `church_id UUID NOT NULL REFERENCES churches(id)` (except global tables), `created_at`, `updated_at`. RLS enabled on all. Soft-delete via `archived_at` where noted.

### 5.1 Tenancy & Auth
```sql
churches (
  id, name, slug UNIQUE, logo_url, address, city, province,
  timezone DEFAULT 'Asia/Manila', locale DEFAULT 'en-PH',
  plan TEXT DEFAULT 'free',              -- free|essentials|growth|unlimited
  plan_limits JSONB,                     -- {people: 150, sms_credits: 0, ...}
  settings JSONB, created_at, updated_at
)

church_memberships (
  id, church_id, user_id REFERENCES auth.users,
  role TEXT CHECK (role IN ('owner','admin','staff','group_leader','volunteer','member')),
  permissions JSONB DEFAULT '{}',        -- module overrides
  person_id UUID NULL,                   -- link login → people record
  UNIQUE (church_id, user_id)
)
```

### 5.2 People Module (free core)
```sql
households (id, church_id, name, address, city, province)

people (
  id, church_id, household_id NULL,
  first_name, last_name, nickname, gender, birthdate,
  email, phone,                          -- phone normalized +63 format
  photo_url, marital_status, occupation,
  member_status TEXT,                    -- visitor|regular|member|inactive
  household_role TEXT,                   -- head|spouse|child|other
  custom_fields JSONB DEFAULT '{}',
  first_visit_date DATE, joined_date DATE,
  archived_at TIMESTAMPTZ NULL
)
-- indexes: (church_id, last_name), (church_id, phone), (church_id, member_status)

tags (id, church_id, name, color, UNIQUE(church_id, name))
person_tags (person_id, tag_id, PRIMARY KEY(person_id, tag_id))

notes (
  id, church_id, person_id, author_id,
  body TEXT, visibility TEXT DEFAULT 'staff',  -- staff|leaders|private
  category TEXT                                 -- pastoral|prayer|follow_up|general
)

custom_field_defs (id, church_id, key, label, type, options JSONB, module TEXT)
```

### 5.3 Groups & Attendance
```sql
groups (
  id, church_id, name, description, type,       -- small_group|ministry|class|team
  meeting_day TEXT, meeting_time TIME, location,
  leader_person_id, capacity INT NULL, is_open BOOLEAN,
  parent_group_id NULL,                          -- hierarchy (networks → groups)
  archived_at
)

group_members (
  id, church_id, group_id, person_id,
  role TEXT DEFAULT 'member',                    -- leader|apprentice|member
  joined_at, left_at NULL,
  UNIQUE (group_id, person_id)
)

group_meetings (id, church_id, group_id, held_at TIMESTAMPTZ, notes, prayer_requests TEXT)

attendance (
  id, church_id, person_id,
  context_type TEXT,                             -- group_meeting|event|service|checkin_session
  context_id UUID, attended_at TIMESTAMPTZ,
  UNIQUE (person_id, context_type, context_id)
)
```

### 5.4 Discipleship (the differentiator)
```sql
pathways (id, church_id, name, description, is_default BOOLEAN)
pathway_stages (id, church_id, pathway_id, name, sort_order, criteria JSONB)
-- e.g. Seeker → New Believer → Baptized → In a Group → Serving → Leading → Multiplying

milestone_defs (id, church_id, key, label, icon)   -- baptism, salvation, child_dedication, ...
person_milestones (
  id, church_id, person_id, milestone_def_id,
  achieved_on DATE, notes, recorded_by
)

person_pathway_progress (
  id, church_id, person_id, pathway_id, current_stage_id,
  entered_stage_at, UNIQUE (person_id, pathway_id)
)

discipleship_relationships (
  id, church_id, discipler_id REFERENCES people, disciple_id REFERENCES people,
  type TEXT DEFAULT 'mentoring',                  -- mentoring|coaching
  started_at, ended_at NULL,
  UNIQUE (discipler_id, disciple_id, type)
)
-- generational multiplication = recursive CTE over this table

follow_up_tasks (
  id, church_id, person_id NULL, assigned_to,     -- membership or person
  title, details, due_date, status TEXT DEFAULT 'open',  -- open|done|snoozed
  source TEXT,                                    -- manual|workflow|first_visit
  workflow_run_id NULL, completed_at NULL
)
```

### 5.5 Check-in
```sql
checkin_sessions (
  id, church_id, name, starts_at, ends_at,
  event_id NULL, service_id NULL,
  security_codes BOOLEAN DEFAULT true             -- kids mode
)

checkins (
  id, church_id, session_id, person_id,
  checked_in_at, checked_out_at NULL,
  security_code TEXT NULL,                        -- e.g. 'K-4821' printed on labels
  guardian_person_id NULL,                        -- who can pick up
  station TEXT, client_uuid UUID UNIQUE           -- idempotency for offline sync
)
```

### 5.6 Events & Registration
```sql
events (
  id, church_id, title, description, location,
  starts_at, ends_at, capacity INT NULL,
  visibility TEXT DEFAULT 'public',               -- public|members|private
  registration_open BOOLEAN, price_cents INT DEFAULT 0, currency 'PHP',
  form_schema JSONB,                              -- custom registration questions
  reminder_config JSONB                           -- e.g. [{days_before:3, channel:'sms'}]
)

event_registrations (
  id, church_id, event_id, person_id NULL,
  guest_name, guest_phone, guest_email,           -- allow non-member registration
  answers JSONB, quantity INT DEFAULT 1,
  status TEXT DEFAULT 'confirmed',                -- confirmed|waitlist|cancelled
  payment_id NULL, checked_in BOOLEAN DEFAULT false
)
```

### 5.7 Volunteers & Worship Planning
```sql
teams (id, church_id, name, ministry_area)        -- Worship, Ushers, Kids, Tech
team_positions (id, church_id, team_id, name)     -- Drummer, Vocalist, Greeter

services (id, church_id, title, service_date, service_time, series, notes)

service_plan_items (
  id, church_id, service_id, sort_order,
  type TEXT,                                      -- song|announcement|message|prayer|custom
  title, duration_seconds, song_id NULL, notes
)

songs (id, church_id, title, artist, default_key, ccli_number, bpm, lyrics, attachments JSONB)

volunteer_assignments (
  id, church_id, service_id NULL, event_id NULL,
  team_id, position_id, person_id,
  status TEXT DEFAULT 'pending',                  -- pending|accepted|declined
  responded_at, reminder_sent_at,
  respond_token TEXT UNIQUE                       -- for one-tap SMS accept/decline link
)

blockout_dates (id, church_id, person_id, starts_on, ends_on, reason)
```

### 5.8 Giving
```sql
funds (id, church_id, name, is_default BOOLEAN, is_active BOOLEAN)  -- General, Missions, Building

donations (
  id, church_id, person_id NULL,                  -- NULL = anonymous
  fund_id, amount_cents BIGINT, currency 'PHP',
  method TEXT,                                    -- gcash|maya|card|grabpay|qrph|cash|check|bank
  source TEXT,                                    -- online|batch|recurring
  provider TEXT NULL, provider_ref TEXT NULL,     -- paymongo payment id
  status TEXT DEFAULT 'succeeded',                -- pending|succeeded|failed|refunded
  batch_id NULL, given_at TIMESTAMPTZ, note TEXT
)

recurring_gifts (
  id, church_id, person_id, fund_id, amount_cents,
  interval TEXT,                                  -- weekly|monthly
  provider_subscription_ref, status, next_charge_at
)

pledge_campaigns (id, church_id, name, goal_cents, starts_on, ends_on)
pledges (id, church_id, campaign_id, person_id, amount_cents)

donation_batches (id, church_id, name, batch_date, entered_by, total_cents)  -- Sunday cash/check counting

giving_statements (id, church_id, person_id, year INT, pdf_url, generated_at)
```

### 5.9 Communication
```sql
message_templates (id, church_id, name, channel, subject NULL, body)

broadcasts (
  id, church_id, channel TEXT,                    -- sms|email
  subject NULL, body,
  audience JSONB,                                 -- {tags:[], groups:[], statuses:[]}
  scheduled_at NULL, sent_at NULL,
  stats JSONB                                     -- {sent, delivered, failed}
)

message_log (
  id, church_id, broadcast_id NULL, person_id NULL,
  channel, to_address, body, direction TEXT DEFAULT 'outbound',
  status, provider_ref, cost_credits INT DEFAULT 1, sent_at
)

sms_credit_ledger (id, church_id, delta INT, reason TEXT, ref TEXT, balance_after INT)
```

### 5.10 Workflows & Media
```sql
workflows (id, church_id, name, trigger_type, trigger_config JSONB, conditions JSONB, is_active)
workflow_steps (id, church_id, workflow_id, sort_order, action_type, action_config JSONB, wait_days INT DEFAULT 0)
workflow_runs (id, church_id, workflow_id, person_id, current_step, status, next_run_at)

sermons (id, church_id, title, speaker, preached_on, series, video_url, audio_url, passage, description)
church_pages (id, church_id, slug, is_published, theme JSONB, sections JSONB)  -- public mini-site
```

### 5.11 Billing (platform revenue)
```sql
subscriptions (id, church_id, plan, status, provider_ref, current_period_end, amount_cents)
platform_invoices (id, church_id, amount_cents, status, paid_at, provider_ref)
```

---

## 6. Monetization & Pricing (Philippine Setup)

### 6.1 Principles
- **People module is 100% free forever** (copied from Planning Center) — this is the acquisition engine and serves the mission for small barangay churches.
- Price in **PHP**, anchored to church size (active people count), not per-user — churches hate per-seat pricing.
- **Never take a cut of tithes/offerings beyond pass-through fees** — trust is everything. Revenue comes from subscriptions + SMS credits + optional convenience fee the *giver* can choose to cover.

### 6.2 Suggested Tiers
| Plan | Price (₱/month) | Limits / Modules |
|---|---|---|
| **Free** | ₱0 | Up to 150 people; People, Groups, basic Attendance, 1 pathway, public church page |
| **Essentials** | ₱499 | Up to 500 people; + Check-in, Events/Registration, Volunteers, Follow-up tasks |
| **Growth** | ₱1,499 | Up to 2,000 people; + Giving, Workflows/Automations, Worship Planning, 2-way SMS inbox, reports |
| **Unlimited** | ₱2,999 | Unlimited people; + multi-campus, API access, branded PWA, priority support |
| Annual | 2 months free | Standard SaaS lever |

### 6.3 Additional Revenue Streams
1. **SMS credits** — sell at ~₱0.80/SMS (cost ~₱0.50 via Semaphore) in prepaid packs (₱500 / ₱1,000 / ₱5,000). Recurring, high-margin, and usage-based.
2. **Online giving pass-through** — PayMongo charges ~2.0–2.5% (GCash) / 3.5% + ₱15 (cards). Offer "donor covers fees" toggle (most donors say yes). Optionally add a transparent 0.5–1% platform fee on **Free plan only**, waived on paid plans — incentivizes upgrading.
4. **Setup/migration service** — ₱3,000–10,000 one-time to migrate from Excel/other ChMS (great early revenue + onboarding quality).
5. **Denomination/network deals** — bulk pricing for church networks (e.g., 50 churches), billed centrally.
6. **Branded native app add-on** (later, Subsplash model) — ₱1,500/mo for white-label app store presence.

### 6.4 PH-Specific Notes
- Register with **BIR**; giving statements should be exportable for churches' own compliance.
- Support **manual bank-transfer/GCash-P2P verification flow** (screenshot upload + admin confirm) for churches not ready for payment gateways — a huge real-world need.
- SMS sender ID registration required (PH telco rules) — build sender-ID onboarding into church settings.
- Data Privacy Act of 2012 compliance: consent capture on member forms, data export & delete tooling.

---

## 7. Build Phases (Claude Code roadmap)

### Phase 0 — Foundation (Week 1)
- [ ] Monorepo scaffold (Next.js + Supabase + Tailwind + shadcn/ui)
- [ ] Supabase project, migrations pipeline, generated TS types
- [ ] Auth: email/password + magic link; church creation onboarding wizard
- [ ] Multi-tenancy: `churches`, `church_memberships`, RLS policies, custom JWT claim hook, church switcher
- [ ] Role-based route guards + app shell (sidebar nav per module)

### Phase 1 — Free Core (Weeks 2–3)
- [ ] People CRUD, households, tags, notes, custom fields, search, duplicate detection, CSV import/export
- [ ] Groups + members + meetings + attendance entry (leader-friendly mobile view)
- [ ] Discipleship: default pathway, milestones, progress view, discipleship relationships + generational tree view (recursive CTE + tree UI)
- [ ] Follow-up tasks inbox
- [ ] Public church mini-page (`/c/[slug]`)

### Phase 2 — Essentials Tier (Weeks 4–5)
- [ ] Events + registration forms + public registration page + capacity/waitlist
- [ ] Reminder scheduler (pg_cron → edge function → email now; SMS channel auto-enabled once sender ID approved)
- [ ] Check-in sessions, kiosk mode PWA (QR self check-in), kids security codes, 62mm label PDF, offline queue + sync
- [ ] Volunteers: teams, positions, assignments, blockouts, one-tap SMS accept/decline

### Phase 3 — Growth Tier (Weeks 6–8)
- [ ] Giving v1 (no gateway needed): funds, batch cash/check entry, manual GCash/bank-transfer verification flow (proof upload → admin confirm), annual statement PDF generation
- [ ] Giving v2 (after business registration): PayMongo checkout (GCash/Maya/card/QRPh), webhooks, recurring gifts
- [ ] Communication v1: email broadcasts (Resend), templates, delivery logs
- [ ] Communication v2 (after sender ID approval): SMS broadcasts, credit ledger + top-up purchase, 2-way SMS inbox
- [ ] Workflow engine + runner + 5 prebuilt templates (First-Time Visitor Follow-up, New Believer Pathway, Missed 3 Sundays, Event Follow-up, Birthday Greeting)
- [ ] Worship planning: services, plan items, song library, team scheduling integration
- [ ] Dashboards: attendance trends, giving trends, discipleship funnel, group health

### Phase 4 — Platform Revenue (Weeks 9–10)
- [ ] Plans & billing: plan limit enforcement middleware + upgrade prompts now; PayMongo subscription checkout once gateway account is live (manual invoicing/GCash in the interim)
- [ ] Sermons/media library + livestream link hub
- [ ] Member portal PWA: my profile, my groups, my giving history, event signup, volunteer responses
- [ ] Admin analytics for you (platform owner): MRR, churches, activation funnel

---

## 8. Non-Functional Requirements
- **Security:** RLS on every table (write tests that assert cross-tenant isolation); webhook signature verification; rate limiting on public endpoints; audit log for sensitive actions (giving edits, exports, deletions).
- **Performance:** paginate everything; indexes listed in schema; dashboard aggregates via materialized views refreshed nightly.
- **Offline:** kiosk check-in must function with zero connectivity and sync idempotently.
- **Localization:** English-only launch (locked); all strings in a central dictionary so Tagalog/Cebuano can be added later. All money in centavos (BIGINT), `Asia/Manila` default timezone.
- **Testing:** Vitest for core engines (pathway, workflow, scheduling conflicts); Playwright smoke tests for auth, people CRUD, check-in, giving checkout.
- **Provider abstraction:** `PaymentProvider`, `SmsProvider`, `EmailProvider` interfaces — never call vendor SDKs directly from app code.

## 9. Claude Code Working Agreements
- Work phase by phase; each checklist item = one PR-sized change with migration + UI + test.
- Every new table ships with: migration, RLS policy, TS types regeneration, and a cross-tenant isolation test.
- Seed script creates a demo church ("Grace Fellowship Olongapo") with 60 people, 6 groups, 1 pathway, 2 events, 1 service plan — so every feature is instantly demoable.
- Use feature flags per module tied to `churches.plan` for tier gating.

## 10. Locked Decisions
1. **Build order:** Admin dashboard first. Member-facing PWA deferred to Phase 4.
2. **Business registration:** Not yet registered. Therefore:
   - PayMongo/Xendit onboarding and SMS sender ID are **blocked** until DTI + BIR registration is complete.
   - Phase 3 giving ships the **manual verification flow first** (donor uploads GCash/bank-transfer proof → admin confirms → donation recorded). Gateway checkout is added later behind the existing `PaymentProvider` interface with zero schema changes (`method='gcash'`, `source='online'` already supported).
   - Communication ships **email first** (Resend needs no business docs); SMS activates once sender ID is approved.
3. **Language:** English only at launch. Still keep all UI strings in a central dictionary file so Tagalog can be added later without refactoring.

## 11. Founder To-Do (outside the codebase, start now — long lead times)
1. Register business name with **DTI** (sole proprietorship is the fastest path; OPC/corporation later if you take investment).
2. Get **BIR** registration + official receipts capability — required by PayMongo/Xendit KYB.
3. Once registered: apply for PayMongo account and Semaphore sender ID in parallel (both take days–weeks of review).
4. Draft a simple Privacy Policy + Terms (Data Privacy Act of 2012 compliance) before onboarding real churches.
