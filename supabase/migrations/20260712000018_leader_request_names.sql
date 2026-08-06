-- ============================================================
-- 0018 Group leaders can read the person rows of people with a
-- pending join request to a group they lead — otherwise the
-- requests panel shows blank names for leader-role users.
-- ============================================================

create policy people_leader_requests_select on public.people
  for select to authenticated
  using (
    church_id = public.current_church_id()
    and exists (
      select 1
      from public.group_join_requests r
      join public.group_members gm on gm.group_id = r.group_id
      where r.person_id = people.id
        and r.status = 'pending'
        and gm.person_id = public.my_person_id()
        and gm.role = 'leader'
        and gm.left_at is null
    )
  );
