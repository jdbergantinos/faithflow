-- ============================================================
-- 0004 Discipleship: pathways, milestones, progress,
-- discipleship relationships + generational tree (spec §5.4)
-- ============================================================

create table public.pathways (
  id          uuid primary key default gen_random_uuid(),
  church_id   uuid not null references public.churches(id) on delete cascade,
  name        text not null,
  description text,
  is_default  boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index pathways_church_idx on public.pathways (church_id);
-- one default pathway per church
create unique index pathways_one_default on public.pathways (church_id) where is_default;

create trigger pathways_updated_at
  before update on public.pathways
  for each row execute function public.set_updated_at();

create table public.pathway_stages (
  id         uuid primary key default gen_random_uuid(),
  church_id  uuid not null references public.churches(id) on delete cascade,
  pathway_id uuid not null references public.pathways(id) on delete cascade,
  name       text not null,
  sort_order int not null,
  criteria   jsonb not null default '{}',   -- e.g. {"milestones":["baptism"],"in_group":true}
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (pathway_id, sort_order)
);

create trigger pathway_stages_updated_at
  before update on public.pathway_stages
  for each row execute function public.set_updated_at();

create table public.milestone_defs (
  id         uuid primary key default gen_random_uuid(),
  church_id  uuid not null references public.churches(id) on delete cascade,
  key        text not null,
  label      text not null,
  icon       text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (church_id, key)
);

create trigger milestone_defs_updated_at
  before update on public.milestone_defs
  for each row execute function public.set_updated_at();

create table public.person_milestones (
  id               uuid primary key default gen_random_uuid(),
  church_id        uuid not null references public.churches(id) on delete cascade,
  person_id        uuid not null references public.people(id) on delete cascade,
  milestone_def_id uuid not null references public.milestone_defs(id) on delete cascade,
  achieved_on      date not null default current_date,
  notes            text,
  recorded_by      uuid references auth.users(id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (person_id, milestone_def_id)
);

create index person_milestones_person_idx on public.person_milestones (person_id);

create trigger person_milestones_updated_at
  before update on public.person_milestones
  for each row execute function public.set_updated_at();

create table public.person_pathway_progress (
  id               uuid primary key default gen_random_uuid(),
  church_id        uuid not null references public.churches(id) on delete cascade,
  person_id        uuid not null references public.people(id) on delete cascade,
  pathway_id       uuid not null references public.pathways(id) on delete cascade,
  current_stage_id uuid references public.pathway_stages(id) on delete set null,
  entered_stage_at timestamptz not null default now(),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (person_id, pathway_id)
);

create index person_pathway_progress_pathway_idx
  on public.person_pathway_progress (pathway_id, current_stage_id);

create trigger person_pathway_progress_updated_at
  before update on public.person_pathway_progress
  for each row execute function public.set_updated_at();

create table public.discipleship_relationships (
  id           uuid primary key default gen_random_uuid(),
  church_id    uuid not null references public.churches(id) on delete cascade,
  discipler_id uuid not null references public.people(id) on delete cascade,
  disciple_id  uuid not null references public.people(id) on delete cascade,
  type         text not null default 'mentoring' check (type in ('mentoring','coaching')),
  started_at   date not null default current_date,
  ended_at     date,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (discipler_id, disciple_id, type),
  check (discipler_id <> disciple_id)
);

create index discipleship_relationships_discipler_idx
  on public.discipleship_relationships (discipler_id);
create index discipleship_relationships_disciple_idx
  on public.discipleship_relationships (disciple_id);

create trigger discipleship_relationships_updated_at
  before update on public.discipleship_relationships
  for each row execute function public.set_updated_at();

-- ---------- RLS (staff-managed in Phase 1) ----------

alter table public.pathways enable row level security;
alter table public.pathway_stages enable row level security;
alter table public.milestone_defs enable row level security;
alter table public.person_milestones enable row level security;
alter table public.person_pathway_progress enable row level security;
alter table public.discipleship_relationships enable row level security;

create policy pathways_staff_all on public.pathways
  for all to authenticated
  using (church_id = public.current_church_id() and public.is_church_staff())
  with check (church_id = public.current_church_id() and public.is_church_staff());

create policy pathway_stages_staff_all on public.pathway_stages
  for all to authenticated
  using (church_id = public.current_church_id() and public.is_church_staff())
  with check (church_id = public.current_church_id() and public.is_church_staff());

create policy milestone_defs_staff_all on public.milestone_defs
  for all to authenticated
  using (church_id = public.current_church_id() and public.is_church_staff())
  with check (church_id = public.current_church_id() and public.is_church_staff());

create policy person_milestones_staff_all on public.person_milestones
  for all to authenticated
  using (church_id = public.current_church_id() and public.is_church_staff())
  with check (church_id = public.current_church_id() and public.is_church_staff());

create policy person_pathway_progress_staff_all on public.person_pathway_progress
  for all to authenticated
  using (church_id = public.current_church_id() and public.is_church_staff())
  with check (church_id = public.current_church_id() and public.is_church_staff());

create policy discipleship_relationships_staff_all on public.discipleship_relationships
  for all to authenticated
  using (church_id = public.current_church_id() and public.is_church_staff())
  with check (church_id = public.current_church_id() and public.is_church_staff());

-- ---------- defaults for new churches ----------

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
end;
$$;

revoke execute on function public.seed_church_defaults(uuid) from anon, public;
grant execute on function public.seed_church_defaults(uuid) to service_role;

-- New churches get the defaults automatically.
create or replace function public.create_church(
  p_name text,
  p_slug text,
  p_city text default null,
  p_province text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_church_id uuid;
  v_user_id uuid := (select auth.uid());
begin
  if v_user_id is null then
    raise exception 'not authenticated';
  end if;

  insert into public.churches (name, slug, city, province)
  values (p_name, p_slug, p_city, p_province)
  returning id into v_church_id;

  update public.church_memberships
     set is_active = false
   where user_id = v_user_id and is_active;

  insert into public.church_memberships (church_id, user_id, role, is_active)
  values (v_church_id, v_user_id, 'owner', true);

  perform public.seed_church_defaults(v_church_id);

  return v_church_id;
end;
$$;

-- ---------- generational tree ----------
-- SECURITY INVOKER (default): the recursive walk still goes through the
-- discipleship_relationships RLS policy, so it can't cross tenants.

create or replace function public.discipleship_descendants(p_person_id uuid)
returns table (person_id uuid, discipler_id uuid, depth int)
language sql
stable
as $$
  with recursive tree as (
    select r.disciple_id as person_id, r.discipler_id, 1 as depth
    from public.discipleship_relationships r
    where r.discipler_id = p_person_id
      and r.ended_at is null
    union all
    select r.disciple_id, r.discipler_id, t.depth + 1
    from public.discipleship_relationships r
    join tree t on r.discipler_id = t.person_id
    where r.ended_at is null
      and t.depth < 10
  )
  select * from tree
$$;

grant execute on function public.discipleship_descendants(uuid) to authenticated;
revoke execute on function public.discipleship_descendants(uuid) from anon, public;
