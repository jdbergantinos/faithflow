-- ============================================================
-- 0022 Member event RSVP: logged-in members register for events
-- from the portal, linked to their person record. Capacity/waitlist
-- handled atomically (mirrors the public register_for_event RPC).
-- ============================================================

-- members can read their own registrations (portal "Registered" list)
create policy event_registrations_self_select on public.event_registrations
  for select to authenticated
  using (church_id = public.current_church_id()
         and person_id = public.my_person_id());

-- RSVP: registers the member (qty 1) for a member-visible open event.
-- Returns the resulting status ('confirmed' | 'waitlist'); idempotent
-- (returns the existing status if already registered).
create or replace function public.rsvp_to_event(p_event_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_person uuid := public.my_person_id();
  v_church uuid := public.current_church_id();
  v_event record;
  v_confirmed bigint;
  v_status text := 'confirmed';
  v_existing record;
begin
  if v_person is null then
    raise exception 'no linked person record';
  end if;

  select * into v_event from public.events
   where id = p_event_id and church_id = v_church
   for update;
  if not found
     or v_event.visibility not in ('public', 'members')
     or not v_event.registration_open then
    raise exception 'registration closed';
  end if;

  select * into v_existing from public.event_registrations
   where event_id = p_event_id and person_id = v_person
     and status <> 'cancelled'
   limit 1;
  if found then
    return v_existing.status;
  end if;

  if v_event.capacity is not null then
    select coalesce(sum(quantity), 0) into v_confirmed
      from public.event_registrations
     where event_id = p_event_id and status = 'confirmed';
    if v_confirmed + 1 > v_event.capacity then
      v_status := 'waitlist';
    end if;
  end if;

  -- reactivate a prior cancelled row, else create one
  update public.event_registrations
     set status = v_status, quantity = 1, updated_at = now()
   where event_id = p_event_id and person_id = v_person and status = 'cancelled';
  if not found then
    insert into public.event_registrations
      (church_id, event_id, person_id, quantity, status)
    values (v_church, p_event_id, v_person, 1, v_status);
  end if;

  return v_status;
end;
$$;

revoke execute on function public.rsvp_to_event(uuid) from anon, public;
grant execute on function public.rsvp_to_event(uuid) to authenticated;

-- Cancel the member's own RSVP.
create or replace function public.cancel_rsvp(p_event_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_person uuid := public.my_person_id();
begin
  if v_person is null then
    raise exception 'no linked person record';
  end if;
  update public.event_registrations
     set status = 'cancelled', updated_at = now()
   where event_id = p_event_id
     and person_id = v_person
     and status <> 'cancelled'
     and church_id = public.current_church_id();
end;
$$;

revoke execute on function public.cancel_rsvp(uuid) from anon, public;
grant execute on function public.cancel_rsvp(uuid) to authenticated;
