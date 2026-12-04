-- VOWLY Squad Resilience System
-- Idempotent schema and RPC migration. Personal streaks remain per-user.

alter table public.squads
  add column if not exists charter_duration_days integer not null default 14,
  add column if not exists charter_weekly_target integer not null default 6,
  add column if not exists charter_promise text not null default 'Personal streaks stay protected. We show up, support each other, and never quit over one off day.',
  add column if not exists invite_link_opens integer not null default 0,
  add column if not exists invite_conversions integer not null default 0;

update public.squads
set charter_duration_days = duration_days
where charter_duration_days = 14 and duration_days <> 14;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'squads_charter_duration_days_check' and conrelid = 'public.squads'::regclass) then
    alter table public.squads add constraint squads_charter_duration_days_check check (charter_duration_days in (7, 14, 30));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'squads_charter_weekly_target_check' and conrelid = 'public.squads'::regclass) then
    alter table public.squads add constraint squads_charter_weekly_target_check check (charter_weekly_target between 4 and 7);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'squads_invite_link_opens_nonnegative' and conrelid = 'public.squads'::regclass) then
    alter table public.squads add constraint squads_invite_link_opens_nonnegative check (invite_link_opens >= 0);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'squads_invite_conversions_nonnegative' and conrelid = 'public.squads'::regclass) then
    alter table public.squads add constraint squads_invite_conversions_nonnegative check (invite_conversions >= 0);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'squads_charter_promise_length_check' and conrelid = 'public.squads'::regclass) then
    alter table public.squads add constraint squads_charter_promise_length_check check (char_length(charter_promise) between 12 and 280);
  end if;
end;
$$;

alter table public.squad_members
  add column if not exists agreed_to_pact boolean not null default false,
  add column if not exists agreed_at timestamptz,
  add column if not exists missed_yesterday boolean not null default false,
  add column if not exists comeback_count integer not null default 0,
  add column if not exists reminders_enabled boolean not null default true,
  add column if not exists reminder_time text not null default '20:00';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'squad_members_comeback_count_nonnegative' and conrelid = 'public.squad_members'::regclass) then
    alter table public.squad_members add constraint squad_members_comeback_count_nonnegative check (comeback_count >= 0);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'squad_members_reminder_time_check' and conrelid = 'public.squad_members'::regclass) then
    alter table public.squad_members add constraint squad_members_reminder_time_check check (reminder_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$');
  end if;
end;
$$;

alter table public.profile_preferences
  add column if not exists reminder_time text not null default '20:00',
  add column if not exists timezone text not null default 'UTC';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profile_preferences_reminder_time_check' and conrelid = 'public.profile_preferences'::regclass) then
    alter table public.profile_preferences add constraint profile_preferences_reminder_time_check check (reminder_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$');
  end if;
end;
$$;

alter table public.daily_proofs
  add column if not exists is_comeback boolean not null default false;

create index if not exists daily_proofs_squad_weekly_resilience_idx
  on public.daily_proofs(squad_id, proof_date desc, user_id);

create table if not exists public.squad_encouragements (
  id uuid primary key default gen_random_uuid(),
  squad_id uuid not null references public.squads(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  note_type text not null default 'keep_going',
  message text not null,
  created_at timestamptz not null default now(),
  constraint squad_encouragements_note_type_check
    check (note_type in ('welcome_back', 'gentle_reminder', 'keep_going')),
  constraint squad_encouragements_message_length_check
    check (char_length(message) between 1 and 140),
  constraint squad_encouragements_not_self
    check (sender_id <> recipient_id)
);

create index if not exists squad_encouragements_squad_created_idx
  on public.squad_encouragements(squad_id, created_at desc);
create index if not exists squad_encouragements_recipient_created_idx
  on public.squad_encouragements(recipient_id, created_at desc);

alter table public.squad_encouragements enable row level security;
revoke all on public.squad_encouragements from public, anon;
grant select, insert on public.squad_encouragements to authenticated;

drop policy if exists squad_encouragements_read_squad on public.squad_encouragements;
create policy squad_encouragements_read_squad on public.squad_encouragements
for select to authenticated
using (private.is_active_member(squad_id, (select auth.uid())));

drop policy if exists squad_encouragements_insert_sender on public.squad_encouragements;
create policy squad_encouragements_insert_sender on public.squad_encouragements
for insert to authenticated
with check (
  sender_id = (select auth.uid())
  and sender_id <> recipient_id
  and private.is_active_member(squad_id, (select auth.uid()))
  and private.is_active_member(squad_id, recipient_id)
);

-- New squad creation path stores the Pact at creation while retaining existing RPCs.
create or replace function private.create_squad_with_charter(
  p_name text,
  p_duration integer,
  p_habit text,
  p_deadline integer,
  p_mission_tag text,
  p_charter_weekly_target integer,
  p_charter_promise text
) returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_user uuid := (select auth.uid());
  v_squad uuid;
  v_tag text := coalesce(nullif(trim(p_mission_tag), ''), 'Consistency');
  v_promise text := trim(coalesce(p_charter_promise, ''));
begin
  if v_user is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if char_length(trim(p_name)) not between 2 and 48
    or p_duration not in (7, 14, 30)
    or char_length(trim(p_habit)) not between 3 and 120
    or p_deadline not between 0 and 23
    or v_tag not in ('Exam Grind', '5AM Club', '75-Day Focus', 'Fitness', 'Builder Sprint', 'Consistency')
    or p_charter_weekly_target not between 4 and 7
    or char_length(v_promise) not between 12 and 280 then
    raise exception 'Invalid squad or Pact details' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.squad_members
    where user_id = v_user and status = 'active'
  ) then
    raise exception 'You already belong to an active squad' using errcode = '23505';
  end if;

  insert into public.squads(
    name, duration_days, charter_duration_days, charter_weekly_target, charter_promise,
    created_by, is_paid_mode, stake_amount_cents, mission_tag
  )
  values (
    trim(p_name), p_duration, p_duration, p_charter_weekly_target, v_promise,
    v_user, false, 0, v_tag
  )
  returning id into v_squad;

  insert into public.squad_members(squad_id, user_id, habit_title, daily_deadline_hour, role)
  values (v_squad, v_user, trim(p_habit), p_deadline, 'owner');

  return v_squad;
end;
$$;
revoke all on function private.create_squad_with_charter(text, integer, text, integer, text, integer, text) from public, anon;
grant execute on function private.create_squad_with_charter(text, integer, text, integer, text, integer, text) to authenticated;

create or replace function public.create_squad_with_charter(
  p_name text,
  p_duration integer,
  p_habit text,
  p_deadline integer,
  p_mission_tag text,
  p_charter_weekly_target integer,
  p_charter_promise text
) returns uuid
language sql
security invoker
set search_path = pg_catalog, public
as $$
  select private.create_squad_with_charter(
    p_name, p_duration, p_habit, p_deadline, p_mission_tag,
    p_charter_weekly_target, p_charter_promise
  );
$$;
revoke all on function public.create_squad_with_charter(text, integer, text, integer, text, integer, text) from public, anon;
grant execute on function public.create_squad_with_charter(text, integer, text, integer, text, integer, text) to authenticated;

-- Count real invite-page opens atomically. Only active free squads are eligible.
create or replace function private.track_squad_invite_open(p_code text)
returns integer
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_opens integer;
begin
  if trim(coalesce(p_code, '')) !~* '^[a-z0-9]{6}$' then
    return null;
  end if;
  update public.squads s
  set invite_link_opens = s.invite_link_opens + 1
  where upper(s.invite_code) = upper(trim(p_code))
    and s.status = 'active'
    and s.is_paid_mode = false
    and s.stake_amount_cents = 0
  returning invite_link_opens into v_opens;
  return v_opens;
end;
$$;
revoke all on function private.track_squad_invite_open(text) from public;
grant usage on schema private to anon, authenticated;
grant execute on function private.track_squad_invite_open(text) to anon, authenticated;

create or replace function public.track_squad_invite_open(p_code text)
returns integer
language sql
security invoker
set search_path = pg_catalog, public
as $$
  select private.track_squad_invite_open(p_code);
$$;
revoke all on function public.track_squad_invite_open(text) from public;
grant execute on function public.track_squad_invite_open(text) to anon, authenticated;

-- Public invite view reveals only the information needed to decide whether to join.
create or replace function private.get_public_resilience_invite(p_code text)
returns table (
  invite_code text,
  squad_name text,
  inviter_name text,
  inviter_avatar text,
  inviter_streak integer,
  member_count integer,
  open_spots integer,
  charter_duration_days integer,
  charter_weekly_target integer,
  charter_promise text,
  mission_tag text
)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select
    s.invite_code,
    s.name,
    coalesce(nullif(pp.display_name, ''), p.username),
    p.avatar_url,
    p.current_streak,
    (select count(*)::integer from public.squad_members m where m.squad_id = s.id and m.status = 'active'),
    greatest(0, 4 - (select count(*)::integer from public.squad_members m where m.squad_id = s.id and m.status = 'active')),
    s.charter_duration_days,
    s.charter_weekly_target,
    s.charter_promise,
    s.mission_tag
  from public.squads s
  join public.profiles p on p.id = s.created_by
  left join public.profile_preferences pp on pp.user_id = p.id
  where upper(s.invite_code) = upper(trim(p_code))
    and trim(p_code) ~* '^[a-z0-9]{6}$'
    and s.status = 'active'
    and s.is_paid_mode = false
    and s.stake_amount_cents = 0
  limit 1;
$$;
revoke all on function private.get_public_resilience_invite(text) from public;
grant execute on function private.get_public_resilience_invite(text) to anon, authenticated;

create or replace function public.get_public_resilience_invite(p_code text)
returns table (
  invite_code text,
  squad_name text,
  inviter_name text,
  inviter_avatar text,
  inviter_streak integer,
  member_count integer,
  open_spots integer,
  charter_duration_days integer,
  charter_weekly_target integer,
  charter_promise text,
  mission_tag text
)
language sql
stable
security invoker
set search_path = pg_catalog, public
as $$
  select * from private.get_public_resilience_invite(p_code);
$$;
revoke all on function public.get_public_resilience_invite(text) from public;
grant execute on function public.get_public_resilience_invite(text) to anon, authenticated;

-- Join is idempotent for an existing squad member and counts conversions only on a new join.
create or replace function private.accept_squad_resilience_invite(p_code text)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_user uuid := (select auth.uid());
  v_squad uuid;
  v_habit text;
  v_existing_status text;
  v_member_count integer;
begin
  if v_user is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if trim(coalesce(p_code, '')) !~* '^[a-z0-9]{6}$' then
    raise exception 'Invalid invite link' using errcode = '22023';
  end if;

  select s.id,
         coalesce(nullif(pref.primary_habit, ''), nullif(owner_member.habit_title, ''), 'Build a daily habit')
  into v_squad, v_habit
  from public.squads s
  left join public.profile_preferences pref on pref.user_id = v_user
  left join public.squad_members owner_member
    on owner_member.squad_id = s.id and owner_member.user_id = s.created_by and owner_member.status = 'active'
  where upper(s.invite_code) = upper(trim(p_code))
    and s.status = 'active'
    and s.is_paid_mode = false
    and s.stake_amount_cents = 0
  for update of s;

  if v_squad is null then
    raise exception 'This invite is no longer available' using errcode = 'P0002';
  end if;

  select m.status into v_existing_status
  from public.squad_members m
  where m.squad_id = v_squad and m.user_id = v_user
  for update;

  if v_existing_status = 'active' then
    return v_squad;
  end if;

  if exists (
    select 1 from public.squad_members m
    where m.user_id = v_user and m.status = 'active'
  ) then
    raise exception 'You already belong to another active squad' using errcode = '23505';
  end if;

  select count(*)::integer into v_member_count
  from public.squad_members m
  where m.squad_id = v_squad and m.status = 'active';
  if v_member_count >= 4 then
    raise exception 'This squad is full' using errcode = '23514';
  end if;

  if v_existing_status is null then
    insert into public.squad_members(squad_id, user_id, habit_title, daily_deadline_hour, role, agreed_to_pact, agreed_at)
    values (v_squad, v_user, v_habit, 23, 'member', false, null);
  else
    update public.squad_members
    set status = 'active', habit_title = v_habit, daily_deadline_hour = 23,
        joined_at = now(), agreed_to_pact = false, agreed_at = null,
        missed_yesterday = false
    where squad_id = v_squad and user_id = v_user;
  end if;

  update public.squads
  set invite_conversions = invite_conversions + 1
  where id = v_squad;

  return v_squad;
end;
$$;
revoke all on function private.accept_squad_resilience_invite(text) from public, anon;
grant execute on function private.accept_squad_resilience_invite(text) to authenticated;

create or replace function public.accept_squad_resilience_invite(p_code text)
returns uuid
language sql
security invoker
set search_path = pg_catalog, public
as $$
  select private.accept_squad_resilience_invite(p_code);
$$;
revoke all on function public.accept_squad_resilience_invite(text) from public, anon;
grant execute on function public.accept_squad_resilience_invite(text) to authenticated;

create or replace function private.sign_squad_pact(p_squad_id uuid)
returns timestamptz
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_user uuid := (select auth.uid());
  v_agreed_at timestamptz;
begin
  if v_user is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  update public.squad_members m
  set agreed_to_pact = true, agreed_at = coalesce(m.agreed_at, now())
  where m.squad_id = p_squad_id and m.user_id = v_user and m.status = 'active'
  returning m.agreed_at into v_agreed_at;
  if v_agreed_at is null then
    raise exception 'An active squad membership is required' using errcode = '42501';
  end if;
  return v_agreed_at;
end;
$$;
revoke all on function private.sign_squad_pact(uuid) from public, anon;
grant execute on function private.sign_squad_pact(uuid) to authenticated;

create or replace function public.sign_squad_pact(p_squad_id uuid)
returns timestamptz
language sql
security invoker
set search_path = pg_catalog, public
as $$
  select private.sign_squad_pact(p_squad_id);
$$;
revoke all on function public.sign_squad_pact(uuid) from public, anon;
grant execute on function public.sign_squad_pact(uuid) to authenticated;

-- Refresh the previous-day state for every active member using each member's own timezone.
create or replace function private.refresh_squad_missed_yesterday(p_squad_id uuid)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_user uuid := (select auth.uid());
begin
  if v_user is null or not private.is_active_member(p_squad_id, v_user) then
    raise exception 'An active squad membership is required' using errcode = '42501';
  end if;

  update public.squad_members m
  set missed_yesterday = (
    (m.joined_at at time zone coalesce(nullif(pref.timezone, ''), 'UTC'))::date
      < (now() at time zone coalesce(nullif(pref.timezone, ''), 'UTC'))::date
    and not exists (
      select 1 from public.daily_proofs p
      where p.squad_id = m.squad_id
        and p.user_id = m.user_id
        and p.proof_date = (now() at time zone coalesce(nullif(pref.timezone, ''), 'UTC'))::date - 1
    )
  )
  from public.profile_preferences pref
  where pref.user_id = m.user_id
    and m.squad_id = p_squad_id
    and m.status = 'active';

  return true;
end;
$$;
revoke all on function private.refresh_squad_missed_yesterday(uuid) from public, anon;
grant execute on function private.refresh_squad_missed_yesterday(uuid) to authenticated;

create or replace function public.refresh_squad_missed_yesterday(p_squad_id uuid)
returns boolean
language sql
security invoker
set search_path = pg_catalog, public
as $$
  select private.refresh_squad_missed_yesterday(p_squad_id);
$$;
revoke all on function public.refresh_squad_missed_yesterday(uuid) from public, anon;
grant execute on function public.refresh_squad_missed_yesterday(uuid) to authenticated;

create or replace function private.send_squad_encouragement(
  p_squad_id uuid,
  p_recipient_id uuid,
  p_message text
) returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_user uuid := (select auth.uid());
  v_note uuid;
  v_type text;
  v_clean text := left(trim(coalesce(p_message, '')), 140);
begin
  if v_user is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_recipient_id = v_user
    or char_length(v_clean) < 5
    or v_clean not in (
      'No stress about yesterday, lock in today',
      'Keeping your spot warm for today''s check-in',
      'One day at a time, let''s finish strong'
    ) then
    raise exception 'Choose one of the supportive messages' using errcode = '22023';
  end if;
  if not private.is_active_member(p_squad_id, v_user)
    or not private.is_active_member(p_squad_id, p_recipient_id) then
    raise exception 'Both people must be active members of this squad' using errcode = '42501';
  end if;
  if exists (
    select 1 from public.squad_encouragements e
    where e.sender_id = v_user and e.recipient_id = p_recipient_id
      and e.created_at > now() - interval '2 hours'
  ) then
    raise exception 'A supportive note was already sent recently' using errcode = '23505';
  end if;
  if (select count(*) from public.squad_encouragements e
      where e.sender_id = v_user and e.created_at > now() - interval '24 hours') >= 8 then
    raise exception 'Daily support note limit reached' using errcode = '23514';
  end if;

  v_type := case
    when v_clean like 'No stress%' then 'welcome_back'
    when v_clean like 'Keeping your spot%' then 'gentle_reminder'
    else 'keep_going'
  end;

  insert into public.squad_encouragements(squad_id, sender_id, recipient_id, note_type, message)
  values (p_squad_id, v_user, p_recipient_id, v_type, v_clean)
  returning id into v_note;
  return v_note;
end;
$$;
revoke all on function private.send_squad_encouragement(uuid, uuid, text) from public, anon;
grant execute on function private.send_squad_encouragement(uuid, uuid, text) to authenticated;

create or replace function public.send_squad_encouragement(
  p_squad_id uuid,
  p_recipient_id uuid,
  p_message text
) returns uuid
language sql
security invoker
set search_path = pg_catalog, public
as $$
  select private.send_squad_encouragement(p_squad_id, p_recipient_id, p_message);
$$;
revoke all on function public.send_squad_encouragement(uuid, uuid, text) from public, anon;
grant execute on function public.send_squad_encouragement(uuid, uuid, text) to authenticated;

-- The bonus is part of the proof award itself, so retries cannot double-award it.
create or replace function private.record_live_proof(
  p_squad_id uuid,
  p_storage_path text,
  p_proof_hash text,
  p_captured_at timestamptz,
  p_habit_title text,
  p_is_public boolean,
  p_caption text,
  p_preview_path text
) returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, auth, storage
as $$
declare
  v_user uuid := (select auth.uid());
  v_proof_id uuid;
  v_caption text := left(trim(coalesce(p_caption, '')), 100);
  v_habit text := trim(coalesce(p_habit_title, ''));
  v_timezone text := 'UTC';
  v_proof_date date;
  v_missed boolean := false;
begin
  if v_user is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if p_proof_hash !~ '^[a-f0-9]{64}$'
     or p_captured_at is null
     or p_captured_at > now() + interval '30 seconds'
     or p_captured_at < now() - interval '5 minutes'
     or p_storage_path !~ (
       '^' || p_squad_id::text || '/' || v_user::text ||
       '/[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}[.]jpg$'
     )
     or p_preview_path !~ (
       '^' || p_squad_id::text || '/' || v_user::text ||
       '/[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}[.]preview[.]jpg$'
     )
     or char_length(v_caption) > 100
     or char_length(v_habit) not between 3 and 120 then
    raise exception 'Invalid or expired camera proof details' using errcode = '22023';
  end if;

  select coalesce(nullif(pp.timezone, ''), 'UTC')
  into v_timezone
  from public.profile_preferences pp
  where pp.user_id = v_user;
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = v_timezone) then
    v_timezone := 'UTC';
  end if;
  v_proof_date := (p_captured_at at time zone v_timezone)::date;

  if not exists (
    select 1 from public.squad_members m
    where m.squad_id = p_squad_id and m.user_id = v_user and m.status = 'active'
      and (
        m.habit_title = v_habit
        or exists (select 1 from public.profile_preferences pref where pref.user_id = v_user and pref.primary_habit = v_habit)
      )
  ) then
    raise exception 'Choose one of your saved habits in this squad' using errcode = '42501';
  end if;

  select coalesce(
    m.missed_yesterday or (
      (m.joined_at at time zone v_timezone)::date < v_proof_date
      and not exists (
        select 1 from public.daily_proofs old
        where old.squad_id = p_squad_id and old.user_id = v_user
          and old.proof_date = v_proof_date - 1
      )
    ),
    false
  )
  into v_missed
  from public.squad_members m
  where m.squad_id = p_squad_id and m.user_id = v_user and m.status = 'active'
  for update;

  if not exists (
    select 1 from storage.objects o
    where o.bucket_id = 'proof-images' and o.name = p_storage_path
  ) or not exists (
    select 1 from storage.objects o
    where o.bucket_id = 'proof-images' and o.name = p_preview_path
  ) then
    raise exception 'Uploaded proof image or privacy preview not found' using errcode = '22023';
  end if;

  insert into public.daily_proofs (
    squad_id, user_id, image_url, preview_image_url, ai_verified, ai_confidence, ai_verdict,
    xp_earned, proof_date, proof_hash, captured_at, capture_quality_passed,
    capture_quality_checked_at, is_public, caption, habit_title, is_comeback
  ) values (
    p_squad_id, v_user, p_storage_path, p_preview_path, false, null,
    'Camera frame passed browser and server image-quality checks. This is not proof of habit completion.',
    case when v_missed then 75 else 50 end, v_proof_date, lower(p_proof_hash), p_captured_at, true,
    now(), coalesce(p_is_public, false), v_caption, v_habit, v_missed
  )
  returning id into v_proof_id;

  update public.squad_members
  set missed_yesterday = false,
      comeback_count = comeback_count + case when v_missed then 1 else 0 end
  where squad_id = p_squad_id and user_id = v_user and status = 'active';

  return v_proof_id;
end;
$$;

revoke all on function private.record_live_proof(uuid, text, text, timestamptz, text, boolean, text, text) from public, anon;
grant execute on function private.record_live_proof(uuid, text, text, timestamptz, text, boolean, text, text) to authenticated;

create or replace function public.record_live_proof(
  p_squad_id uuid,
  p_storage_path text,
  p_proof_hash text,
  p_captured_at timestamptz,
  p_habit_title text,
  p_is_public boolean,
  p_caption text,
  p_preview_path text
) returns uuid
language sql
security invoker
set search_path = pg_catalog, public
as $$
  select private.record_live_proof(
    p_squad_id, p_storage_path, p_proof_hash, p_captured_at,
    p_habit_title, p_is_public, p_caption, p_preview_path
  );
$$;
revoke all on function public.record_live_proof(uuid, text, text, timestamptz, text, boolean, text, text) from public, anon;
grant execute on function public.record_live_proof(uuid, text, text, timestamptz, text, boolean, text, text) to authenticated, service_role;

-- Add only the two required tables to Realtime. The client still applies its squad filter.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'daily_proofs'
    ) then
      alter publication supabase_realtime add table public.daily_proofs;
    end if;
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'squad_members'
    ) then
      alter publication supabase_realtime add table public.squad_members;
    end if;
  end if;
end;
$$;

notify pgrst, 'reload schema';
