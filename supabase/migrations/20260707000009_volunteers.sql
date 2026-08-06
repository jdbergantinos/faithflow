-- ============================================================
-- 0009 Volunteers: teams, positions, assignments, blockouts,
-- tokenized accept/decline (spec §5.7)
-- ============================================================

create table public.teams (
  id            uuid primary key default gen_random_uuid(),
  church_id     uuid not null references public.churches(id) on delete cascade,
  name          text not null,
  ministry_area text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index teams_church_idx on public.teams (church_id);

create trigger teams_updated_at
  before update on public.teams
  for each row execute function public.set_updated_at();

create table public.team_positions (
  id         uuid primary key default gen_random_uuid(),
  church_id  uuid not null references public.churches(id) on delete cascade,
  team_id    uuid not null references public.teams(id) on delete cascade,
  name       text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index team_positions_team_idx on public.team_positions (team_id);

create trigger team_positions_updated_at
  before update on public.team_positions
  for each row execute function public.set_updated_at();

create table public.volunteer_assignments (
  id               uuid primary key default gen_random_uuid(),
  church_id        uuid not null references public.churches(id) on delete cascade,
  service_id       uuid,  -- FK added with the Worship module (Phase 3)
  event_id         uuid references public.events(id) on delete cascade,
  -- Standalone assignments (no service/event yet) still need a date for
  -- conflict detection, hence serve_on.
  serve_on         date,
  team_id          uuid not null references public.teams(id) on delete cascade,
  position_id      uuid references public.team_positions(id) on delete set null,
  person_id        uuid not null references public.people(id) on delete cascade,
  status           text not null default 'pending'
                   check (status in ('pending','accepted','declined')),
  responded_at     timestamptz,
  reminder_sent_at timestamptz,
  respond_token    text not null unique default encode(gen_random_bytes(16), 'hex'),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  check (event_id is not null or serve_on is not null or service_id is not null)
);

create index volunteer_assignments_person_idx
  on public.volunteer_assignments (person_id, serve_on);
create index volunteer_assignments_church_idx
  on public.volunteer_assignments (church_id, serve_on);

create trigger volunteer_assignments_updated_at
  before update on public.volunteer_assignments
  for each row execute function public.set_updated_at();

create table public.blockout_dates (
  id         uuid primary key default gen_random_uuid(),
  church_id  uuid not null references public.churches(id) on delete cascade,
  person_id  uuid not null references public.people(id) on delete cascade,
  starts_on  date not null,
  ends_on    date not null,
  reason     text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_on >= starts_on)
);

create index blockout_dates_person_idx on public.blockout_dates (person_id, starts_on);

create trigger blockout_dates_updated_at
  before update on public.blockout_dates
  for each row execute function public.set_updated_at();

-- ---------- RLS (staff manage) ----------

alter table public.teams enable row level security;
alter table public.team_positions enable row level security;
alter table public.volunteer_assignments enable row level security;
alter table public.blockout_dates enable row level security;

create policy teams_staff_all on public.teams
  for all to authenticated
  using (church_id = public.current_church_id() and public.is_church_staff())
  with check (church_id = public.current_church_id() and public.is_church_staff());

create policy team_positions_staff_all on public.team_positions
  for all to authenticated
  using (church_id = public.current_church_id() and public.is_church_staff())
  with check (church_id = public.current_church_id() and public.is_church_staff());

create policy volunteer_assignments_staff_all on public.volunteer_assignments
  for all to authenticated
  using (church_id = public.current_church_id() and public.is_church_staff())
  with check (church_id = public.current_church_id() and public.is_church_staff());

create policy blockout_dates_staff_all on public.blockout_dates
  for all to authenticated
  using (church_id = public.current_church_id() and public.is_church_staff())
  with check (church_id = public.current_church_id() and public.is_church_staff());

-- ---------- tokenized accept/decline (one-tap link) ----------
-- The token is the only credential; works logged-out so it can be sent
-- over SMS later (spec: accept/decline via SMS link).

create or replace function public.get_assignment_by_token(p_token text)
returns table (
  id uuid,
  status text,
  serve_on date,
  event_title text,
  event_starts_at timestamptz,
  team_name text,
  position_name text,
  person_first_name text,
  church_name text
)
language sql
stable
security definer
set search_path = ''
as $$
  select a.id, a.status, a.serve_on,
         e.title, e.starts_at,
         tm.name, tp.name,
         p.first_name, c.name
  from public.volunteer_assignments a
  join public.teams tm on tm.id = a.team_id
  join public.people p on p.id = a.person_id
  join public.churches c on c.id = a.church_id
  left join public.team_positions tp on tp.id = a.position_id
  left join public.events e on e.id = a.event_id
  where a.respond_token = p_token
$$;

grant execute on function public.get_assignment_by_token(text) to anon, authenticated;

create or replace function public.respond_to_assignment(p_token text, p_accept boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.volunteer_assignments
     set status = case when p_accept then 'accepted' else 'declined' end,
         responded_at = now()
   where respond_token = p_token;
  if not found then
    raise exception 'invalid token';
  end if;
end;
$$;

grant execute on function public.respond_to_assignment(text, boolean) to anon, authenticated;
