-- ============================================================
-- 0003 Groups module: groups, group_members, group_meetings,
-- attendance (spec §5.3)
-- ============================================================

create table public.groups (
  id               uuid primary key default gen_random_uuid(),
  church_id        uuid not null references public.churches(id) on delete cascade,
  name             text not null,
  description      text,
  type             text not null default 'small_group'
                   check (type in ('small_group','ministry','class','team')),
  meeting_day      text check (meeting_day in
                   ('monday','tuesday','wednesday','thursday','friday','saturday','sunday')),
  meeting_time     time,
  location         text,
  leader_person_id uuid references public.people(id) on delete set null,
  capacity         int,
  is_open          boolean not null default true,
  parent_group_id  uuid references public.groups(id) on delete set null,
  archived_at      timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index groups_church_idx on public.groups (church_id);
create index groups_parent_idx on public.groups (parent_group_id);

create trigger groups_updated_at
  before update on public.groups
  for each row execute function public.set_updated_at();

create table public.group_members (
  id         uuid primary key default gen_random_uuid(),
  church_id  uuid not null references public.churches(id) on delete cascade,
  group_id   uuid not null references public.groups(id) on delete cascade,
  person_id  uuid not null references public.people(id) on delete cascade,
  role       text not null default 'member'
             check (role in ('leader','apprentice','member')),
  joined_at  date not null default current_date,
  left_at    date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (group_id, person_id)
);

create index group_members_group_idx on public.group_members (group_id);
create index group_members_person_idx on public.group_members (person_id);

create trigger group_members_updated_at
  before update on public.group_members
  for each row execute function public.set_updated_at();

create table public.group_meetings (
  id              uuid primary key default gen_random_uuid(),
  church_id       uuid not null references public.churches(id) on delete cascade,
  group_id        uuid not null references public.groups(id) on delete cascade,
  held_at         timestamptz not null,
  notes           text,
  prayer_requests text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index group_meetings_group_idx on public.group_meetings (group_id, held_at desc);

create trigger group_meetings_updated_at
  before update on public.group_meetings
  for each row execute function public.set_updated_at();

-- Generic attendance: one row per person per context (group meeting,
-- event, service, or check-in session — spec §5.3).
create table public.attendance (
  id           uuid primary key default gen_random_uuid(),
  church_id    uuid not null references public.churches(id) on delete cascade,
  person_id    uuid not null references public.people(id) on delete cascade,
  context_type text not null
               check (context_type in ('group_meeting','event','service','checkin_session')),
  context_id   uuid not null,
  attended_at  timestamptz not null default now(),
  created_at   timestamptz not null default now(),
  unique (person_id, context_type, context_id)
);

create index attendance_context_idx on public.attendance (context_type, context_id);
create index attendance_person_idx on public.attendance (person_id, attended_at desc);

-- ---------- leader access helpers ----------
-- A user "leads" a group when their linked person record is the group's
-- leader or holds a leader/apprentice member role. SECURITY DEFINER so the
-- lookup doesn't recurse through the very policies that call it.

create or replace function public.leads_group(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.church_memberships m
    where m.user_id = (select auth.uid())
      and m.church_id = public.current_church_id()
      and m.person_id is not null
      and (
        exists (
          select 1 from public.groups g
          where g.id = p_group_id
            and g.church_id = m.church_id
            and g.leader_person_id = m.person_id
        )
        or exists (
          select 1 from public.group_members gm
          where gm.group_id = p_group_id
            and gm.church_id = m.church_id
            and gm.person_id = m.person_id
            and gm.role in ('leader','apprentice')
        )
      )
  )
$$;

revoke execute on function public.leads_group(uuid) from anon, public;
grant execute on function public.leads_group(uuid) to authenticated;

create or replace function public.leads_meeting(p_meeting_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.group_meetings gm
    where gm.id = p_meeting_id
      and gm.church_id = public.current_church_id()
      and public.leads_group(gm.group_id)
  )
$$;

revoke execute on function public.leads_meeting(uuid) from anon, public;
grant execute on function public.leads_meeting(uuid) to authenticated;

-- ---------- RLS ----------

alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.group_meetings enable row level security;
alter table public.attendance enable row level security;

-- groups: staff see all; leaders see the groups they lead. Writes staff-only.
create policy groups_select on public.groups
  for select to authenticated
  using (
    church_id = public.current_church_id()
    and (public.is_church_staff() or public.leads_group(id))
  );

create policy groups_insert on public.groups
  for insert to authenticated
  with check (church_id = public.current_church_id() and public.is_church_staff());

create policy groups_update on public.groups
  for update to authenticated
  using (church_id = public.current_church_id() and public.is_church_staff())
  with check (church_id = public.current_church_id() and public.is_church_staff());

create policy groups_delete on public.groups
  for delete to authenticated
  using (church_id = public.current_church_id() and public.is_church_staff());

-- group_members / group_meetings: staff everything; leaders manage their own groups'.
create policy group_members_all on public.group_members
  for all to authenticated
  using (
    church_id = public.current_church_id()
    and (public.is_church_staff() or public.leads_group(group_id))
  )
  with check (
    church_id = public.current_church_id()
    and (public.is_church_staff() or public.leads_group(group_id))
  );

create policy group_meetings_all on public.group_meetings
  for all to authenticated
  using (
    church_id = public.current_church_id()
    and (public.is_church_staff() or public.leads_group(group_id))
  )
  with check (
    church_id = public.current_church_id()
    and (public.is_church_staff() or public.leads_group(group_id))
  );

-- attendance: staff everything; leaders only rows for their groups' meetings.
create policy attendance_select on public.attendance
  for select to authenticated
  using (
    church_id = public.current_church_id()
    and (
      public.is_church_staff()
      or (context_type = 'group_meeting' and public.leads_meeting(context_id))
    )
  );

create policy attendance_insert on public.attendance
  for insert to authenticated
  with check (
    church_id = public.current_church_id()
    and (
      public.is_church_staff()
      or (context_type = 'group_meeting' and public.leads_meeting(context_id))
    )
  );

create policy attendance_delete on public.attendance
  for delete to authenticated
  using (
    church_id = public.current_church_id()
    and (
      public.is_church_staff()
      or (context_type = 'group_meeting' and public.leads_meeting(context_id))
    )
  );
