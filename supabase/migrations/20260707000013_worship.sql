-- ============================================================
-- 0013 Worship planning (spec §5.7): services, plan items, songs.
-- Also lands the deferred service_id FKs from Phase 2.
-- ============================================================

create table public.services (
  id           uuid primary key default gen_random_uuid(),
  church_id    uuid not null references public.churches(id) on delete cascade,
  title        text not null,
  service_date date not null,
  service_time time,
  series       text,
  notes        text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index services_church_date_idx on public.services (church_id, service_date desc);

create trigger services_updated_at
  before update on public.services
  for each row execute function public.set_updated_at();

create table public.songs (
  id          uuid primary key default gen_random_uuid(),
  church_id   uuid not null references public.churches(id) on delete cascade,
  title       text not null,
  artist      text,
  default_key text,
  ccli_number text,
  bpm         int,
  lyrics      text,
  attachments jsonb not null default '[]',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index songs_church_idx on public.songs (church_id, title);

create trigger songs_updated_at
  before update on public.songs
  for each row execute function public.set_updated_at();

create table public.service_plan_items (
  id               uuid primary key default gen_random_uuid(),
  church_id        uuid not null references public.churches(id) on delete cascade,
  service_id       uuid not null references public.services(id) on delete cascade,
  sort_order       int not null,
  type             text not null default 'custom'
                   check (type in ('song','announcement','message','prayer','custom')),
  title            text not null,
  duration_seconds int,
  song_id          uuid references public.songs(id) on delete set null,
  notes            text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index service_plan_items_service_idx
  on public.service_plan_items (service_id, sort_order);

create trigger service_plan_items_updated_at
  before update on public.service_plan_items
  for each row execute function public.set_updated_at();

-- deferred FKs from Phase 2
alter table public.checkin_sessions
  add constraint checkin_sessions_service_id_fkey
  foreign key (service_id) references public.services(id) on delete set null;

alter table public.volunteer_assignments
  add constraint volunteer_assignments_service_id_fkey
  foreign key (service_id) references public.services(id) on delete cascade;

-- ---------- RLS (staff) ----------

alter table public.services enable row level security;
alter table public.songs enable row level security;
alter table public.service_plan_items enable row level security;

create policy services_staff_all on public.services
  for all to authenticated
  using (church_id = public.current_church_id() and public.is_church_staff())
  with check (church_id = public.current_church_id() and public.is_church_staff());

create policy songs_staff_all on public.songs
  for all to authenticated
  using (church_id = public.current_church_id() and public.is_church_staff())
  with check (church_id = public.current_church_id() and public.is_church_staff());

create policy service_plan_items_staff_all on public.service_plan_items
  for all to authenticated
  using (church_id = public.current_church_id() and public.is_church_staff())
  with check (church_id = public.current_church_id() and public.is_church_staff());
