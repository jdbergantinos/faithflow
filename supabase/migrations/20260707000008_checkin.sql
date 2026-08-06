-- ============================================================
-- 0008 Check-in: sessions, checkins, kiosk RPCs (spec §5.5)
-- ============================================================

create table public.checkin_sessions (
  id             uuid primary key default gen_random_uuid(),
  church_id      uuid not null references public.churches(id) on delete cascade,
  name           text not null,
  starts_at      timestamptz not null default now(),
  ends_at        timestamptz,
  event_id       uuid references public.events(id) on delete set null,
  service_id     uuid,  -- FK added with the Worship module (Phase 3)
  security_codes boolean not null default true,  -- kids mode: print pickup codes
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create index checkin_sessions_church_idx
  on public.checkin_sessions (church_id, starts_at desc);

create trigger checkin_sessions_updated_at
  before update on public.checkin_sessions
  for each row execute function public.set_updated_at();

create table public.checkins (
  id                 uuid primary key default gen_random_uuid(),
  church_id          uuid not null references public.churches(id) on delete cascade,
  session_id         uuid not null references public.checkin_sessions(id) on delete cascade,
  person_id          uuid not null references public.people(id) on delete cascade,
  checked_in_at      timestamptz not null default now(),
  checked_out_at     timestamptz,
  security_code      text,   -- e.g. 'K-4821', printed on the pickup label
  guardian_person_id uuid references public.people(id) on delete set null,
  station            text,
  client_uuid        uuid not null unique,  -- offline-sync idempotency key
  created_at         timestamptz not null default now(),
  unique (session_id, person_id)
);

create index checkins_session_idx on public.checkins (session_id, checked_in_at desc);

-- ---------- RLS ----------
-- Kiosks are operated by signed-in volunteers (or staff). Volunteers get
-- check-in access only; people search is funneled through a limited RPC.

create or replace function public.is_church_volunteer()
returns boolean
language sql
stable
set search_path = ''
as $$
  select public.current_church_role() in ('owner','admin','staff','group_leader','volunteer')
$$;

alter table public.checkin_sessions enable row level security;
alter table public.checkins enable row level security;

create policy checkin_sessions_select on public.checkin_sessions
  for select to authenticated
  using (church_id = public.current_church_id() and public.is_church_volunteer());

create policy checkin_sessions_write on public.checkin_sessions
  for insert to authenticated
  with check (church_id = public.current_church_id() and public.is_church_staff());

create policy checkin_sessions_update on public.checkin_sessions
  for update to authenticated
  using (church_id = public.current_church_id() and public.is_church_staff())
  with check (church_id = public.current_church_id() and public.is_church_staff());

create policy checkin_sessions_delete on public.checkin_sessions
  for delete to authenticated
  using (church_id = public.current_church_id() and public.is_church_staff());

create policy checkins_select on public.checkins
  for select to authenticated
  using (church_id = public.current_church_id() and public.is_church_volunteer());

create policy checkins_insert on public.checkins
  for insert to authenticated
  with check (church_id = public.current_church_id() and public.is_church_volunteer());

create policy checkins_update on public.checkins
  for update to authenticated
  using (church_id = public.current_church_id() and public.is_church_volunteer())
  with check (church_id = public.current_church_id() and public.is_church_volunteer());

create policy checkins_delete on public.checkins
  for delete to authenticated
  using (church_id = public.current_church_id() and public.is_church_staff());

-- ---------- kiosk RPCs ----------

-- Limited people search for kiosk volunteers (no notes/contact details).
create or replace function public.search_checkin_people(p_query text)
returns table (
  id uuid,
  first_name text,
  last_name text,
  birthdate date,
  member_status text
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.first_name, p.last_name, p.birthdate, p.member_status
  from public.people p
  where p.church_id = public.current_church_id()
    and public.is_church_volunteer()
    and p.archived_at is null
    and (p.first_name || ' ' || p.last_name) ilike '%' || p_query || '%'
  order by p.last_name, p.first_name
  limit 20
$$;

grant execute on function public.search_checkin_people(text) to authenticated;
revoke execute on function public.search_checkin_people(text) from anon, public;

-- Idempotent check-in used by the kiosk (online and when flushing the
-- offline queue). client_uuid deduplicates retries; (session, person)
-- uniqueness swallows double-taps. Returns the security code when the
-- session prints pickup labels.
create or replace function public.checkin_person(
  p_session_id uuid,
  p_person_id uuid,
  p_client_uuid uuid,
  p_station text default null,
  p_guardian_person_id uuid default null
)
returns table (checkin_id uuid, security_code text, already boolean)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session record;
  v_existing record;
  v_code text;
begin
  if not public.is_church_volunteer() then
    raise exception 'not authorized';
  end if;

  select * into v_session from public.checkin_sessions
   where id = p_session_id and church_id = public.current_church_id();
  if not found then
    raise exception 'session not found';
  end if;

  -- retry of a queued item?
  select c.id, c.security_code into v_existing
    from public.checkins c where c.client_uuid = p_client_uuid;
  if found then
    return query select v_existing.id, v_existing.security_code, true;
    return;
  end if;

  -- already checked in this session?
  select c.id, c.security_code into v_existing
    from public.checkins c
   where c.session_id = p_session_id and c.person_id = p_person_id;
  if found then
    return query select v_existing.id, v_existing.security_code, true;
    return;
  end if;

  if v_session.security_codes then
    v_code := 'K-' || lpad(floor(random() * 10000)::int::text, 4, '0');
  end if;

  return query
  insert into public.checkins
    (church_id, session_id, person_id, security_code, guardian_person_id,
     station, client_uuid)
  values
    (v_session.church_id, p_session_id, p_person_id, v_code,
     p_guardian_person_id, p_station, p_client_uuid)
  returning id, checkins.security_code, false;
end;
$$;

grant execute on function public.checkin_person(uuid, uuid, uuid, text, uuid) to authenticated;
revoke execute on function public.checkin_person(uuid, uuid, uuid, text, uuid) from anon, public;
