-- ============================================================
-- 0014 Tenant FK hardening. RLS checks the row's own church_id,
-- but a plain FK happily accepts another church's fund/group/tag
-- id. Composite (id, church_id) FKs make cross-tenant references
-- impossible at the constraint level (caught by the RLS suite).
-- ============================================================

alter table public.funds
  add constraint funds_id_church_unique unique (id, church_id);
alter table public.donations
  add constraint donations_fund_church_fkey
  foreign key (fund_id, church_id) references public.funds(id, church_id);

alter table public.groups
  add constraint groups_id_church_unique unique (id, church_id);
alter table public.group_members
  add constraint group_members_group_church_fkey
  foreign key (group_id, church_id) references public.groups(id, church_id);
alter table public.group_meetings
  add constraint group_meetings_group_church_fkey
  foreign key (group_id, church_id) references public.groups(id, church_id);

alter table public.people
  add constraint people_id_church_unique unique (id, church_id);
alter table public.person_tags
  add constraint person_tags_person_church_fkey
  foreign key (person_id, church_id) references public.people(id, church_id);

alter table public.tags
  add constraint tags_id_church_unique unique (id, church_id);
alter table public.person_tags
  add constraint person_tags_tag_church_fkey
  foreign key (tag_id, church_id) references public.tags(id, church_id);
