create unique index if not exists squad_buddies_one_primary_buddy_per_week
  on public.squad_buddies (squad_id, buddy_id, week_start_date);

create or replace function public.get_squad_commitment_status(p_squad_id uuid, p_log_date date default null)
returns table(user_id uuid, status_code text)
language plpgsql security definer
set search_path = ''
as $function$
declare
  v_uid uuid := (select auth.uid());
  v_timezone text := 'UTC';
  v_today date;
  v_date date;
begin
  if v_uid is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  select coalesce(nullif(pp.timezone, ''), 'UTC') into v_timezone
  from public.profile_preferences pp where pp.user_id = v_uid;
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = v_timezone) then v_timezone := 'UTC'; end if;
  v_today := (pg_catalog.now() at time zone v_timezone)::date;
  v_date := coalesce(p_log_date, v_today);

  if not exists (
    select 1 from public.squad_members viewer
    where viewer.squad_id = p_squad_id and viewer.user_id = v_uid and viewer.status = 'active'
  ) then raise exception 'Active squad membership required' using errcode = '42501'; end if;

  if exists (
    select 1 from public.squad_members own_member
    where own_member.squad_id = p_squad_id and own_member.user_id = v_uid
      and own_member.status = 'active' and own_member.is_paused
      and own_member.pause_resume_date is not null and own_member.pause_resume_date <= v_today
  ) then
    perform private.reconcile_commitment_streak(p_squad_id, v_uid);
  end if;

  return query
  select sm.user_id,
    case
      when exists (
        select 1 from public.daily_proofs dp
        where dp.squad_id = sm.squad_id and dp.user_id = sm.user_id and dp.proof_date = v_date
      ) or log_row.log_status = 'completed' then 'checked_in'
      when log_row.log_status = 'absence_checkin' then
        case when log_row.absence_preset = 'Taking a rest day' then 'rest_day' else 'back_tomorrow' end
      when log_row.log_status = 'paused' or (
        sm.is_paused and sm.paused_at is not null
        and v_date >= (sm.paused_at at time zone coalesce(nullif(pref.timezone, ''), 'UTC'))::date
        and (sm.pause_resume_date is null or v_date < sm.pause_resume_date)
      ) then 'paused'
      when log_row.log_status = 'missed' then 'missed'
      when not (
        case extract(isodow from v_date)::integer
          when 1 then 'Mon' when 2 then 'Tue' when 3 then 'Wed'
          when 4 then 'Thu' when 5 then 'Fri' when 6 then 'Sat' else 'Sun'
        end = any(coalesce(history.scheduled_days,
          case when v_date >= sm.scheduled_days_effective_on then sm.scheduled_days
          else array['Mon','Tue','Wed','Thu','Fri','Sat','Sun']::text[] end))
      ) then 'scheduled_rest'
      when v_date < (pg_catalog.now() at time zone coalesce(nullif(pref.timezone, ''), 'UTC'))::date then 'missed'
      else 'ready'
    end
  from public.squad_members sm
  left join public.profile_preferences pref on pref.user_id = sm.user_id
  left join public.daily_commitment_logs log_row
    on log_row.squad_id = sm.squad_id and log_row.user_id = sm.user_id and log_row.log_date = v_date
  left join lateral (
    select sh.scheduled_days from public.squad_member_schedule_history sh
    where sh.squad_member_id = sm.id and sh.effective_from <= v_date
    order by sh.effective_from desc limit 1
  ) history on true
  where sm.squad_id = p_squad_id and sm.status = 'active' and sm.user_id = v_uid;
end;
$function$;
revoke all on function public.get_squad_commitment_status(uuid, date) from public, anon;
grant execute on function public.get_squad_commitment_status(uuid, date) to authenticated;

create or replace function private.weekly_buddy_ping_is_eligible(
  p_squad_id uuid, p_sender_id uuid, p_recipient_id uuid, p_missed_date date
) returns boolean
language plpgsql security definer
set search_path = pg_catalog, public, auth
as $function$
declare
  v_user uuid := (select auth.uid());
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
begin
  if v_user is null or p_sender_id is distinct from v_user or p_squad_id is null
    or p_recipient_id is null or p_recipient_id = p_sender_id or p_missed_date is null then
    return false;
  end if;
  if not exists (
    select 1 from public.squad_members sm where sm.squad_id = p_squad_id and sm.user_id = p_sender_id and sm.status = 'active'
  ) or not exists (
    select 1 from public.squad_members sm where sm.squad_id = p_squad_id and sm.user_id = p_recipient_id and sm.status = 'active'
  ) then return false; end if;
  if not exists (
    select 1 from public.squad_buddies pairing
    where pairing.squad_id = p_squad_id
      and pairing.week_start_date between date_trunc('week', now())::date - 1 and date_trunc('week', now())::date + 1
      and ((pairing.user_id = p_sender_id and pairing.buddy_id = p_recipient_id)
        or (pairing.user_id = p_recipient_id and pairing.buddy_id = p_sender_id))
  ) then return false; end if;

  select coalesce(nullif(pp.timezone, ''), 'UTC'),
         coalesce(pp.buddy_notifications_enabled, true),
         coalesce(pp.buddy_quiet_hours_start, '22:00'::time),
         coalesce(pp.buddy_quiet_hours_end, '07:00'::time)
    into v_timezone, v_notifications_enabled, v_quiet_start, v_quiet_end
  from public.profile_preferences pp where pp.user_id = p_recipient_id;
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = v_timezone) then v_timezone := 'UTC'; end if;
  if not v_notifications_enabled then return false; end if;
  v_today := (now() at time zone v_timezone)::date;
  v_local_time := (now() at time zone v_timezone)::time;
  if p_missed_date <> v_today - 1 then return false; end if;
  if v_quiet_start <> v_quiet_end and (
    case when v_quiet_start < v_quiet_end
      then v_local_time >= v_quiet_start and v_local_time < v_quiet_end
      else v_local_time >= v_quiet_start or v_local_time < v_quiet_end
    end
  ) then return false; end if;

  select sm.* into v_member from public.squad_members sm
  where sm.squad_id = p_squad_id and sm.user_id = p_recipient_id and sm.status = 'active';
  if not found or p_missed_date < (v_member.joined_at at time zone v_timezone)::date then return false; end if;
  if exists (
    select 1 from public.daily_proofs dp where dp.squad_id = p_squad_id and dp.user_id = p_recipient_id and dp.proof_date = p_missed_date
  ) then return false; end if;
  select log_row.log_status into v_log_status
  from public.daily_commitment_logs log_row
  where log_row.squad_id = p_squad_id and log_row.user_id = p_recipient_id and log_row.log_date = p_missed_date;
  if v_log_status in ('completed', 'absence_checkin', 'paused') then return false; end if;
  if v_member.is_paused and v_member.paused_at is not null
     and p_missed_date >= (v_member.paused_at at time zone v_timezone)::date
     and (v_member.pause_resume_date is null or p_missed_date < v_member.pause_resume_date) then return false; end if;

  select history.scheduled_days into v_scheduled_days
  from public.squad_member_schedule_history history
  where history.squad_member_id = v_member.id and history.effective_from <= p_missed_date
  order by history.effective_from desc limit 1;
  if v_scheduled_days is null then
    v_scheduled_days := case
      when v_member.scheduled_days_effective_on is not null and p_missed_date >= v_member.scheduled_days_effective_on
        then coalesce(v_member.scheduled_days, array['Mon','Tue','Wed','Thu','Fri','Sat','Sun']::text[])
      else array['Mon','Tue','Wed','Thu','Fri','Sat','Sun']::text[]
    end;
  end if;
  v_weekday := case extract(isodow from p_missed_date)::integer
    when 1 then 'Mon' when 2 then 'Tue' when 3 then 'Wed'
    when 4 then 'Thu' when 5 then 'Fri' when 6 then 'Sat' else 'Sun'
  end;
  if not (v_weekday = any(v_scheduled_days)) then return false; end if;
  return not exists (
    select 1 from public.buddy_pings ping
    where ping.squad_id = p_squad_id and ping.sender_id = p_sender_id
      and ping.recipient_id = p_recipient_id and ping.missed_date = p_missed_date
  );
end;
$function$;
revoke all on function private.weekly_buddy_ping_is_eligible(uuid, uuid, uuid, date) from public, anon;
grant execute on function private.weekly_buddy_ping_is_eligible(uuid, uuid, uuid, date) to authenticated;

create or replace function private.send_weekly_buddy_ping(p_squad_id uuid, p_recipient_id uuid, p_missed_date date)
returns uuid
language plpgsql security definer
set search_path = pg_catalog, public, auth
as $function$
declare v_sender uuid := (select auth.uid()); v_ping uuid;
begin
  if not private.weekly_buddy_ping_is_eligible(p_squad_id, v_sender, p_recipient_id, p_missed_date) then
    raise exception 'A private check-in is not available for this member right now' using errcode = 'P0001';
  end if;
  insert into public.buddy_pings(squad_id, sender_id, recipient_id, prompt_text, missed_date)
  values (p_squad_id, v_sender, p_recipient_id, 'You good?', p_missed_date)
  on conflict (squad_id, sender_id, recipient_id, missed_date)
    where missed_date is not null do nothing
  returning id into v_ping;
  if v_ping is null then raise exception 'A private check-in was already sent for that day' using errcode = '23505'; end if;
  return v_ping;
end;
$function$;
revoke all on function private.send_weekly_buddy_ping(uuid, uuid, date) from public, anon;
grant execute on function private.send_weekly_buddy_ping(uuid, uuid, date) to authenticated;

create or replace function public.get_weekly_buddy_missed_status(p_squad_id uuid, p_buddy_id uuid, p_missed_date date)
returns boolean
language plpgsql security definer
set search_path = pg_catalog, public, auth
as $function$
declare v_user uuid := (select auth.uid());
begin
  if v_user is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  return private.weekly_buddy_ping_is_eligible(p_squad_id, v_user, p_buddy_id, p_missed_date);
end;
$function$;
revoke all on function public.get_weekly_buddy_missed_status(uuid, uuid, date) from public, anon;
grant execute on function public.get_weekly_buddy_missed_status(uuid, uuid, date) to authenticated;

create or replace function private.leave_current_squad()
returns uuid
language plpgsql security definer
set search_path = pg_catalog, public, auth
as $function$
declare
  v_user uuid := (select auth.uid());
  v_squad_id uuid;
  v_role text;
  v_next_owner uuid;
begin
  if v_user is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  select sm.squad_id, sm.role into v_squad_id, v_role
  from public.squad_members sm
  where sm.user_id = v_user and sm.status = 'active'
  order by sm.joined_at desc limit 1 for update;
  if v_squad_id is null then raise exception 'You are not in an active squad' using errcode = 'P0002'; end if;
  update public.squad_members set status = 'left'
  where squad_id = v_squad_id and user_id = v_user and status = 'active';
  if v_role = 'owner' then
    select sm.user_id into v_next_owner
    from public.squad_members sm
    where sm.squad_id = v_squad_id and sm.status = 'active'
    order by sm.joined_at, sm.user_id limit 1;
    if v_next_owner is not null then
      update public.squad_members set role = 'owner'
      where squad_id = v_squad_id and user_id = v_next_owner and status = 'active';
    end if;
  end if;
  if not exists (select 1 from public.squad_members sm where sm.squad_id = v_squad_id and sm.status = 'active') then
    update public.squads set status = 'archived' where id = v_squad_id and status = 'active';
  end if;
  return v_squad_id;
end;
$function$;
revoke all on function private.leave_current_squad() from public, anon;
grant execute on function private.leave_current_squad() to authenticated;

create or replace function public.leave_current_squad()
returns uuid
language sql security invoker
set search_path = pg_catalog, public
as $function$
  select private.leave_current_squad();
$function$;
revoke all on function public.leave_current_squad() from public, anon;
grant execute on function public.leave_current_squad() to authenticated;

notify pgrst, 'reload schema';
