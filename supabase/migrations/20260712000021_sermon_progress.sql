-- ============================================================
-- 0021 Sermon watch progress: per-member "keep watching" state so
-- the portal can resume playback and surface recently-watched
-- sermons. Self-scoped (a member only ever sees their own).
-- ============================================================

create table public.sermon_progress (
  id               uuid primary key default gen_random_uuid(),
  church_id        uuid not null references public.churches(id) on delete cascade,
  person_id        uuid not null references public.people(id) on delete cascade,
  sermon_id        uuid not null references public.sermons(id) on delete cascade,
  position_seconds int not null default 0,
  completed        boolean not null default false,
  updated_at       timestamptz not null default now(),
  unique (person_id, sermon_id)
);

create index sermon_progress_recent_idx
  on public.sermon_progress (church_id, person_id, updated_at desc);

alter table public.sermon_progress enable row level security;

create policy sermon_progress_self_select on public.sermon_progress
  for select to authenticated
  using (church_id = public.current_church_id()
         and person_id = public.my_person_id());

create policy sermon_progress_self_insert on public.sermon_progress
  for insert to authenticated
  with check (church_id = public.current_church_id()
              and person_id = public.my_person_id());

create policy sermon_progress_self_update on public.sermon_progress
  for update to authenticated
  using (church_id = public.current_church_id()
         and person_id = public.my_person_id())
  with check (church_id = public.current_church_id()
              and person_id = public.my_person_id());
