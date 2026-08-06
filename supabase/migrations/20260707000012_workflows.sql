-- ============================================================
-- 0012 Workflow engine (spec §4.3, §5.10): trigger → condition →
-- ordered steps. DB triggers enqueue workflow_runs; the app cron
-- runner executes due steps.
-- ============================================================

create table public.workflows (
  id             uuid primary key default gen_random_uuid(),
  church_id      uuid not null references public.churches(id) on delete cascade,
  name           text not null,
  trigger_type   text not null check (trigger_type in
                 ('person_created','first_visit','tag_added','event_registered',
                  'gift_received','milestone_reached','date_based')),
  trigger_config jsonb not null default '{}',  -- {"tag_name":...} | {"milestone_key":...} | {"rule":"birthday"|"missed_3_sundays"}
  conditions     jsonb not null default '{}',
  is_active      boolean not null default true,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create index workflows_church_idx on public.workflows (church_id, trigger_type) where is_active;

create trigger workflows_updated_at
  before update on public.workflows
  for each row execute function public.set_updated_at();

create table public.workflow_steps (
  id            uuid primary key default gen_random_uuid(),
  church_id     uuid not null references public.churches(id) on delete cascade,
  workflow_id   uuid not null references public.workflows(id) on delete cascade,
  sort_order    int not null,
  action_type   text not null check (action_type in
                ('create_task','send_email','add_tag')),
  action_config jsonb not null default '{}',
  wait_days     int not null default 0 check (wait_days >= 0),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (workflow_id, sort_order)
);

create trigger workflow_steps_updated_at
  before update on public.workflow_steps
  for each row execute function public.set_updated_at();

create table public.workflow_runs (
  id           uuid primary key default gen_random_uuid(),
  church_id    uuid not null references public.churches(id) on delete cascade,
  workflow_id  uuid not null references public.workflows(id) on delete cascade,
  person_id    uuid not null references public.people(id) on delete cascade,
  current_step int not null default 0,
  status       text not null default 'running'
               check (status in ('running','completed','cancelled','failed')),
  next_run_at  timestamptz not null default now(),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index workflow_runs_due_idx on public.workflow_runs (next_run_at) where status = 'running';
create index workflow_runs_person_idx on public.workflow_runs (workflow_id, person_id);

create trigger workflow_runs_updated_at
  before update on public.workflow_runs
  for each row execute function public.set_updated_at();

-- follow_up_tasks.workflow_run_id was created in 0005 without its FK
alter table public.follow_up_tasks
  add constraint follow_up_tasks_workflow_run_id_fkey
  foreign key (workflow_run_id) references public.workflow_runs(id) on delete set null;

-- ---------- RLS ----------

alter table public.workflows enable row level security;
alter table public.workflow_steps enable row level security;
alter table public.workflow_runs enable row level security;

create policy workflows_staff_all on public.workflows
  for all to authenticated
  using (church_id = public.current_church_id() and public.is_church_staff())
  with check (church_id = public.current_church_id() and public.is_church_staff());

create policy workflow_steps_staff_all on public.workflow_steps
  for all to authenticated
  using (church_id = public.current_church_id() and public.is_church_staff())
  with check (church_id = public.current_church_id() and public.is_church_staff());

create policy workflow_runs_staff_all on public.workflow_runs
  for all to authenticated
  using (church_id = public.current_church_id() and public.is_church_staff())
  with check (church_id = public.current_church_id() and public.is_church_staff());

-- ---------- enqueue triggers ----------
-- One run per (workflow, person); duplicates are skipped so re-triggers
-- (e.g. tag removed and re-added) don't spam people.

create or replace function public.enqueue_workflow_runs(
  p_church_id uuid,
  p_person_id uuid,
  p_trigger_type text,
  p_match_key text default null,   -- tag name / milestone key / event id
  p_match_field text default null  -- which trigger_config key to compare
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.workflow_runs (church_id, workflow_id, person_id)
  select w.church_id, w.id, p_person_id
  from public.workflows w
  where w.church_id = p_church_id
    and w.is_active
    and w.trigger_type = p_trigger_type
    and (
      p_match_field is null
      or coalesce(w.trigger_config ->> p_match_field, '') = ''
      or w.trigger_config ->> p_match_field = p_match_key
    )
    and not exists (
      select 1 from public.workflow_runs r
      where r.workflow_id = w.id and r.person_id = p_person_id
    );
end;
$$;

create or replace function public.trg_people_workflows()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.enqueue_workflow_runs(new.church_id, new.id, 'person_created');
  if new.member_status = 'visitor' or new.first_visit_date is not null then
    perform public.enqueue_workflow_runs(new.church_id, new.id, 'first_visit');
  end if;
  return new;
end;
$$;

create trigger people_workflows
  after insert on public.people
  for each row execute function public.trg_people_workflows();

create or replace function public.trg_person_tags_workflows()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tag_name text;
begin
  select name into v_tag_name from public.tags where id = new.tag_id;
  perform public.enqueue_workflow_runs(
    new.church_id, new.person_id, 'tag_added', v_tag_name, 'tag_name');
  return new;
end;
$$;

create trigger person_tags_workflows
  after insert on public.person_tags
  for each row execute function public.trg_person_tags_workflows();

create or replace function public.trg_event_registrations_workflows()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.person_id is not null then
    perform public.enqueue_workflow_runs(
      new.church_id, new.person_id, 'event_registered', new.event_id::text, 'event_id');
  end if;
  return new;
end;
$$;

create trigger event_registrations_workflows
  after insert on public.event_registrations
  for each row execute function public.trg_event_registrations_workflows();

create or replace function public.trg_person_milestones_workflows()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_key text;
begin
  select key into v_key from public.milestone_defs where id = new.milestone_def_id;
  perform public.enqueue_workflow_runs(
    new.church_id, new.person_id, 'milestone_reached', v_key, 'milestone_key');
  return new;
end;
$$;

create trigger person_milestones_workflows
  after insert on public.person_milestones
  for each row execute function public.trg_person_milestones_workflows();

create or replace function public.trg_donations_workflows()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.person_id is not null and new.status = 'succeeded' then
    perform public.enqueue_workflow_runs(new.church_id, new.person_id, 'gift_received');
  end if;
  return new;
end;
$$;

create trigger donations_workflows
  after insert on public.donations
  for each row execute function public.trg_donations_workflows();
