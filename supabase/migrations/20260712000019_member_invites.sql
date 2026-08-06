-- ============================================================
-- 0019 Member invites: staff generate a single-use link that
-- creates the member's church membership AND links it to their
-- person record when claimed — the missing "join my church" path.
-- ============================================================

create table public.member_invites (
  id         uuid primary key default gen_random_uuid(),
  church_id  uuid not null references public.churches(id) on delete cascade,
  person_id  uuid not null references public.people(id) on delete cascade,
  token      text not null unique,
  role       text not null default 'member'
             check (role in ('member','volunteer','group_leader')),
  created_by uuid,
  expires_at timestamptz not null default now() + interval '14 days',
  claimed_at timestamptz,
  claimed_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index member_invites_church_idx on public.member_invites (church_id, person_id);

create trigger member_invites_updated_at
  before update on public.member_invites
  for each row execute function public.set_updated_at();

alter table public.member_invites enable row level security;

create policy member_invites_staff_all on public.member_invites
  for all to authenticated
  using (church_id = public.current_church_id() and public.is_church_staff())
  with check (church_id = public.current_church_id() and public.is_church_staff());

-- Public landing page info: who is invited to which church. Requires
-- knowing the token, which is the invite itself.
create or replace function public.get_invite_info(p_token text)
returns table (church_name text, first_name text, expires_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select c.name, p.first_name, i.expires_at
  from public.member_invites i
  join public.churches c on c.id = i.church_id
  join public.people p on p.id = i.person_id
  where i.token = p_token
    and i.claimed_at is null
    and i.expires_at > now()
$$;

grant execute on function public.get_invite_info(text) to anon, authenticated;

-- Claim: the signed-in user becomes a member of the invite's church,
-- linked to the invite's person record. Single-use, expiring.
create or replace function public.claim_invite(p_token text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_inv public.member_invites%rowtype;
  v_existing_person uuid;
begin
  if v_user is null then
    raise exception 'not authenticated';
  end if;

  select * into v_inv
  from public.member_invites i
  where i.token = p_token and i.claimed_at is null and i.expires_at > now()
  for update;
  if v_inv.id is null then
    raise exception 'invalid or expired invite';
  end if;

  -- the person must not already belong to another login
  if exists (select 1 from public.church_memberships m
             where m.church_id = v_inv.church_id
               and m.person_id = v_inv.person_id) then
    raise exception 'person already linked to a login';
  end if;

  if exists (select 1 from public.church_memberships m
             where m.church_id = v_inv.church_id and m.user_id = v_user) then
    -- login already belongs to this church: only allow linking when
    -- it isn't linked to some other person record
    select m.person_id into v_existing_person
    from public.church_memberships m
    where m.church_id = v_inv.church_id and m.user_id = v_user;
    if v_existing_person is not null then
      raise exception 'login already linked to another member';
    end if;
    update public.church_memberships
       set person_id = v_inv.person_id
     where church_id = v_inv.church_id and user_id = v_user;
  else
    -- new membership becomes the active church for this login
    update public.church_memberships
       set is_active = false
     where user_id = v_user and is_active;
    insert into public.church_memberships (church_id, user_id, role, person_id, is_active)
    values (v_inv.church_id, v_user, v_inv.role, v_inv.person_id, true);
  end if;

  update public.member_invites
     set claimed_at = now(), claimed_by = v_user
   where id = v_inv.id;

  return v_inv.church_id;
end
$$;

revoke execute on function public.claim_invite(text) from anon, public;
grant execute on function public.claim_invite(text) to authenticated;
