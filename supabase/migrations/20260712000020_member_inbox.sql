-- ============================================================
-- 0020 Member ↔ staff inbox: conversation threads started by
-- members, answered by staff, with bell notifications on reply.
-- ============================================================

create table public.conversations (
  id              uuid primary key default gen_random_uuid(),
  church_id       uuid not null references public.churches(id) on delete cascade,
  person_id       uuid not null references public.people(id) on delete cascade,
  subject         text not null,
  category        text not null default 'other'
                  check (category in ('prayer','question','pastoral','other')),
  status          text not null default 'open' check (status in ('open','closed')),
  last_message_at timestamptz not null default now(),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index conversations_inbox_idx
  on public.conversations (church_id, status, last_message_at desc);
create index conversations_person_idx
  on public.conversations (church_id, person_id);

create trigger conversations_updated_at
  before update on public.conversations
  for each row execute function public.set_updated_at();

create table public.conversation_messages (
  id              uuid primary key default gen_random_uuid(),
  church_id       uuid not null references public.churches(id) on delete cascade,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender          text not null check (sender in ('member','staff')),
  sender_user_id  uuid,
  body            text not null,
  created_at      timestamptz not null default now()
);

create index conversation_messages_thread_idx
  on public.conversation_messages (conversation_id, created_at);

alter table public.conversations enable row level security;
alter table public.conversation_messages enable row level security;

create policy conversations_staff_all on public.conversations
  for all to authenticated
  using (church_id = public.current_church_id() and public.is_church_staff())
  with check (church_id = public.current_church_id() and public.is_church_staff());

create policy conversations_member_select on public.conversations
  for select to authenticated
  using (church_id = public.current_church_id()
         and person_id = public.my_person_id());

create policy conversations_member_insert on public.conversations
  for insert to authenticated
  with check (church_id = public.current_church_id()
              and person_id = public.my_person_id());

create policy conversation_messages_staff_all on public.conversation_messages
  for all to authenticated
  using (church_id = public.current_church_id() and public.is_church_staff())
  with check (church_id = public.current_church_id() and public.is_church_staff());

create policy conversation_messages_member_select on public.conversation_messages
  for select to authenticated
  using (
    church_id = public.current_church_id()
    and exists (
      select 1 from public.conversations c
      where c.id = conversation_messages.conversation_id
        and c.person_id = public.my_person_id()
    )
  );

create policy conversation_messages_member_insert on public.conversation_messages
  for insert to authenticated
  with check (
    church_id = public.current_church_id()
    and sender = 'member'
    and exists (
      select 1 from public.conversations c
      where c.id = conversation_messages.conversation_id
        and c.person_id = public.my_person_id()
    )
  );

-- Every new message bumps the thread; a member reply reopens a closed
-- thread. SECURITY DEFINER because members have no UPDATE right on
-- conversations — this is the one sanctioned side effect.
create or replace function public.bump_conversation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.conversations
     set last_message_at = now(),
         status = case when new.sender = 'member' then 'open' else status end
   where id = new.conversation_id;
  return new;
end
$$;

create trigger conversation_messages_bump
  after insert on public.conversation_messages
  for each row execute function public.bump_conversation();

-- staff replies notify the member through the existing bell
alter table public.notifications drop constraint notifications_type_check;
alter table public.notifications add constraint notifications_type_check
  check (type in ('announcement','join_request','join_approved',
                  'join_declined','serving','message'));
