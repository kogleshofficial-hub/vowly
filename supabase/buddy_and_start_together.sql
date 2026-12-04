create table if not exists public.squad_buddies (
  id uuid primary key default gen_random_uuid(),
  squad_id uuid not null references public.squads(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  buddy_id uuid not null references public.profiles(id) on delete cascade,
  week_start_date date not null,
  pairing_mode text not null default 'keep' check (pairing_mode in ('keep', 'auto_rotate', 'manual')),
  created_at timestamptz not null default now(),
  constraint squad_buddies_not_self check (user_id <> buddy_id),
  constraint squad_buddies_user_week_unique unique (squad_id, user_id, week_start_date)
);

create index if not exists squad_buddies_buddy_week_idx on public.squad_buddies (buddy_id, week_start_date desc);
alter table public.squad_buddies enable row level security;
drop policy if exists "Squad members read their buddy pairings" on public.squad_buddies;
create policy "Squad members read their buddy pairings" on public.squad_buddies
for select to authenticated
using (
  (user_id = (select auth.uid()) or buddy_id = (select auth.uid()))
  and exists (
    select 1 from public.squad_members sm
    where sm.squad_id = squad_buddies.squad_id
      and sm.user_id = (select auth.uid()) and sm.status = 'active'
  )
);
drop policy if exists "Members manage their own buddy pairing" on public.squad_buddies;
create policy "Members manage their own buddy pairing" on public.squad_buddies
for all to authenticated
using (
  user_id = (select auth.uid())
  and exists (
    select 1 from public.squad_members sm
    where sm.squad_id = squad_buddies.squad_id
      and sm.user_id = (select auth.uid()) and sm.status = 'active'
  )
)
with check (
  user_id = (select auth.uid())
  and buddy_id <> (select auth.uid())
  and exists (
    select 1 from public.squad_members me
    join public.squad_members buddy on buddy.squad_id = me.squad_id
    where me.squad_id = squad_buddies.squad_id
      and me.user_id = (select auth.uid()) and me.status = 'active'
      and buddy.user_id = squad_buddies.buddy_id and buddy.status = 'active'
  )
);
grant select, insert, update on public.squad_buddies to authenticated;

create table if not exists public.buddy_pings (
  id uuid primary key default gen_random_uuid(),
  squad_id uuid not null references public.squads(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  prompt_text text not null default 'You good?',
  reply_text text,
  created_at timestamptz not null default now(),
  constraint buddy_pings_not_self check (sender_id <> recipient_id)
);
create index if not exists buddy_pings_recipient_created_idx on public.buddy_pings (recipient_id, created_at desc);
alter table public.buddy_pings enable row level security;
drop policy if exists "Only ping participants can read private pings" on public.buddy_pings;
create policy "Only ping participants can read private pings" on public.buddy_pings
for select to authenticated
using ((select auth.uid()) = sender_id or (select auth.uid()) = recipient_id);
drop policy if exists "A buddy can send a paired private ping" on public.buddy_pings;
create policy "A buddy can send a paired private ping" on public.buddy_pings
for insert to authenticated
with check (
  sender_id = (select auth.uid())
  and exists (
    select 1 from public.squad_members sender
    join public.squad_members recipient on recipient.squad_id = sender.squad_id
    where sender.squad_id = buddy_pings.squad_id
      and sender.user_id = buddy_pings.sender_id and sender.status = 'active'
      and recipient.user_id = buddy_pings.recipient_id and recipient.status = 'active'
  )
  and exists (
    select 1 from public.squad_buddies pairing
    where pairing.squad_id = buddy_pings.squad_id
      and pairing.week_start_date between date_trunc('week', now())::date - 1 and date_trunc('week', now())::date + 1
      and ((pairing.user_id = buddy_pings.sender_id and pairing.buddy_id = buddy_pings.recipient_id)
        or (pairing.user_id = buddy_pings.recipient_id and pairing.buddy_id = buddy_pings.sender_id))
  )
);
drop policy if exists "Only ping participants can update private pings" on public.buddy_pings;
create policy "Only ping participants can update private pings" on public.buddy_pings
for update to authenticated
using ((select auth.uid()) = sender_id or (select auth.uid()) = recipient_id)
with check ((select auth.uid()) = sender_id or (select auth.uid()) = recipient_id);
grant select, insert on public.buddy_pings to authenticated;
grant update (reply_text) on public.buddy_pings to authenticated;

create table if not exists public.focus_sessions (
  id uuid primary key default gen_random_uuid(),
  squad_id uuid references public.squads(id) on delete cascade,
  host_id uuid not null references public.profiles(id) on delete cascade,
  activity_title text not null check (char_length(activity_title) between 2 and 120),
  duration_minutes integer not null default 20 check (duration_minutes in (15, 20, 25, 45)),
  room_scope text not null default 'squad' check (room_scope in ('squad', 'open_community')),
  starts_at timestamptz not null default now(),
  ends_at timestamptz not null,
  status text not null default 'active' check (status in ('active', 'completed')),
  constraint focus_sessions_valid_window check (ends_at > starts_at)
);
create index if not exists focus_sessions_active_scope_idx on public.focus_sessions (status, room_scope, ends_at desc);
create index if not exists focus_sessions_squad_active_idx on public.focus_sessions (squad_id, status, ends_at desc);
alter table public.focus_sessions enable row level security;
drop policy if exists "Members can read squad sessions and community sessions" on public.focus_sessions;
create policy "Members can read squad sessions and community sessions" on public.focus_sessions
for select to authenticated
using (
  room_scope = 'open_community'
  or exists (
    select 1 from public.squad_members sm
    where sm.squad_id = focus_sessions.squad_id
      and sm.user_id = (select auth.uid()) and sm.status = 'active'
  )
);
drop policy if exists "Members can host permitted focus sessions" on public.focus_sessions;
create policy "Members can host permitted focus sessions" on public.focus_sessions
for insert to authenticated
with check (
  host_id = (select auth.uid())
  and (
    (room_scope = 'open_community' and (squad_id is null or exists (
      select 1 from public.squad_members sm
      where sm.squad_id = focus_sessions.squad_id
        and sm.user_id = (select auth.uid()) and sm.status = 'active'
    )))
    or
    (room_scope = 'squad' and squad_id is not null and exists (
      select 1 from public.squad_members sm
      where sm.squad_id = focus_sessions.squad_id
        and sm.user_id = (select auth.uid()) and sm.status = 'active'
    ))
  )
);
drop policy if exists "Hosts can complete their focus sessions" on public.focus_sessions;
create policy "Hosts can complete their focus sessions" on public.focus_sessions
for update to authenticated
using (host_id = (select auth.uid()))
with check (host_id = (select auth.uid()));
grant select, insert, update on public.focus_sessions to authenticated;

create table if not exists public.focus_session_participants (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.focus_sessions(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  personal_goal text,
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  constraint focus_session_participants_unique unique (session_id, user_id),
  constraint focus_session_goal_length check (personal_goal is null or char_length(personal_goal) <= 120)
);
create index if not exists focus_session_participants_session_idx on public.focus_session_participants (session_id, joined_at);
alter table public.focus_session_participants enable row level security;
drop policy if exists "Participants can read visible session rosters" on public.focus_session_participants;
create policy "Participants can read visible session rosters" on public.focus_session_participants
for select to authenticated
using (exists (
  select 1 from public.focus_sessions fs
  where fs.id = focus_session_participants.session_id
));
drop policy if exists "Members can join visible focus sessions" on public.focus_session_participants;
create policy "Members can join visible focus sessions" on public.focus_session_participants
for insert to authenticated
with check (
  user_id = (select auth.uid())
  and exists (select 1 from public.focus_sessions fs where fs.id = focus_session_participants.session_id and fs.status = 'active')
);
drop policy if exists "Members can update their own participation" on public.focus_session_participants;
create policy "Members can update their own participation" on public.focus_session_participants
for update to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));
grant select, insert on public.focus_session_participants to authenticated;
grant update (left_at, personal_goal) on public.focus_session_participants to authenticated;

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'focus_sessions') then
    alter publication supabase_realtime add table public.focus_sessions;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'focus_session_participants') then
    alter publication supabase_realtime add table public.focus_session_participants;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'squad_buddies') then
    alter publication supabase_realtime add table public.squad_buddies;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'buddy_pings') then
    alter publication supabase_realtime add table public.buddy_pings;
  end if;
end $$;
