-- ============================================================
-- 0017 Member community portal: announcements, in-app
-- notifications, group join requests (leader approval), and the
-- opt-in member directory (DPA 2012: hidden by default).
-- ============================================================

-- ---------- announcements ----------

create table public.announcements (
  id           uuid primary key default gen_random_uuid(),
  church_id    uuid not null references public.churches(id) on delete cascade,
  title        text not null,
  body         text not null,
  published_at timestamptz not null default now(),
  created_by   uuid,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index announcements_church_idx
  on public.announcements (church_id, published_at desc);

create trigger announcements_updated_at
  before update on public.announcements
  for each row execute function public.set_updated_at();

alter table public.announcements enable row level security;

create policy announcements_staff_all on public.announcements
  for all to authenticated
  using (church_id = public.current_church_id() and public.is_church_staff())
  with check (church_id = public.current_church_id() and public.is_church_staff());

-- members read published announcements of their active church
create policy announcements_member_select on public.announcements
  for select to authenticated
  using (church_id = public.current_church_id() and published_at <= now());

-- ---------- in-app notifications ----------

create table public.notifications (
  id         uuid primary key default gen_random_uuid(),
  church_id  uuid not null references public.churches(id) on delete cascade,
  person_id  uuid not null references public.people(id) on delete cascade,
  type       text not null check (type in
             ('announcement','join_request','join_approved','join_declined','serving')),
  title      text not null,
  body       text,
  href       text,
  read_at    timestamptz,
  created_at timestamptz not null default now()
);

create index notifications_person_idx
  on public.notifications (church_id, person_id, created_at desc);

alter table public.notifications enable row level security;

create policy notifications_self_select on public.notifications
  for select to authenticated
  using (church_id = public.current_church_id()
         and person_id = public.my_person_id());

-- mark-as-read only; person/church cannot be moved by the member
create policy notifications_self_update on public.notifications
  for update to authenticated
  using (church_id = public.current_church_id()
         and person_id = public.my_person_id())
  with check (church_id = public.current_church_id()
              and person_id = public.my_person_id());

-- staff fan out announcement notifications from server actions
create policy notifications_staff_insert on public.notifications
  for insert to authenticated
  with check (church_id = public.current_church_id() and public.is_church_staff());

-- ---------- group join requests ----------

create table public.group_join_requests (
  id           uuid primary key default gen_random_uuid(),
  church_id    uuid not null references public.churches(id) on delete cascade,
  group_id     uuid not null references public.groups(id) on delete cascade,
  person_id    uuid not null references public.people(id) on delete cascade,
  message      text,
  status       text not null default 'pending'
               check (status in ('pending','approved','declined')),
  responded_by uuid,
  responded_at timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create unique index group_join_requests_pending_uniq
  on public.group_join_requests (group_id, person_id)
  where status = 'pending';

create index group_join_requests_group_idx
  on public.group_join_requests (church_id, group_id, status);

create trigger group_join_requests_updated_at
  before update on public.group_join_requests
  for each row execute function public.set_updated_at();

alter table public.group_join_requests enable row level security;

-- requester sees their own requests
create policy gjr_self_select on public.group_join_requests
  for select to authenticated
  using (church_id = public.current_church_id()
         and person_id = public.my_person_id());

-- leaders of the group (and staff) see the group's requests
create policy gjr_leader_select on public.group_join_requests
  for select to authenticated
  using (
    church_id = public.current_church_id()
    and (
      public.is_church_staff()
      or exists (
        select 1 from public.group_members gm
        where gm.group_id = group_join_requests.group_id
          and gm.person_id = public.my_person_id()
          and gm.role = 'leader'
          and gm.left_at is null
      )
    )
  );

-- all writes go through the security-definer RPCs below

-- ---------- opt-in member directory ----------

alter table public.people
  add column directory_visible boolean not null default false;

-- Members see ONLY people who opted in, only in their own church,
-- and only the fields below. Default is hidden (DPA 2012 consent).
create or replace function public.get_member_directory()
returns table (
  person_id uuid,
  first_name text,
  nickname text,
  last_name text,
  email text,
  phone text
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.first_name, p.nickname, p.last_name, p.email, p.phone
  from public.people p
  where p.church_id = public.current_church_id()
    and p.directory_visible = true
    and p.archived_at is null
    and (public.my_person_id() is not null or public.is_church_staff())
  order by p.last_name, p.first_name
  limit 500
$$;

revoke execute on function public.get_member_directory() from anon, public;
grant execute on function public.get_member_directory() to authenticated;

-- ---------- group browsing + join flow ----------

-- Open, unarchived groups of the caller's church, with member count
-- and the caller's own status (member / pending / none).
create or replace function public.get_open_groups()
returns table (
  id uuid,
  name text,
  description text,
  type text,
  meeting_day text,
  meeting_time text,
  location text,
  capacity int,
  member_count bigint,
  my_status text
)
language sql
stable
security definer
set search_path = ''
as $$
  select g.id, g.name, g.description, g.type::text,
         g.meeting_day::text, g.meeting_time::text, g.location, g.capacity,
         (select count(*) from public.group_members gm
            where gm.group_id = g.id and gm.left_at is null) as member_count,
         case
           when exists (select 1 from public.group_members gm
                        where gm.group_id = g.id
                          and gm.person_id = public.my_person_id()
                          and gm.left_at is null) then 'member'
           when exists (select 1 from public.group_join_requests r
                        where r.group_id = g.id
                          and r.person_id = public.my_person_id()
                          and r.status = 'pending') then 'pending'
           else 'none'
         end as my_status
  from public.groups g
  where g.church_id = public.current_church_id()
    and g.is_open = true
    and g.archived_at is null
    and public.my_person_id() is not null
  order by g.name
$$;

revoke execute on function public.get_open_groups() from anon, public;
grant execute on function public.get_open_groups() to authenticated;

-- Member asks to join; leaders get notified. Returns the resulting
-- status ('member' when already in, else 'pending').
create or replace function public.request_group_join(
  p_group_id uuid,
  p_message text default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_person uuid := public.my_person_id();
  v_church uuid := public.current_church_id();
  v_group_name text;
  v_requester text;
  v_leader record;
begin
  if v_person is null then
    raise exception 'no linked person record';
  end if;

  select g.name into v_group_name
  from public.groups g
  where g.id = p_group_id and g.church_id = v_church
    and g.is_open = true and g.archived_at is null;
  if v_group_name is null then
    raise exception 'group is not open for requests';
  end if;

  if exists (select 1 from public.group_members gm
             where gm.group_id = p_group_id
               and gm.person_id = v_person and gm.left_at is null) then
    return 'member';
  end if;
  if exists (select 1 from public.group_join_requests r
             where r.group_id = p_group_id
               and r.person_id = v_person and r.status = 'pending') then
    return 'pending';
  end if;

  insert into public.group_join_requests (church_id, group_id, person_id, message)
  values (v_church, p_group_id, v_person,
          nullif(btrim(coalesce(p_message, '')), ''));

  select p.first_name || ' ' || p.last_name into v_requester
  from public.people p where p.id = v_person;

  for v_leader in
    select gm.person_id from public.group_members gm
    where gm.group_id = p_group_id and gm.role = 'leader' and gm.left_at is null
  loop
    insert into public.notifications (church_id, person_id, type, title, body, href)
    values (v_church, v_leader.person_id, 'join_request',
            'Join request: ' || v_group_name,
            v_requester || ' asked to join ' || v_group_name || '.',
            '/groups/' || p_group_id);
  end loop;

  return 'pending';
end
$$;

revoke execute on function public.request_group_join(uuid, text) from anon, public;
grant execute on function public.request_group_join(uuid, text) to authenticated;

-- Leader of the group (or staff) approves/declines; requester is
-- notified; approval adds the membership (idempotent).
create or replace function public.respond_group_join(
  p_request_id uuid,
  p_approve boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_church uuid := public.current_church_id();
  v_req public.group_join_requests%rowtype;
  v_group_name text;
begin
  select * into v_req
  from public.group_join_requests r
  where r.id = p_request_id and r.church_id = v_church and r.status = 'pending';
  if v_req.id is null then
    raise exception 'request not found';
  end if;

  if not (
    public.is_church_staff()
    or exists (select 1 from public.group_members gm
               where gm.group_id = v_req.group_id
                 and gm.person_id = public.my_person_id()
                 and gm.role = 'leader' and gm.left_at is null)
  ) then
    raise exception 'not allowed';
  end if;

  update public.group_join_requests
  set status = case when p_approve then 'approved' else 'declined' end,
      responded_by = (select auth.uid()),
      responded_at = now()
  where id = p_request_id;

  if p_approve then
    insert into public.group_members (church_id, group_id, person_id, role)
    values (v_church, v_req.group_id, v_req.person_id, 'member')
    on conflict (group_id, person_id)
    do update set left_at = null;
  end if;

  select g.name into v_group_name from public.groups g where g.id = v_req.group_id;

  insert into public.notifications (church_id, person_id, type, title, body, href)
  values (v_church, v_req.person_id,
          case when p_approve then 'join_approved' else 'join_declined' end,
          case when p_approve
               then 'Welcome to ' || v_group_name || '!'
               else 'Update on ' || v_group_name end,
          case when p_approve
               then 'Your request to join ' || v_group_name || ' was approved.'
               else 'Your request to join ' || v_group_name || ' was not approved this time.' end,
          '/me?tab=groups');
end
$$;

revoke execute on function public.respond_group_join(uuid, boolean) from anon, public;
grant execute on function public.respond_group_join(uuid, boolean) to authenticated;
