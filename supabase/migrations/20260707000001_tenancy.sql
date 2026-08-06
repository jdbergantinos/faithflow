-- ============================================================
-- 0001 Tenancy: churches, church_memberships, RLS, JWT claim hook
-- ============================================================

-- ---------- shared helpers ----------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------- churches ----------

create table public.churches (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  slug        text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  logo_url    text,
  address     text,
  city        text,
  province    text,
  timezone    text not null default 'Asia/Manila',
  locale      text not null default 'en-PH',
  plan        text not null default 'free'
              check (plan in ('free','essentials','growth','unlimited')),
  plan_limits jsonb not null default '{}',
  settings    jsonb not null default '{}',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create trigger churches_updated_at
  before update on public.churches
  for each row execute function public.set_updated_at();

-- ---------- church_memberships ----------

create table public.church_memberships (
  id          uuid primary key default gen_random_uuid(),
  church_id   uuid not null references public.churches(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  role        text not null default 'member'
              check (role in ('owner','admin','staff','group_leader','volunteer','member')),
  permissions jsonb not null default '{}',
  person_id   uuid,          -- links login → people record (FK added in Phase 1)
  is_active   boolean not null default false,  -- the user's currently selected church
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (church_id, user_id)
);

-- one active church per user
create unique index church_memberships_one_active
  on public.church_memberships (user_id) where is_active;

create index church_memberships_church_idx on public.church_memberships (church_id);

create trigger church_memberships_updated_at
  before update on public.church_memberships
  for each row execute function public.set_updated_at();

-- ---------- JWT claim helpers (used by every RLS policy) ----------

-- Tenant id from the JWT claim injected by the access token hook.
create or replace function public.current_church_id()
returns uuid
language sql
stable
as $$
  select nullif(coalesce(auth.jwt() -> 'app_metadata' ->> 'church_id',
                         auth.jwt() ->> 'church_id'), '')::uuid
$$;

create or replace function public.current_church_role()
returns text
language sql
stable
as $$
  select coalesce(auth.jwt() -> 'app_metadata' ->> 'church_role',
                  auth.jwt() ->> 'church_role')
$$;

create or replace function public.is_church_admin()
returns boolean
language sql
stable
as $$
  select public.current_church_role() in ('owner','admin')
$$;

create or replace function public.is_church_staff()
returns boolean
language sql
stable
as $$
  select public.current_church_role() in ('owner','admin','staff')
$$;

-- ---------- custom access token hook ----------
-- Injects church_id + church_role claims from the user's active membership.
-- Register in Supabase: Auth > Hooks > Custom Access Token,
-- or config.toml: [auth.hook.custom_access_token] enabled = true,
-- uri = "pg-functions://postgres/public/custom_access_token_hook"

create or replace function public.custom_access_token_hook(event jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  claims jsonb;
  active_membership record;
begin
  claims := coalesce(event -> 'claims', '{}'::jsonb);

  select m.church_id, m.role
    into active_membership
    from public.church_memberships m
   where m.user_id = (event ->> 'user_id')::uuid
     and m.is_active
   limit 1;

  if found then
    claims := jsonb_set(claims, '{church_id}', to_jsonb(active_membership.church_id::text));
    claims := jsonb_set(claims, '{church_role}', to_jsonb(active_membership.role));
  else
    claims := claims - 'church_id' - 'church_role';
  end if;

  return jsonb_set(event, '{claims}', claims);
end;
$$;

grant execute on function public.custom_access_token_hook to supabase_auth_admin;
revoke execute on function public.custom_access_token_hook from authenticated, anon, public;
grant usage on schema public to supabase_auth_admin;
grant select on public.church_memberships to supabase_auth_admin;

-- ---------- RLS ----------

alter table public.churches enable row level security;
alter table public.church_memberships enable row level security;

-- churches: visible to any member of that church (membership lookup, not the
-- claim, so the church switcher can list all of a user's churches).
create policy churches_select on public.churches
  for select to authenticated
  using (
    exists (
      select 1 from public.church_memberships m
      where m.church_id = churches.id and m.user_id = (select auth.uid())
    )
  );

-- updates/deletes only inside the active church, by privileged roles
create policy churches_update on public.churches
  for update to authenticated
  using (id = public.current_church_id() and public.is_church_admin())
  with check (id = public.current_church_id() and public.is_church_admin());

create policy churches_delete on public.churches
  for delete to authenticated
  using (id = public.current_church_id() and public.current_church_role() = 'owner');

-- inserts go through the create_church() RPC (security definer) so the owner
-- membership is created atomically; no direct insert policy on purpose.

-- memberships: users always see their own; admins see their active church's.
-- (Claim-based admin check avoids self-referential RLS recursion.)
create policy church_memberships_select on public.church_memberships
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or (church_id = public.current_church_id() and public.is_church_admin())
  );

create policy church_memberships_insert on public.church_memberships
  for insert to authenticated
  with check (
    church_id = public.current_church_id()
    and public.is_church_admin()
    and role <> 'owner'  -- ownership transfer is a deliberate future RPC
  );

create policy church_memberships_update on public.church_memberships
  for update to authenticated
  using (church_id = public.current_church_id() and public.is_church_admin())
  with check (
    church_id = public.current_church_id()
    and public.is_church_admin()
    and role <> 'owner'
  );

create policy church_memberships_delete on public.church_memberships
  for delete to authenticated
  using (
    church_id = public.current_church_id()
    and public.is_church_admin()
    and user_id <> (select auth.uid())  -- can't remove yourself
    and role <> 'owner'                 -- can't remove the owner
  );

-- ---------- RPCs ----------

-- Onboarding: create a church and its owner membership atomically,
-- and make it the caller's active church.
create or replace function public.create_church(
  p_name text,
  p_slug text,
  p_city text default null,
  p_province text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_church_id uuid;
  v_user_id uuid := (select auth.uid());
begin
  if v_user_id is null then
    raise exception 'not authenticated';
  end if;

  insert into public.churches (name, slug, city, province)
  values (p_name, p_slug, p_city, p_province)
  returning id into v_church_id;

  update public.church_memberships
     set is_active = false
   where user_id = v_user_id and is_active;

  insert into public.church_memberships (church_id, user_id, role, is_active)
  values (v_church_id, v_user_id, 'owner', true);

  return v_church_id;
end;
$$;

-- Church switcher: flip the active membership. The client must refresh its
-- session afterwards so the new church_id claim lands in the JWT.
create or replace function public.set_active_church(p_church_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
begin
  if v_user_id is null then
    raise exception 'not authenticated';
  end if;

  if not exists (
    select 1 from public.church_memberships
    where church_id = p_church_id and user_id = v_user_id
  ) then
    raise exception 'not a member of this church';
  end if;

  update public.church_memberships
     set is_active = false
   where user_id = v_user_id and is_active;

  update public.church_memberships
     set is_active = true
   where church_id = p_church_id and user_id = v_user_id;
end;
$$;

grant execute on function public.create_church(text, text, text, text) to authenticated;
grant execute on function public.set_active_church(uuid) to authenticated;
revoke execute on function public.create_church(text, text, text, text) from anon, public;
revoke execute on function public.set_active_church(uuid) from anon, public;
