-- ============================================================
-- 0015 Phase 4: platform billing (spec §5.11), sermons + church
-- pages (§5.10), and member-portal RLS (members see their own
-- records — profile, giving, groups, assignments, events).
-- ============================================================

-- ---------- platform billing ----------

create table public.subscriptions (
  id                 uuid primary key default gen_random_uuid(),
  church_id          uuid not null references public.churches(id) on delete cascade,
  plan               text not null check (plan in ('essentials','growth','unlimited')),
  status             text not null default 'active'
                     check (status in ('active','past_due','cancelled')),
  provider           text not null default 'manual',   -- manual invoicing until PayMongo
  provider_ref       text,
  amount_cents       bigint not null,
  current_period_end date,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create index subscriptions_church_idx on public.subscriptions (church_id);

create trigger subscriptions_updated_at
  before update on public.subscriptions
  for each row execute function public.set_updated_at();

create table public.platform_invoices (
  id           uuid primary key default gen_random_uuid(),
  church_id    uuid not null references public.churches(id) on delete cascade,
  amount_cents bigint not null,
  status       text not null default 'open' check (status in ('open','paid','void')),
  paid_at      timestamptz,
  provider_ref text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create trigger platform_invoices_updated_at
  before update on public.platform_invoices
  for each row execute function public.set_updated_at();

alter table public.subscriptions enable row level security;
alter table public.platform_invoices enable row level security;

-- churches see their own billing; writes happen platform-side (service role)
create policy subscriptions_admin_select on public.subscriptions
  for select to authenticated
  using (church_id = public.current_church_id() and public.is_church_admin());

create policy platform_invoices_admin_select on public.platform_invoices
  for select to authenticated
  using (church_id = public.current_church_id() and public.is_church_admin());

-- ---------- sermons & public mini-site ----------

create table public.sermons (
  id          uuid primary key default gen_random_uuid(),
  church_id   uuid not null references public.churches(id) on delete cascade,
  title       text not null,
  speaker     text,
  preached_on date not null default current_date,
  series      text,
  video_url   text,
  audio_url   text,
  passage     text,
  description text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index sermons_church_idx on public.sermons (church_id, preached_on desc);

create trigger sermons_updated_at
  before update on public.sermons
  for each row execute function public.set_updated_at();

create table public.church_pages (
  id           uuid primary key default gen_random_uuid(),
  church_id    uuid not null references public.churches(id) on delete cascade,
  slug         text not null,
  is_published boolean not null default true,
  theme        jsonb not null default '{}',
  sections     jsonb not null default '[]',
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (church_id, slug)
);

create trigger church_pages_updated_at
  before update on public.church_pages
  for each row execute function public.set_updated_at();

alter table public.sermons enable row level security;
alter table public.church_pages enable row level security;

create policy sermons_staff_all on public.sermons
  for all to authenticated
  using (church_id = public.current_church_id() and public.is_church_staff())
  with check (church_id = public.current_church_id() and public.is_church_staff());

create policy church_pages_staff_all on public.church_pages
  for all to authenticated
  using (church_id = public.current_church_id() and public.is_church_staff())
  with check (church_id = public.current_church_id() and public.is_church_staff());

-- public sermon feed for /c/[slug]/sermons
create or replace function public.get_public_sermons(p_slug text)
returns table (
  id uuid,
  title text,
  speaker text,
  preached_on date,
  series text,
  video_url text,
  passage text,
  description text
)
language sql
stable
security definer
set search_path = ''
as $$
  select s.id, s.title, s.speaker, s.preached_on, s.series,
         s.video_url, s.passage, s.description
  from public.sermons s
  join public.churches c on c.id = s.church_id
  where c.slug = p_slug
  order by s.preached_on desc
  limit 100
$$;

grant execute on function public.get_public_sermons(text) to anon, authenticated;

-- livestream link on the public page (stored in churches.settings)
create or replace function public.get_public_church_settings(p_slug text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(c.settings -> 'public', '{}'::jsonb)
  from public.churches c
  where c.slug = p_slug
$$;

grant execute on function public.get_public_church_settings(text) to anon, authenticated;

-- ---------- member portal RLS ----------
-- A member's person record is linked via church_memberships.person_id.

create or replace function public.my_person_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.person_id
  from public.church_memberships m
  where m.user_id = (select auth.uid())
    and m.church_id = public.current_church_id()
  limit 1
$$;

revoke execute on function public.my_person_id() from anon, public;
grant execute on function public.my_person_id() to authenticated;

-- own profile: read + update
create policy people_self_select on public.people
  for select to authenticated
  using (church_id = public.current_church_id() and id = public.my_person_id());

create policy people_self_update on public.people
  for update to authenticated
  using (church_id = public.current_church_id() and id = public.my_person_id())
  with check (church_id = public.current_church_id() and id = public.my_person_id());

-- own giving history (verified gifts only)
create policy donations_self_select on public.donations
  for select to authenticated
  using (
    church_id = public.current_church_id()
    and person_id = public.my_person_id()
    and status = 'succeeded'
  );

-- own group memberships + those groups
create policy group_members_self_select on public.group_members
  for select to authenticated
  using (church_id = public.current_church_id() and person_id = public.my_person_id());

create policy groups_member_select on public.groups
  for select to authenticated
  using (
    church_id = public.current_church_id()
    and exists (
      select 1 from public.group_members gm
      where gm.group_id = groups.id and gm.person_id = public.my_person_id()
    )
  );

-- own serving assignments: read + respond
create policy volunteer_assignments_self_select on public.volunteer_assignments
  for select to authenticated
  using (church_id = public.current_church_id() and person_id = public.my_person_id());

create policy volunteer_assignments_self_update on public.volunteer_assignments
  for update to authenticated
  using (church_id = public.current_church_id() and person_id = public.my_person_id())
  with check (church_id = public.current_church_id() and person_id = public.my_person_id());

-- members browse church events (public + members-only)
create policy events_member_select on public.events
  for select to authenticated
  using (
    church_id = public.current_church_id()
    and visibility in ('public','members')
  );

-- members read the sermon library
create policy sermons_member_select on public.sermons
  for select to authenticated
  using (church_id = public.current_church_id());
