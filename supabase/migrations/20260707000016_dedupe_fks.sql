-- ============================================================
-- 0016 Drop redundant single-column FKs superseded by the
-- composite (id, church_id) FKs added in 0014. The composite FK
-- already guarantees the referenced row exists AND shares the
-- tenant, so the single-column FK adds nothing — and the second
-- FK path made PostgREST/type-gen embeds ambiguous
-- (select("group_members(count)") etc. inferred as errors).
-- ============================================================

alter table public.group_members
  drop constraint group_members_group_id_fkey;

alter table public.group_meetings
  drop constraint group_meetings_group_id_fkey;

alter table public.person_tags
  drop constraint person_tags_person_id_fkey;

alter table public.person_tags
  drop constraint person_tags_tag_id_fkey;

alter table public.donations
  drop constraint donations_fund_id_fkey;
