-- ============================================================
-- 0002 People module: households, people, tags, notes,
-- custom field definitions (spec §5.2)
-- ============================================================

create extension if not exists pg_trgm;

-- ---------- households ----------

create table public.households (
  id         uuid primary key default gen_random_uuid(),
  church_id  uuid not null references public.churches(id) on delete cascade,
  name       text not null,
  address    text,
  city       text,
  province   text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index households_church_idx on public.households (church_id);

create trigger households_updated_at
  before update on public.households
  for each row execute function public.set_updated_at();

-- ---------- people ----------

create table public.people (
  id               uuid primary key default gen_random_uuid(),
  church_id        uuid not null references public.churches(id) on delete cascade,
  household_id     uuid references public.households(id) on delete set null,
  first_name       text not null,
  last_name        text not null,
  nickname         text,
  gender           text check (gender in ('male','female')),
  birthdate        date,
  email            text,
  phone            text,  -- normalized +63 format (see @faithflow/core normalizePhonePH)
  photo_url        text,
  marital_status   text check (marital_status in ('single','married','widowed','separated')),
  occupation       text,
  member_status    text not null default 'visitor'
                   check (member_status in ('visitor','regular','member','inactive')),
  household_role   text check (household_role in ('head','spouse','child','other')),
  custom_fields    jsonb not null default '{}',
  first_visit_date date,
  joined_date      date,
  archived_at      timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index people_church_last_name_idx on public.people (church_id, last_name);
create index people_church_phone_idx on public.people (church_id, phone);
create index people_church_status_idx on public.people (church_id, member_status);
create index people_name_trgm_idx on public.people
  using gin ((first_name || ' ' || last_name) gin_trgm_ops);

create trigger people_updated_at
  before update on public.people
  for each row execute function public.set_updated_at();

-- link membership logins to people records (declared in 0001, FK added now)
alter table public.church_memberships
  add constraint church_memberships_person_id_fkey
  foreign key (person_id) references public.people(id) on delete set null;

-- ---------- tags ----------

create table public.tags (
  id         uuid primary key default gen_random_uuid(),
  church_id  uuid not null references public.churches(id) on delete cascade,
  name       text not null,
  color      text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (church_id, name)
);

create trigger tags_updated_at
  before update on public.tags
  for each row execute function public.set_updated_at();

create table public.person_tags (
  church_id  uuid not null references public.churches(id) on delete cascade,
  person_id  uuid not null references public.people(id) on delete cascade,
  tag_id     uuid not null references public.tags(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (person_id, tag_id)
);

create index person_tags_tag_idx on public.person_tags (tag_id);

-- ---------- notes ----------

create table public.notes (
  id             uuid primary key default gen_random_uuid(),
  church_id      uuid not null references public.churches(id) on delete cascade,
  person_id      uuid not null references public.people(id) on delete cascade,
  author_user_id uuid not null references auth.users(id) on delete cascade,
  body           text not null,
  visibility     text not null default 'staff' check (visibility in ('staff','leaders','private')),
  category       text check (category in ('pastoral','prayer','follow_up','general')),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create index notes_person_idx on public.notes (person_id, created_at desc);

create trigger notes_updated_at
  before update on public.notes
  for each row execute function public.set_updated_at();

-- ---------- custom field definitions ----------

create table public.custom_field_defs (
  id         uuid primary key default gen_random_uuid(),
  church_id  uuid not null references public.churches(id) on delete cascade,
  key        text not null,
  label      text not null,
  type       text not null check (type in ('text','number','date','boolean','select')),
  options    jsonb not null default '[]',
  module     text not null default 'people',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (church_id, module, key)
);

create trigger custom_field_defs_updated_at
  before update on public.custom_field_defs
  for each row execute function public.set_updated_at();

-- ---------- RLS ----------
-- Phase 1 access model: owner/admin/staff manage the People module.
-- group_leader read access arrives with the Groups module where it is
-- scoped to their groups; member-facing access arrives with the portal.

alter table public.households enable row level security;
alter table public.people enable row level security;
alter table public.tags enable row level security;
alter table public.person_tags enable row level security;
alter table public.notes enable row level security;
alter table public.custom_field_defs enable row level security;

create policy households_staff_all on public.households
  for all to authenticated
  using (church_id = public.current_church_id() and public.is_church_staff())
  with check (church_id = public.current_church_id() and public.is_church_staff());

create policy people_staff_all on public.people
  for all to authenticated
  using (church_id = public.current_church_id() and public.is_church_staff())
  with check (church_id = public.current_church_id() and public.is_church_staff());

create policy tags_staff_all on public.tags
  for all to authenticated
  using (church_id = public.current_church_id() and public.is_church_staff())
  with check (church_id = public.current_church_id() and public.is_church_staff());

create policy person_tags_staff_all on public.person_tags
  for all to authenticated
  using (church_id = public.current_church_id() and public.is_church_staff())
  with check (church_id = public.current_church_id() and public.is_church_staff());

-- notes: staff see staff/leaders notes; private notes are author-only.
create policy notes_select on public.notes
  for select to authenticated
  using (
    church_id = public.current_church_id()
    and public.is_church_staff()
    and (visibility <> 'private' or author_user_id = (select auth.uid()))
  );

create policy notes_insert on public.notes
  for insert to authenticated
  with check (
    church_id = public.current_church_id()
    and public.is_church_staff()
    and author_user_id = (select auth.uid())
  );

-- authors manage their own notes; admins can delete anything non-private.
create policy notes_update on public.notes
  for update to authenticated
  using (
    church_id = public.current_church_id()
    and author_user_id = (select auth.uid())
  )
  with check (
    church_id = public.current_church_id()
    and author_user_id = (select auth.uid())
  );

create policy notes_delete on public.notes
  for delete to authenticated
  using (
    church_id = public.current_church_id()
    and (
      author_user_id = (select auth.uid())
      or (public.is_church_admin() and visibility <> 'private')
    )
  );

create policy custom_field_defs_select on public.custom_field_defs
  for select to authenticated
  using (church_id = public.current_church_id() and public.is_church_staff());

create policy custom_field_defs_write on public.custom_field_defs
  for insert to authenticated
  with check (church_id = public.current_church_id() and public.is_church_admin());

create policy custom_field_defs_update on public.custom_field_defs
  for update to authenticated
  using (church_id = public.current_church_id() and public.is_church_admin())
  with check (church_id = public.current_church_id() and public.is_church_admin());

create policy custom_field_defs_delete on public.custom_field_defs
  for delete to authenticated
  using (church_id = public.current_church_id() and public.is_church_admin());
