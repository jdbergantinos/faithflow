-- ============================================================
-- 0024 Prayer wall: members share prayer requests (opt-in per post:
-- church-wide or private/pastoral, optionally anonymous) and others
-- tap "I prayed". Pray count is denormalized via trigger.
-- ============================================================

create table public.prayer_requests (
  id           uuid primary key default gen_random_uuid(),
  church_id    uuid not null references public.churches(id) on delete cascade,
  person_id    uuid not null references public.people(id) on delete cascade,
  body         text not null,
  is_anonymous boolean not null default false,
  visibility   text not null default 'church'
               check (visibility in ('church', 'private')),
  status       text not null default 'open'
               check (status in ('open', 'answered')),
  pray_count   int not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index prayer_requests_wall_idx
  on public.prayer_requests (church_id, status, created_at desc);

create trigger prayer_requests_updated_at
  before update on public.prayer_requests
  for each row execute function public.set_updated_at();

create table public.prayer_reactions (
  id         uuid primary key default gen_random_uuid(),
  church_id  uuid not null references public.churches(id) on delete cascade,
  prayer_id  uuid not null references public.prayer_requests(id) on delete cascade,
  person_id  uuid not null references public.people(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (prayer_id, person_id)
);

alter table public.prayer_requests enable row level security;
alter table public.prayer_reactions enable row level security;

-- staff see/moderate everything; members see church-wide posts + their own
create policy prayer_requests_staff_all on public.prayer_requests
  for all to authenticated
  using (church_id = public.current_church_id() and public.is_church_staff())
  with check (church_id = public.current_church_id() and public.is_church_staff());

create policy prayer_requests_member_select on public.prayer_requests
  for select to authenticated
  using (
    church_id = public.current_church_id()
    and (
      (visibility = 'church' and public.my_person_id() is not null)
      or person_id = public.my_person_id()
    )
  );

create policy prayer_requests_member_insert on public.prayer_requests
  for insert to authenticated
  with check (church_id = public.current_church_id()
              and person_id = public.my_person_id());

-- author can update/delete their own (mark answered, remove)
create policy prayer_requests_author_update on public.prayer_requests
  for update to authenticated
  using (church_id = public.current_church_id()
         and person_id = public.my_person_id())
  with check (church_id = public.current_church_id()
              and person_id = public.my_person_id());

create policy prayer_requests_author_delete on public.prayer_requests
  for delete to authenticated
  using (church_id = public.current_church_id()
         and person_id = public.my_person_id());

-- reactions: a member manages their own; the count is denormalized
create policy prayer_reactions_self_select on public.prayer_reactions
  for select to authenticated
  using (church_id = public.current_church_id()
         and person_id = public.my_person_id());

create policy prayer_reactions_self_insert on public.prayer_reactions
  for insert to authenticated
  with check (church_id = public.current_church_id()
              and person_id = public.my_person_id());

create policy prayer_reactions_self_delete on public.prayer_reactions
  for delete to authenticated
  using (church_id = public.current_church_id()
         and person_id = public.my_person_id());

-- keep pray_count in sync (SECURITY DEFINER: reactions RLS is self-only)
create or replace function public.bump_prayer_count()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    update public.prayer_requests
       set pray_count = pray_count + 1 where id = new.prayer_id;
    return new;
  else
    update public.prayer_requests
       set pray_count = greatest(0, pray_count - 1) where id = old.prayer_id;
    return old;
  end if;
end
$$;

create trigger prayer_reactions_count_ins
  after insert on public.prayer_reactions
  for each row execute function public.bump_prayer_count();

create trigger prayer_reactions_count_del
  after delete on public.prayer_reactions
  for each row execute function public.bump_prayer_count();
