-- ============================================================
-- 0011 Communication v1 (spec §5.9, locked decision 2): email
-- broadcasts, templates, delivery log. SMS tables ship now but
-- activate once the sender ID is approved.
-- ============================================================

create table public.message_templates (
  id         uuid primary key default gen_random_uuid(),
  church_id  uuid not null references public.churches(id) on delete cascade,
  name       text not null,
  channel    text not null default 'email' check (channel in ('email','sms')),
  subject    text,
  body       text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (church_id, name)
);

create trigger message_templates_updated_at
  before update on public.message_templates
  for each row execute function public.set_updated_at();

create table public.broadcasts (
  id           uuid primary key default gen_random_uuid(),
  church_id    uuid not null references public.churches(id) on delete cascade,
  channel      text not null default 'email' check (channel in ('email','sms')),
  subject      text,
  body         text not null,
  audience     jsonb not null default '{}',   -- {"statuses":[...],"tag_ids":[...]}
  scheduled_at timestamptz,
  sent_at      timestamptz,
  stats        jsonb not null default '{}',   -- {"sent":n,"failed":n,"skipped":n}
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index broadcasts_church_idx on public.broadcasts (church_id, created_at desc);

create trigger broadcasts_updated_at
  before update on public.broadcasts
  for each row execute function public.set_updated_at();

create table public.message_log (
  id           uuid primary key default gen_random_uuid(),
  church_id    uuid not null references public.churches(id) on delete cascade,
  broadcast_id uuid references public.broadcasts(id) on delete set null,
  person_id    uuid references public.people(id) on delete set null,
  channel      text not null default 'email' check (channel in ('email','sms')),
  to_address   text not null,
  body         text,
  direction    text not null default 'outbound' check (direction in ('outbound','inbound')),
  status       text not null,                  -- sent | failed | skipped_no_provider
  provider_ref text,
  cost_credits int not null default 0,
  sent_at      timestamptz not null default now()
);

create index message_log_church_idx on public.message_log (church_id, sent_at desc);
create index message_log_broadcast_idx on public.message_log (broadcast_id);

create table public.sms_credit_ledger (
  id            uuid primary key default gen_random_uuid(),
  church_id     uuid not null references public.churches(id) on delete cascade,
  delta         int not null,
  reason        text not null,
  ref           text,
  balance_after int not null,
  created_at    timestamptz not null default now()
);

create index sms_credit_ledger_church_idx on public.sms_credit_ledger (church_id, created_at desc);

-- ---------- RLS (staff) ----------

alter table public.message_templates enable row level security;
alter table public.broadcasts enable row level security;
alter table public.message_log enable row level security;
alter table public.sms_credit_ledger enable row level security;

create policy message_templates_staff_all on public.message_templates
  for all to authenticated
  using (church_id = public.current_church_id() and public.is_church_staff())
  with check (church_id = public.current_church_id() and public.is_church_staff());

create policy broadcasts_staff_all on public.broadcasts
  for all to authenticated
  using (church_id = public.current_church_id() and public.is_church_staff())
  with check (church_id = public.current_church_id() and public.is_church_staff());

create policy message_log_staff_select on public.message_log
  for select to authenticated
  using (church_id = public.current_church_id() and public.is_church_staff());

create policy message_log_staff_insert on public.message_log
  for insert to authenticated
  with check (church_id = public.current_church_id() and public.is_church_staff());

create policy sms_credit_ledger_select on public.sms_credit_ledger
  for select to authenticated
  using (church_id = public.current_church_id() and public.is_church_staff());
