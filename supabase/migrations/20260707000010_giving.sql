-- ============================================================
-- 0010 Giving v1 (spec §5.8, locked decision 2): funds, donations
-- with manual proof verification, batches, pledges, statements,
-- audit log, and the private proof-upload storage bucket.
-- Gateway checkout (PayMongo) arrives later behind PaymentProvider
-- with zero schema changes.
-- ============================================================

create table public.funds (
  id         uuid primary key default gen_random_uuid(),
  church_id  uuid not null references public.churches(id) on delete cascade,
  name       text not null,
  is_default boolean not null default false,
  is_active  boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (church_id, name)
);

create unique index funds_one_default on public.funds (church_id) where is_default;

create trigger funds_updated_at
  before update on public.funds
  for each row execute function public.set_updated_at();

create table public.donation_batches (
  id          uuid primary key default gen_random_uuid(),
  church_id   uuid not null references public.churches(id) on delete cascade,
  name        text not null,
  batch_date  date not null default current_date,
  entered_by  uuid references auth.users(id) on delete set null,
  total_cents bigint not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create trigger donation_batches_updated_at
  before update on public.donation_batches
  for each row execute function public.set_updated_at();

create table public.donations (
  id            uuid primary key default gen_random_uuid(),
  church_id     uuid not null references public.churches(id) on delete cascade,
  person_id     uuid references public.people(id) on delete set null,  -- null = anonymous/guest
  donor_name    text,   -- for online guest donations pending person match
  donor_contact text,
  fund_id       uuid not null references public.funds(id) on delete restrict,
  amount_cents  bigint not null check (amount_cents > 0),
  currency      text not null default 'PHP',
  method        text not null
                check (method in ('gcash','maya','card','grabpay','qrph','cash','check','bank')),
  source        text not null default 'batch'
                check (source in ('online','batch','recurring')),
  provider      text,          -- 'manual' | 'paymongo' (later)
  provider_ref  text,
  proof_path    text,          -- storage path of the uploaded transfer screenshot
  status        text not null default 'succeeded'
                check (status in ('pending','succeeded','failed','refunded')),
  batch_id      uuid references public.donation_batches(id) on delete set null,
  given_at      timestamptz not null default now(),
  note          text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index donations_church_given_idx on public.donations (church_id, given_at desc);
create index donations_person_idx on public.donations (person_id, given_at desc);
create index donations_status_idx on public.donations (church_id, status);

create trigger donations_updated_at
  before update on public.donations
  for each row execute function public.set_updated_at();

create table public.recurring_gifts (
  id                        uuid primary key default gen_random_uuid(),
  church_id                 uuid not null references public.churches(id) on delete cascade,
  person_id                 uuid not null references public.people(id) on delete cascade,
  fund_id                   uuid not null references public.funds(id) on delete restrict,
  amount_cents              bigint not null check (amount_cents > 0),
  interval                  text not null check (interval in ('weekly','monthly')),
  provider_subscription_ref text,
  status                    text not null default 'active'
                            check (status in ('active','paused','cancelled')),
  next_charge_at            timestamptz,
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now()
);

create trigger recurring_gifts_updated_at
  before update on public.recurring_gifts
  for each row execute function public.set_updated_at();

create table public.pledge_campaigns (
  id         uuid primary key default gen_random_uuid(),
  church_id  uuid not null references public.churches(id) on delete cascade,
  name       text not null,
  goal_cents bigint not null check (goal_cents > 0),
  starts_on  date not null,
  ends_on    date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger pledge_campaigns_updated_at
  before update on public.pledge_campaigns
  for each row execute function public.set_updated_at();

create table public.pledges (
  id           uuid primary key default gen_random_uuid(),
  church_id    uuid not null references public.churches(id) on delete cascade,
  campaign_id  uuid not null references public.pledge_campaigns(id) on delete cascade,
  person_id    uuid not null references public.people(id) on delete cascade,
  amount_cents bigint not null check (amount_cents > 0),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (campaign_id, person_id)
);

create trigger pledges_updated_at
  before update on public.pledges
  for each row execute function public.set_updated_at();

create table public.giving_statements (
  id           uuid primary key default gen_random_uuid(),
  church_id    uuid not null references public.churches(id) on delete cascade,
  person_id    uuid not null references public.people(id) on delete cascade,
  year         int not null,
  pdf_url      text,
  generated_at timestamptz not null default now(),
  unique (person_id, year)
);

-- ---------- audit log (spec §8: giving edits, exports, deletions) ----------

create table public.audit_log (
  id            uuid primary key default gen_random_uuid(),
  church_id     uuid not null references public.churches(id) on delete cascade,
  actor_user_id uuid references auth.users(id) on delete set null,
  action        text not null,   -- e.g. donation.confirm, donation.edit, people.export
  entity        text not null,
  entity_id     uuid,
  details       jsonb not null default '{}',
  created_at    timestamptz not null default now()
);

create index audit_log_church_idx on public.audit_log (church_id, created_at desc);

-- ---------- RLS ----------

alter table public.funds enable row level security;
alter table public.donation_batches enable row level security;
alter table public.donations enable row level security;
alter table public.recurring_gifts enable row level security;
alter table public.pledge_campaigns enable row level security;
alter table public.pledges enable row level security;
alter table public.giving_statements enable row level security;
alter table public.audit_log enable row level security;

create policy funds_staff_all on public.funds
  for all to authenticated
  using (church_id = public.current_church_id() and public.is_church_staff())
  with check (church_id = public.current_church_id() and public.is_church_staff());

create policy donation_batches_staff_all on public.donation_batches
  for all to authenticated
  using (church_id = public.current_church_id() and public.is_church_staff())
  with check (church_id = public.current_church_id() and public.is_church_staff());

create policy donations_staff_all on public.donations
  for all to authenticated
  using (church_id = public.current_church_id() and public.is_church_staff())
  with check (church_id = public.current_church_id() and public.is_church_staff());

create policy recurring_gifts_staff_all on public.recurring_gifts
  for all to authenticated
  using (church_id = public.current_church_id() and public.is_church_staff())
  with check (church_id = public.current_church_id() and public.is_church_staff());

create policy pledge_campaigns_staff_all on public.pledge_campaigns
  for all to authenticated
  using (church_id = public.current_church_id() and public.is_church_staff())
  with check (church_id = public.current_church_id() and public.is_church_staff());

create policy pledges_staff_all on public.pledges
  for all to authenticated
  using (church_id = public.current_church_id() and public.is_church_staff())
  with check (church_id = public.current_church_id() and public.is_church_staff());

create policy giving_statements_staff_all on public.giving_statements
  for all to authenticated
  using (church_id = public.current_church_id() and public.is_church_staff())
  with check (church_id = public.current_church_id() and public.is_church_staff());

-- audit log: staff append, admins read, nobody updates/deletes.
create policy audit_log_insert on public.audit_log
  for insert to authenticated
  with check (church_id = public.current_church_id() and public.is_church_staff());

create policy audit_log_select on public.audit_log
  for select to authenticated
  using (church_id = public.current_church_id() and public.is_church_admin());

-- ---------- default fund for new churches ----------

create or replace function public.seed_church_defaults(p_church_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pathway_id uuid;
begin
  insert into public.milestone_defs (church_id, key, label, icon) values
    (p_church_id, 'salvation',        'Salvation',         'cross'),
    (p_church_id, 'baptism',          'Water Baptism',     'droplets'),
    (p_church_id, 'child_dedication', 'Child Dedication',  'baby'),
    (p_church_id, 'membership_class', 'Membership Class',  'graduation-cap'),
    (p_church_id, 'leadership_training', 'Leadership Training', 'award')
  on conflict (church_id, key) do nothing;

  if not exists (
    select 1 from public.pathways where church_id = p_church_id and is_default
  ) then
    insert into public.pathways (church_id, name, description, is_default)
    values (p_church_id, 'Discipleship Pathway',
            'Default journey from seeker to disciple-maker', true)
    returning id into v_pathway_id;

    insert into public.pathway_stages (church_id, pathway_id, name, sort_order, criteria) values
      (p_church_id, v_pathway_id, 'Seeker',        1, '{}'),
      (p_church_id, v_pathway_id, 'New Believer',  2, '{"milestones":["salvation"]}'),
      (p_church_id, v_pathway_id, 'Baptized',      3, '{"milestones":["salvation","baptism"]}'),
      (p_church_id, v_pathway_id, 'In a Group',    4, '{"milestones":["salvation","baptism"],"in_group":true}'),
      (p_church_id, v_pathway_id, 'Serving',       5, '{"milestones":["salvation","baptism"],"in_group":true,"serving":true}'),
      (p_church_id, v_pathway_id, 'Leading',       6, '{"milestones":["salvation","baptism","leadership_training"],"in_group":true,"serving":true}'),
      (p_church_id, v_pathway_id, 'Multiplying',   7, '{"milestones":["salvation","baptism","leadership_training"],"in_group":true,"serving":true,"making_disciples":true}');
  end if;

  if not exists (
    select 1 from public.funds where church_id = p_church_id
  ) then
    insert into public.funds (church_id, name, is_default) values
      (p_church_id, 'General Fund', true),
      (p_church_id, 'Missions', false),
      (p_church_id, 'Building Fund', false);
  end if;
end;
$$;

-- ---------- public giving RPC ----------

create or replace function public.get_public_funds(p_slug text)
returns table (id uuid, name text, is_default boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select f.id, f.name, f.is_default
  from public.funds f
  join public.churches c on c.id = f.church_id
  where c.slug = p_slug and f.is_active
  order by f.is_default desc, f.name
$$;

grant execute on function public.get_public_funds(text) to anon, authenticated;

-- ---------- proof-upload bucket (private) ----------

insert into storage.buckets (id, name, public)
values ('giving-proofs', 'giving-proofs', false)
on conflict (id) do nothing;

-- Staff can view their own church's proofs (path prefix = church_id).
-- Uploads happen server-side with the service role, so no insert policy.
create policy giving_proofs_staff_read on storage.objects
  for select to authenticated
  using (
    bucket_id = 'giving-proofs'
    and public.is_church_staff()
    and (storage.foldername(name))[1] = public.current_church_id()::text
  );
