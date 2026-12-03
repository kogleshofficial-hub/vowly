-- VOWLY viral growth: invite landing, private nudges, and opt-in public squad discovery.
alter table public.squads
  add column if not exists is_public boolean not null default false,
  add column if not exists category text not null default 'Builders';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'squads_category_allowed'
      and conrelid = 'public.squads'::regclass
  ) then
    alter table public.squads
      add constraint squads_category_allowed
      check (category in ('Study & Exams', '5AM Club', 'Fitness', 'Builders'));
  end if;
end;
$$;

create index if not exists squads_open_discovery_idx
  on public.squads(is_public, status, squad_streak desc)
  where is_public = true and status = 'active';

create table if not exists public.squad_nudges (
  id uuid primary key default gen_random_uuid(),
  squad_id uuid not null references public.squads(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  constraint squad_nudges_not_self check (sender_id <> recipient_id)
);

create index if not exists squad_nudges_recipient_unread_idx
  on public.squad_nudges(recipient_id, created_at desc)
  where read_at is null;

alter table public.squad_nudges enable row level security;
revoke all on public.squad_nudges from public, anon;
grant select on public.squad_nudges to authenticated;
drop policy if exists squad_nudges_recipient_read on public.squad_nudges;
create policy squad_nudges_recipient_read on public.squad_nudges
for select to authenticated
using (recipient_id = (select auth.uid()));

-- Preserve the existing 4-person squad ceiling for code-based joins.
create or replace function private.join_squad_by_code(p_invite_code text, p_habit text)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_user uuid := (select auth.uid());
  v_squad uuid;
  v_members integer;
begin
  if v_user is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if upper(trim(p_invite_code)) !~ '^[A-Z0-9]{6}$'
     or char_length(trim(p_habit)) not between 3 and 120 then
    raise exception 'Invalid invite details' using errcode = '22023';
  end if;
  if exists (select 1 from public.squad_members where user_id = v_user and status = 'active') then
    raise exception 'You already belong to an active squad' using errcode = '23505';
  end if;

  select id into v_squad
  from public.squads
  where invite_code = upper(trim(p_invite_code))
    and status = 'active'
    and is_paid_mode = false
    and stake_amount_cents = 0
  for update;

  if v_squad is null then
    raise exception 'Invite code not found' using errcode = 'P0002';
  end if;

  select count(*)::integer into v_members
  from public.squad_members
  where squad_id = v_squad and status = 'active';
  if v_members >= 4 then
    raise exception 'This squad is full' using errcode = '23514';
  end if;

  insert into public.squad_members(squad_id, user_id, habit_title)
  values (v_squad, v_user, trim(p_habit));
  return v_squad;
end;
$$;

revoke all on function private.join_squad_by_code(text, text) from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.join_squad_by_code(text, text) to authenticated;

create or replace function public.join_squad_by_code(p_invite_code text, p_habit text)
returns uuid
language sql
security invoker
set search_path = pg_catalog, public
as $$
  select private.join_squad_by_code(p_invite_code, p_habit);
$$;
revoke all on function public.join_squad_by_code(text, text) from public, anon;
grant execute on function public.join_squad_by_code(text, text) to authenticated;

-- A bearer invite code exposes only an intentional preview of the squad challenge.
create or replace function private.get_public_duel_invite(p_code text)
returns table (
  invite_code text,
  challenger_name text,
  challenger_avatar text,
  challenger_streak integer,
  squad_name text,
  squad_streak integer,
  squad_duration integer,
  member_count integer,
  habit_title text
)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select
    s.invite_code,
    coalesce(nullif(pp.display_name, ''), p.username),
    p.avatar_url,
    p.current_streak,
    s.name,
    s.squad_streak,
    s.duration_days,
    (select count(*)::integer from public.squad_members m where m.squad_id = s.id and m.status = 'active'),
    coalesce(nullif(owner_member.habit_title, ''), 'Build a daily habit')
  from public.squads s
  join public.profiles p on p.id = s.created_by
  left join public.profile_preferences pp on pp.user_id = p.id
  left join public.squad_members owner_member
    on owner_member.squad_id = s.id
   and owner_member.user_id = s.created_by
   and owner_member.status = 'active'
  where upper(s.invite_code) = upper(trim(p_code))
    and trim(p_code) ~* '^[a-z0-9]{6}$'
    and s.status = 'active'
    and s.is_paid_mode = false
    and s.stake_amount_cents = 0
  limit 1;
$$;

revoke all on function private.get_public_duel_invite(text) from public;
grant usage on schema private to anon, authenticated;
grant execute on function private.get_public_duel_invite(text) to anon, authenticated;

create or replace function public.get_public_duel_invite(p_code text)
returns table (
  invite_code text,
  challenger_name text,
  challenger_avatar text,
  challenger_streak integer,
  squad_name text,
  squad_streak integer,
  squad_duration integer,
  member_count integer,
  habit_title text
)
language sql
stable
security invoker
set search_path = pg_catalog, public
as $$
  select * from private.get_public_duel_invite(p_code);
$$;
revoke all on function public.get_public_duel_invite(text) from public;
grant execute on function public.get_public_duel_invite(text) to anon, authenticated;

create or replace function private.accept_squad_duel(p_code text)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_user uuid := (select auth.uid());
  v_squad uuid;
  v_habit text;
  v_members integer;
begin
  if v_user is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if trim(p_code) !~* '^[a-z0-9]{6}$' then
    raise exception 'Invalid challenge link' using errcode = '22023';
  end if;
  if exists (select 1 from public.squad_members where user_id = v_user and status = 'active') then
    raise exception 'You already belong to an active squad' using errcode = '23505';
  end if;

  select s.id, coalesce(nullif(m.habit_title, ''), 'Build a daily habit')
  into v_squad, v_habit
  from public.squads s
  left join public.squad_members m
    on m.squad_id = s.id and m.user_id = s.created_by and m.status = 'active'
  where s.invite_code = upper(trim(p_code))
    and s.status = 'active'
    and s.is_paid_mode = false
    and s.stake_amount_cents = 0
  for update of s;

  if v_squad is null then
    raise exception 'This challenge is no longer available' using errcode = 'P0002';
  end if;

  select count(*)::integer into v_members
  from public.squad_members
  where squad_id = v_squad and status = 'active';
  if v_members >= 4 then
    raise exception 'This squad is full' using errcode = '23514';
  end if;

  insert into public.squad_members(squad_id, user_id, habit_title, daily_deadline_hour, role)
  values (v_squad, v_user, v_habit, 23, 'member');
  return v_squad;
end;
$$;
revoke all on function private.accept_squad_duel(text) from public, anon;
grant execute on function private.accept_squad_duel(text) to authenticated;

create or replace function public.accept_squad_duel(p_code text)
returns uuid
language sql
security invoker
set search_path = pg_catalog, public
as $$
  select private.accept_squad_duel(p_code);
$$;
revoke all on function public.accept_squad_duel(text) from public, anon;
grant execute on function public.accept_squad_duel(text) to authenticated;

create or replace function private.list_open_squads()
returns table (
  squad_id uuid,
  squad_name text,
  category text,
  squad_streak integer,
  member_count integer,
  duration_days integer,
  multiplier numeric
)
language sql
stable
security definer
set search_path = pg_catalog, public, auth
as $$
  select
    s.id,
    s.name,
    s.category,
    s.squad_streak,
    count(m.id)::integer,
    s.duration_days,
    s.multiplier
  from public.squads s
  left join public.squad_members m
    on m.squad_id = s.id and m.status = 'active'
  where s.is_public = true
    and s.status = 'active'
    and s.is_paid_mode = false
    and s.stake_amount_cents = 0
    and not exists (
      select 1 from public.squad_members mine
      where mine.squad_id = s.id
        and mine.user_id = (select auth.uid())
        and mine.status = 'active'
    )
  group by s.id
  having count(m.id) < 4
  order by s.squad_streak desc, count(m.id) desc
  limit 30;
$$;
revoke all on function private.list_open_squads() from public, anon;
grant execute on function private.list_open_squads() to authenticated;

create or replace function public.list_open_squads()
returns table (
  squad_id uuid,
  squad_name text,
  category text,
  squad_streak integer,
  member_count integer,
  duration_days integer,
  multiplier numeric
)
language sql
stable
security invoker
set search_path = pg_catalog, public
as $$
  select * from private.list_open_squads();
$$;
revoke all on function public.list_open_squads() from public, anon;
grant execute on function public.list_open_squads() to authenticated;

create or replace function private.join_open_squad(p_squad_id uuid, p_habit text default 'My daily habit')
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_user uuid := (select auth.uid());
  v_name uuid;
  v_members integer;
begin
  if v_user is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if char_length(trim(coalesce(p_habit, ''))) not between 3 and 120 then
    raise exception 'Enter a habit between 3 and 120 characters' using errcode = '22023';
  end if;
  if exists (select 1 from public.squad_members where user_id = v_user and status = 'active') then
    raise exception 'You already belong to an active squad' using errcode = '23505';
  end if;

  select s.id into v_name
  from public.squads s
  where s.id = p_squad_id
    and s.is_public = true
    and s.status = 'active'
    and s.is_paid_mode = false
    and s.stake_amount_cents = 0
  for update;
  if v_name is null then
    raise exception 'This open squad is unavailable' using errcode = 'P0002';
  end if;

  select count(*)::integer into v_members
  from public.squad_members
  where squad_id = v_name and status = 'active';
  if v_members >= 4 then
    raise exception 'This squad is full' using errcode = '23514';
  end if;

  insert into public.squad_members(squad_id, user_id, habit_title, daily_deadline_hour, role)
  values (v_name, v_user, trim(p_habit), 23, 'member');
  return v_name;
end;
$$;
revoke all on function private.join_open_squad(uuid, text) from public, anon;
grant execute on function private.join_open_squad(uuid, text) to authenticated;

create or replace function public.join_open_squad(p_squad_id uuid, p_habit text default 'My daily habit')
returns uuid
language sql
security invoker
set search_path = pg_catalog, public
as $$
  select private.join_open_squad(p_squad_id, p_habit);
$$;
revoke all on function public.join_open_squad(uuid, text) from public, anon;
grant execute on function public.join_open_squad(uuid, text) to authenticated;

create or replace function private.set_squad_discovery(p_squad_id uuid, p_is_public boolean, p_category text)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_user uuid := (select auth.uid());
  v_rows integer;
begin
  if v_user is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_category not in ('Study & Exams', '5AM Club', 'Fitness', 'Builders') then
    raise exception 'Choose a valid squad category' using errcode = '22023';
  end if;
  update public.squads s
  set is_public = p_is_public, category = p_category
  where s.id = p_squad_id
    and s.created_by = v_user
    and exists (
      select 1 from public.squad_members m
      where m.squad_id = s.id and m.user_id = v_user
        and m.role = 'owner' and m.status = 'active'
    )
    and s.status = 'active'
    and s.is_paid_mode = false
    and s.stake_amount_cents = 0;
  get diagnostics v_rows = row_count;
  if v_rows = 0 then
    raise exception 'Only the active squad owner can change discovery settings' using errcode = '42501';
  end if;
  return true;
end;
$$;
revoke all on function private.set_squad_discovery(uuid, boolean, text) from public, anon;
grant execute on function private.set_squad_discovery(uuid, boolean, text) to authenticated;

create or replace function public.set_squad_discovery(p_squad_id uuid, p_is_public boolean, p_category text)
returns boolean
language sql
security invoker
set search_path = pg_catalog, public
as $$
  select private.set_squad_discovery(p_squad_id, p_is_public, p_category);
$$;
revoke all on function public.set_squad_discovery(uuid, boolean, text) from public, anon;
grant execute on function public.set_squad_discovery(uuid, boolean, text) to authenticated;

create or replace function private.nudge_squadmate(p_recipient_id uuid)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_user uuid := (select auth.uid());
  v_squad uuid;
  v_nudge uuid;
begin
  if v_user is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  select squad_id into v_squad
  from public.squad_members
  where user_id = v_user and status = 'active'
  limit 1;
  if v_squad is null or p_recipient_id = v_user or not exists (
    select 1 from public.squad_members
    where squad_id = v_squad and user_id = p_recipient_id and status = 'active'
  ) then
    raise exception 'Only a pending squadmate can be nudged' using errcode = '42501';
  end if;
  if exists (
    select 1 from public.daily_proofs
    where squad_id = v_squad and user_id = p_recipient_id and proof_date = current_date
  ) then
    raise exception 'This teammate has already checked in today' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.squad_nudges
    where sender_id = v_user and recipient_id = p_recipient_id
      and created_at > now() - interval '2 hours'
  ) then
    raise exception 'A nudge was already sent recently' using errcode = '23505';
  end if;
  if (select count(*) from public.squad_nudges
      where sender_id = v_user and created_at > now() - interval '24 hours') >= 8 then
    raise exception 'Daily nudge limit reached' using errcode = '23514';
  end if;

  insert into public.squad_nudges(squad_id, sender_id, recipient_id)
  values (v_squad, v_user, p_recipient_id)
  returning id into v_nudge;
  return v_nudge;
end;
$$;
revoke all on function private.nudge_squadmate(uuid) from public, anon;
grant execute on function private.nudge_squadmate(uuid) to authenticated;

create or replace function public.nudge_squadmate(p_recipient_id uuid)
returns uuid
language sql
security invoker
set search_path = pg_catalog, public
as $$
  select private.nudge_squadmate(p_recipient_id);
$$;
revoke all on function public.nudge_squadmate(uuid) from public, anon;
grant execute on function public.nudge_squadmate(uuid) to authenticated;

create or replace function private.mark_squad_nudge_read(p_nudge_id uuid)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_user uuid := (select auth.uid());
  v_rows integer;
begin
  if v_user is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  update public.squad_nudges
  set read_at = coalesce(read_at, now())
  where id = p_nudge_id and recipient_id = v_user;
  get diagnostics v_rows = row_count;
  return v_rows = 1;
end;
$$;
revoke all on function private.mark_squad_nudge_read(uuid) from public, anon;
grant execute on function private.mark_squad_nudge_read(uuid) to authenticated;

create or replace function public.mark_squad_nudge_read(p_nudge_id uuid)
returns boolean
language sql
security invoker
set search_path = pg_catalog, public
as $$
  select private.mark_squad_nudge_read(p_nudge_id);
$$;
revoke all on function public.mark_squad_nudge_read(uuid) from public, anon;
grant execute on function public.mark_squad_nudge_read(uuid) to authenticated;
