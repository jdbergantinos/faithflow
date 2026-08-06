-- ============================================================
-- 0007 Events & Registration (spec §5.6)
-- ============================================================

create table public.events (
  id                uuid primary key default gen_random_uuid(),
  church_id         uuid not null references public.churches(id) on delete cascade,
  title             text not null,
  description       text,
  location          text,
  starts_at         timestamptz not null,
  ends_at           timestamptz,
  capacity          int check (capacity is null or capacity > 0),
  visibility        text not null default 'public'
                    check (visibility in ('public','members','private')),
  registration_open boolean not null default true,
  price_cents       int not null default 0 check (price_cents >= 0),
  currency          text not null default 'PHP',
  form_schema       jsonb not null default '[]',  -- custom registration questions
  reminder_config   jsonb not null default '[]',  -- e.g. [{"days_before":3,"channel":"email"}]
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index events_church_starts_idx on public.events (church_id, starts_at desc);

create trigger events_updated_at
  before update on public.events
  for each row execute function public.set_updated_at();

create table public.event_registrations (
  id          uuid primary key default gen_random_uuid(),
  church_id   uuid not null references public.churches(id) on delete cascade,
  event_id    uuid not null references public.events(id) on delete cascade,
  person_id   uuid references public.people(id) on delete set null,
  guest_name  text,   -- non-member registration
  guest_phone text,
  guest_email text,
  answers     jsonb not null default '{}',
  quantity    int not null default 1 check (quantity between 1 and 20),
  status      text not null default 'confirmed'
              check (status in ('confirmed','waitlist','cancelled')),
  payment_id  uuid,   -- FK added with the Giving module (Phase 3)
  checked_in  boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  check (person_id is not null or guest_name is not null)
);

create index event_registrations_event_idx
  on public.event_registrations (event_id, status);

create trigger event_registrations_updated_at
  before update on public.event_registrations
  for each row execute function public.set_updated_at();

-- ---------- RLS (staff manage; public access goes through RPCs) ----------

alter table public.events enable row level security;
alter table public.event_registrations enable row level security;

create policy events_staff_all on public.events
  for all to authenticated
  using (church_id = public.current_church_id() and public.is_church_staff())
  with check (church_id = public.current_church_id() and public.is_church_staff());

create policy event_registrations_staff_all on public.event_registrations
  for all to authenticated
  using (church_id = public.current_church_id() and public.is_church_staff())
  with check (church_id = public.current_church_id() and public.is_church_staff());

-- ---------- public event browsing + registration RPCs ----------
-- SECURITY DEFINER so anonymous visitors never touch the tables directly;
-- each function exposes only what a public page needs.

create or replace function public.get_public_events(p_slug text)
returns table (
  id uuid,
  title text,
  description text,
  location text,
  starts_at timestamptz,
  ends_at timestamptz,
  capacity int,
  registration_open boolean,
  price_cents int,
  confirmed_count bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  select e.id, e.title, e.description, e.location, e.starts_at, e.ends_at,
         e.capacity, e.registration_open, e.price_cents,
         coalesce((
           select sum(r.quantity) from public.event_registrations r
           where r.event_id = e.id and r.status = 'confirmed'
         ), 0) as confirmed_count
  from public.events e
  join public.churches c on c.id = e.church_id
  where c.slug = p_slug
    and e.visibility = 'public'
    and e.starts_at > now() - interval '1 day'
  order by e.starts_at
$$;

grant execute on function public.get_public_events(text) to anon, authenticated;

-- Registers a guest (or repeat guest) for a public event. Handles the
-- capacity check and waitlist atomically; returns the resulting status.
create or replace function public.register_for_event(
  p_event_id uuid,
  p_name text,
  p_phone text default null,
  p_email text default null,
  p_quantity int default 1
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event record;
  v_confirmed bigint;
  v_status text := 'confirmed';
begin
  if p_name is null or length(trim(p_name)) < 2 then
    raise exception 'name required';
  end if;
  if p_quantity < 1 or p_quantity > 20 then
    raise exception 'invalid quantity';
  end if;

  -- lock the event row so concurrent registrations can't oversell capacity
  select * into v_event from public.events
   where id = p_event_id
   for update;

  if not found or v_event.visibility <> 'public' or not v_event.registration_open then
    raise exception 'registration closed';
  end if;

  if v_event.capacity is not null then
    select coalesce(sum(quantity), 0) into v_confirmed
      from public.event_registrations
     where event_id = p_event_id and status = 'confirmed';
    if v_confirmed + p_quantity > v_event.capacity then
      v_status := 'waitlist';
    end if;
  end if;

  insert into public.event_registrations
    (church_id, event_id, guest_name, guest_phone, guest_email, quantity, status)
  values
    (v_event.church_id, p_event_id, trim(p_name), nullif(trim(p_phone), ''),
     nullif(trim(p_email), ''), p_quantity, v_status);

  return v_status;
end;
$$;

grant execute on function public.register_for_event(uuid, text, text, text, int) to anon, authenticated;
