-- Private weekly buddy controls and squad-scoped server-authoritative focus sessions.

alter table public.profile_preferences
  add column if not exists buddy_notifications_enabled boolean not null default true,
  add column if not exists buddy_quiet_hours_start time without time zone not null default '22:00'::time,
  add column if not exists buddy_quiet_hours_end time without time zone not null default '07:00'::time;

alter table public.buddy_pings add column if not exists missed_date date;

create unique index if not exists buddy_pings_missed_day_unique
  on public.buddy_pings (squad_id, sender_id, recipient_id, missed_date)
  where missed_date is not null;

drop policy if exists "Only ping participants can update private pings" on public.buddy_pings;
drop policy if exists "Recipients can reply to private buddy pings" on public.buddy_pings;
create policy "Recipients can reply to private buddy pings"
on public.buddy_pings for update to authenticated
using ((select auth.uid()) = recipient_id)
with check ((select auth.uid()) = recipient_id);
revoke insert, update on public.buddy_pings from authenticated;
grant select on public.buddy_pings to authenticated;

create or replace function private.send_weekly_buddy_ping(
  p_squad_id uuid, p_recipient_id uuid, p_missed_date date
) returns uuid
language plpgsql security definer
set search_path = pg_catalog, public, auth
as $function$
declare
  v_sender uuid := (select auth.uid());
  v_timezone text := 'UTC';
  v_today date;
  v_local_time time without time zone;
  v_quiet_start time without time zone := '22:00';
  v_quiet_end time without time zone := '07:00';
  v_notifications_enabled boolean := true;
  v_member public.squad_members%rowtype;
  v_log_status text;
  v_scheduled_days text[];
  v_weekday text;
  v_ping uuid;
begin
  if v_sender is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_squad_id is null or p_recipient_id is null or p_recipient_id = v_sender or p_missed_date is null then
    raise exception 'Invalid private buddy check-in details' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.squad_members sm
    where sm.squad_id = p_squad_id and sm.user_id = v_sender and sm.status = 'active'
  ) or not exists (
    select 1 from public.squad_members sm
    where sm.squad_id = p_squad_id and sm.user_id = p_recipient_id and sm.status = 'active'
  ) then
    raise exception 'Both people must be active members of the same squad' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.squad_buddies pairing
    where pairing.squad_id = p_squad_id
      and pairing.week_start_date between date_trunc('week', now())::date - 1 and date_trunc('week', now())::date + 1
      and ((pairing.user_id = v_sender and pairing.buddy_id = p_recipient_id)
        or (pairing.user_id = p_recipient_id and pairing.buddy_id = v_sender))
  ) then
    raise exception 'A current weekly buddy pairing is required' using errcode = '42501';
  end if;
  select coalesce(nullif(pp.timezone, ''), 'UTC'),
         coalesce(pp.buddy_notifications_enabled, true),
         coalesce(pp.buddy_quiet_hours_start, '22:00'::time),
         coalesce(pp.buddy_quiet_hours_end, '07:00'::time)
    into v_timezone, v_notifications_enabled, v_quiet_start, v_quiet_end
  from public.profile_preferences pp where pp.user_id = p_recipient_id;
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = v_timezone) then
    v_timezone := 'UTC';
  end if;
  if not v_notifications_enabled then
    raise exception 'This member has turned off buddy check-ins' using errcode = '42501';
  end if;
  v_today := (now() at time zone v_timezone)::date;
  v_local_time := (now() at time zone v_timezone)::time;
  if p_missed_date <> v_today - 1 then
    raise exception 'Buddy check-ins are only available for the previous day' using errcode = '22023';
  end if;
  if v_quiet_start <> v_quiet_end and (
    case when v_quiet_start < v_quiet_end
      then v_local_time >= v_quiet_start and v_local_time < v_quiet_end
      else v_local_time >= v_quiet_start or v_local_time < v_quiet_end
    end
  ) then
    raise exception 'Buddy quiet hours are active for this member' using errcode = 'P0001';
  end if;
  select sm.* into v_member from public.squad_members sm
  where sm.squad_id = p_squad_id and sm.user_id = p_recipient_id and sm.status = 'active';
  if not found or p_missed_date <= (v_member.joined_at at time zone v_timezone)::date then
    raise exception 'There is no eligible scheduled commitment for that day' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from public.daily_proofs dp
    where dp.squad_id = p_squad_id and dp.user_id = p_recipient_id and dp.proof_date = p_missed_date
  ) then
    raise exception 'This member already checked in for that day' using errcode = 'P0001';
  end if;
  select log_row.log_status into v_log_status
  from public.daily_commitment_logs log_row
  where log_row.squad_id = p_squad_id and log_row.user_id = p_recipient_id and log_row.log_date = p_missed_date;
  if v_log_status in ('completed', 'absence_checkin', 'paused') then
    raise exception 'This day was already handled by the member' using errcode = 'P0001';
  end if;
  if v_member.is_paused and v_member.paused_at is not null
     and p_missed_date >= (v_member.paused_at at time zone v_timezone)::date
     and (v_member.pause_resume_date is null or p_missed_date < v_member.pause_resume_date) then
    raise exception 'The member had paused their commitment' using errcode = 'P0001';
  end if;
  select history.scheduled_days into v_scheduled_days
  from public.squad_member_schedule_history history
  where history.squad_member_id = v_member.id and history.effective_from <= p_missed_date
  order by history.effective_from desc limit 1;
  if v_scheduled_days is null then
    v_scheduled_days := case
      when p_missed_date >= v_member.scheduled_days_effective_on then v_member.scheduled_days
      else array['Mon','Tue','Wed','Thu','Fri','Sat','Sun']::text[]
    end;
  end if;
  v_weekday := case extract(isodow from p_missed_date)::integer
    when 1 then 'Mon' when 2 then 'Tue' when 3 then 'Wed'
    when 4 then 'Thu' when 5 then 'Fri' when 6 then 'Sat' else 'Sun'
  end;
  if not (v_weekday = any(v_scheduled_days)) then
    raise exception 'This was a scheduled rest day' using errcode = 'P0001';
  end if;
  insert into public.buddy_pings(squad_id, sender_id, recipient_id, prompt_text, missed_date)
  values (p_squad_id, v_sender, p_recipient_id, 'You good?', p_missed_date)
  on conflict (squad_id, sender_id, recipient_id, missed_date)
    where missed_date is not null do nothing
  returning id into v_ping;
  if v_ping is null then
    raise exception 'A private check-in was already sent for that day' using errcode = '23505';
  end if;
  return v_ping;
end;
$function$;
revoke all on function private.send_weekly_buddy_ping(uuid, uuid, date) from public, anon;
grant execute on function private.send_weekly_buddy_ping(uuid, uuid, date) to authenticated;

create or replace function public.send_weekly_buddy_ping(
  p_squad_id uuid, p_recipient_id uuid, p_missed_date date
) returns uuid
language sql security invoker
set search_path = pg_catalog, public
as $function$
  select private.send_weekly_buddy_ping(p_squad_id, p_recipient_id, p_missed_date);
$function$;
revoke all on function public.send_weekly_buddy_ping(uuid, uuid, date) from public, anon;
grant execute on function public.send_weekly_buddy_ping(uuid, uuid, date) to authenticated;

create or replace function private.reply_weekly_buddy_ping(p_ping_id uuid, p_reply_text text)
returns boolean
language plpgsql security definer
set search_path = pg_catalog, public, auth
as $function$
declare
  v_user uuid := (select auth.uid());
  v_updated integer;
begin
  if v_user is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_reply_text not in (
    'All good. Just busy.',
    'Missed today. Back tomorrow.',
    'Taking a rest day.',
    'Need to adjust my schedule.',
    'I''d rather not talk about it right now.'
  ) then
    raise exception 'Choose one of the available replies' using errcode = '22023';
  end if;
  update public.buddy_pings set reply_text = p_reply_text
  where id = p_ping_id and recipient_id = v_user and reply_text is null;
  get diagnostics v_updated = row_count;
  if v_updated = 0 then
    raise exception 'This private check-in is no longer available' using errcode = 'P0002';
  end if;
  return true;
end;
$function$;
revoke all on function private.reply_weekly_buddy_ping(uuid, text) from public, anon;
grant execute on function private.reply_weekly_buddy_ping(uuid, text) to authenticated;

create or replace function public.reply_weekly_buddy_ping(p_ping_id uuid, p_reply_text text)
returns boolean
language sql security invoker
set search_path = pg_catalog, public
as $function$
  select private.reply_weekly_buddy_ping(p_ping_id, p_reply_text);
$function$;
revoke all on function public.reply_weekly_buddy_ping(uuid, text) from public, anon;
grant execute on function public.reply_weekly_buddy_ping(uuid, text) to authenticated;

create or replace function private.cleanup_squad_member_private_state()
returns trigger
language plpgsql security definer
set search_path = pg_catalog, public
as $function$
begin
  if old.status = 'active' and new.status <> 'active' then
    delete from public.squad_buddies pairing
    where pairing.squad_id = new.squad_id
      and (pairing.user_id = new.user_id or pairing.buddy_id = new.user_id);
    update public.focus_session_participants participant
    set left_at = coalesce(participant.left_at, now())
    from public.focus_sessions session
    where session.id = participant.session_id
      and session.squad_id = new.squad_id
      and participant.user_id = new.user_id
      and participant.left_at is null;
  end if;
  return new;
end;
$function$;
revoke all on function private.cleanup_squad_member_private_state() from public, anon;
drop trigger if exists cleanup_squad_member_private_state on public.squad_members;
create trigger cleanup_squad_member_private_state
after update of status on public.squad_members
for each row execute function private.cleanup_squad_member_private_state();

drop policy if exists "Members can read squad sessions and community sessions" on public.focus_sessions;
create policy "Active squad members can read squad focus sessions"
on public.focus_sessions for select to authenticated
using (
  room_scope = 'squad'
  and exists (
    select 1 from public.squad_members sm
    where sm.squad_id = focus_sessions.squad_id
      and sm.user_id = (select auth.uid()) and sm.status = 'active'
  )
);
drop policy if exists "Members can host permitted focus sessions" on public.focus_sessions;
drop policy if exists "Hosts can complete their focus sessions" on public.focus_sessions;
revoke insert, update on public.focus_sessions from authenticated;
grant select on public.focus_sessions to authenticated;

create or replace function private.create_focus_session(
  p_squad_id uuid, p_activity_title text, p_duration_minutes integer, p_personal_goal text default null
) returns uuid
language plpgsql security definer
set search_path = pg_catalog, public, auth
as $function$
declare
  v_user uuid := (select auth.uid());
  v_now timestamptz := now();
  v_session uuid;
  v_title text := trim(coalesce(p_activity_title, ''));
  v_goal text := nullif(trim(coalesce(p_personal_goal, '')), '');
begin
  if v_user is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_squad_id is null or char_length(v_title) not between 2 and 120
     or p_duration_minutes not in (15, 20, 25, 45)
     or char_length(coalesce(v_goal, '')) > 120 then
    raise exception 'Invalid focus session details' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.squad_members sm
    where sm.squad_id = p_squad_id and sm.user_id = v_user and sm.status = 'active'
  ) then
    raise exception 'An active squad membership is required' using errcode = '42501';
  end if;
  if exists (
    select 1 from public.focus_session_participants participant
    join public.focus_sessions session on session.id = participant.session_id
    where participant.user_id = v_user and participant.left_at is null
      and session.status = 'active' and session.ends_at > v_now
  ) then
    raise exception 'Leave your current focus session before starting another' using errcode = '23505';
  end if;
  insert into public.focus_sessions(
    squad_id, host_id, activity_title, duration_minutes, room_scope, starts_at, ends_at, status
  ) values (
    p_squad_id, v_user, v_title, p_duration_minutes, 'squad', v_now,
    v_now + make_interval(mins => p_duration_minutes), 'active'
  ) returning id into v_session;
  insert into public.focus_session_participants(session_id, user_id, personal_goal)
  values (v_session, v_user, v_goal);
  return v_session;
end;
$function$;
revoke all on function private.create_focus_session(uuid, text, integer, text) from public, anon;
grant execute on function private.create_focus_session(uuid, text, integer, text) to authenticated;

create or replace function public.create_focus_session(
  p_squad_id uuid, p_activity_title text, p_duration_minutes integer, p_personal_goal text default null
) returns uuid
language sql security invoker
set search_path = pg_catalog, public
as $function$
  select private.create_focus_session(p_squad_id, p_activity_title, p_duration_minutes, p_personal_goal);
$function$;
revoke all on function public.create_focus_session(uuid, text, integer, text) from public, anon;
grant execute on function public.create_focus_session(uuid, text, integer, text) to authenticated;

create or replace function private.complete_focus_session(p_session_id uuid)
returns boolean
language plpgsql security definer
set search_path = pg_catalog, public, auth
as $function$
declare
  v_user uuid := (select auth.uid());
  v_updated integer;
begin
  if v_user is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  update public.focus_sessions
  set status = 'completed'
  where id = p_session_id and host_id = v_user
    and status = 'active' and ends_at <= now();
  get diagnostics v_updated = row_count;
  return v_updated > 0;
end;
$function$;
revoke all on function private.complete_focus_session(uuid) from public, anon;
grant execute on function private.complete_focus_session(uuid) to authenticated;

create or replace function public.complete_focus_session(p_session_id uuid)
returns boolean
language sql security invoker
set search_path = pg_catalog, public
as $function$
  select private.complete_focus_session(p_session_id);
$function$;
revoke all on function public.complete_focus_session(uuid) from public, anon;
grant execute on function public.complete_focus_session(uuid) to authenticated;

drop policy if exists "Members can join visible focus sessions" on public.focus_session_participants;
create policy "Active squad members can join active squad focus sessions"
on public.focus_session_participants for insert to authenticated
with check (
  user_id = (select auth.uid())
  and exists (
    select 1 from public.focus_sessions fs
    join public.squad_members sm on sm.squad_id = fs.squad_id
    where fs.id = focus_session_participants.session_id
      and fs.room_scope = 'squad' and fs.status = 'active' and fs.ends_at > now()
      and sm.user_id = (select auth.uid()) and sm.status = 'active'
  )
);

drop policy if exists "Participants can read visible session rosters" on public.focus_session_participants;
create policy "Active squad members can read focus session rosters"
on public.focus_session_participants for select to authenticated
using (
  exists (
    select 1 from public.focus_sessions fs
    join public.squad_members sm on sm.squad_id = fs.squad_id
    where fs.id = focus_session_participants.session_id
      and fs.room_scope = 'squad'
      and sm.user_id = (select auth.uid()) and sm.status = 'active'
  )
);

drop policy if exists "Members can update their own participation" on public.focus_session_participants;
create policy "Active squad members can update their own participation"
on public.focus_session_participants for update to authenticated
using (
  user_id = (select auth.uid())
  and exists (
    select 1 from public.focus_sessions fs
    join public.squad_members sm on sm.squad_id = fs.squad_id
    where fs.id = focus_session_participants.session_id
      and fs.room_scope = 'squad'
      and sm.user_id = (select auth.uid()) and sm.status = 'active'
  )
)
with check (user_id = (select auth.uid()));
grant select, insert on public.focus_session_participants to authenticated;
grant update (left_at, personal_goal) on public.focus_session_participants to authenticated;
