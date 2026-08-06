-- ============================================================
-- 0005 Follow-up tasks inbox (spec §5.4) + public church page RPC
-- ============================================================

create table public.follow_up_tasks (
  id              uuid primary key default gen_random_uuid(),
  church_id       uuid not null references public.churches(id) on delete cascade,
  person_id       uuid references public.people(id) on delete cascade,
  assigned_to     uuid references public.church_memberships(id) on delete set null,
  title           text not null,
  details         text,
  due_date        date,
  status          text not null default 'open' check (status in ('open','done','snoozed')),
  snoozed_until   date,
  source          text not null default 'manual'
                  check (source in ('manual','workflow','first_visit')),
  workflow_run_id uuid,           -- FK added when the workflow engine lands (Phase 3)
  completed_at    timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index follow_up_tasks_church_status_idx
  on public.follow_up_tasks (church_id, status, due_date);
create index follow_up_tasks_assigned_idx on public.follow_up_tasks (assigned_to);
create index follow_up_tasks_person_idx on public.follow_up_tasks (person_id);

create trigger follow_up_tasks_updated_at
  before update on public.follow_up_tasks
  for each row execute function public.set_updated_at();

alter table public.follow_up_tasks enable row level security;

-- Staff manage everything; non-staff leaders/volunteers can see and update
-- tasks assigned to one of their own memberships.
create policy follow_up_tasks_select on public.follow_up_tasks
  for select to authenticated
  using (
    church_id = public.current_church_id()
    and (
      public.is_church_staff()
      or assigned_to in (
        select m.id from public.church_memberships m
        where m.user_id = (select auth.uid())
      )
    )
  );

create policy follow_up_tasks_insert on public.follow_up_tasks
  for insert to authenticated
  with check (church_id = public.current_church_id() and public.is_church_staff());

create policy follow_up_tasks_update on public.follow_up_tasks
  for update to authenticated
  using (
    church_id = public.current_church_id()
    and (
      public.is_church_staff()
      or assigned_to in (
        select m.id from public.church_memberships m
        where m.user_id = (select auth.uid())
      )
    )
  )
  with check (church_id = public.current_church_id());

create policy follow_up_tasks_delete on public.follow_up_tasks
  for delete to authenticated
  using (church_id = public.current_church_id() and public.is_church_staff());

-- Staff need to see the membership roster to assign follow-ups (the 0001
-- policy limited this to admins).
drop policy church_memberships_select on public.church_memberships;
create policy church_memberships_select on public.church_memberships
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or (church_id = public.current_church_id() and public.is_church_staff())
  );

-- ---------- public church mini-page ----------
-- Anonymous visitors need a limited, read-only view of one church by slug.
-- A SECURITY DEFINER function returning selected columns avoids opening
-- RLS on the churches table itself.

create or replace function public.get_public_church(p_slug text)
returns table (
  name text,
  slug text,
  logo_url text,
  address text,
  city text,
  province text
)
language sql
stable
security definer
set search_path = ''
as $$
  select c.name, c.slug, c.logo_url, c.address, c.city, c.province
  from public.churches c
  where c.slug = p_slug
$$;

grant execute on function public.get_public_church(text) to anon, authenticated;
