-- Restrict the legacy plural status API to the caller's own commitment history.
create or replace function public.get_squad_commitment_statuses(
  p_squad_id uuid,
  p_start_date date,
  p_end_date date
)
returns table(user_id uuid, log_date date, log_status text, status_label text)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  uid uuid := (select auth.uid());
  local_today date;
begin
  if uid is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if p_end_date < p_start_date or p_end_date - p_start_date > 89 then
    raise exception 'Date range must contain no more than 90 days' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.squad_members
    where squad_id = p_squad_id and user_id = uid and status = 'active'
  ) then raise exception 'Active squad membership required' using errcode = '42501'; end if;

  select (pg_catalog.now() at time zone coalesce(nullif(timezone, ''), 'UTC'))::date
    into local_today
  from public.profile_preferences where user_id = uid;
  local_today := coalesce(local_today, (pg_catalog.now() at time zone 'UTC')::date);

  return query
  select sm.user_id, d.day_date,
    case
      when exists (select 1 from public.daily_proofs dp where dp.squad_id = p_squad_id and dp.user_id = sm.user_id and dp.proof_date = d.day_date) then 'completed'
      when l.log_status is not null then l.log_status
      when sm.is_paused
        and d.day_date >= (sm.paused_at at time zone coalesce(nullif(pp.timezone, ''), 'UTC'))::date
        and (sm.pause_resume_date is null or d.day_date < sm.pause_resume_date) then 'paused'
      when (case extract(isodow from d.day_date)
        when 1 then 'Mon' when 2 then 'Tue' when 3 then 'Wed'
        when 4 then 'Thu' when 5 then 'Fri' when 6 then 'Sat' else 'Sun' end
      ) <> all(coalesce(sh.scheduled_days, sm.scheduled_days)) then 'paused'
      when d.day_date < local_today then 'missed' else 'pending'
    end,
    case
      when exists (select 1 from public.daily_proofs dp where dp.squad_id = p_squad_id and dp.user_id = sm.user_id and dp.proof_date = d.day_date) then 'CHECKED IN'
      when l.log_status = 'absence_checkin' and l.absence_preset = 'Taking a rest day' then 'REST DAY'
      when l.log_status = 'absence_checkin' then 'BACK TOMORROW'
      when l.log_status = 'paused' then 'PAUSED'
      when l.log_status = 'missed' then 'MISSED'
      when sm.is_paused
        and d.day_date >= (sm.paused_at at time zone coalesce(nullif(pp.timezone, ''), 'UTC'))::date
        and (sm.pause_resume_date is null or d.day_date < sm.pause_resume_date) then 'PAUSED'
      when (case extract(isodow from d.day_date)
        when 1 then 'Mon' when 2 then 'Tue' when 3 then 'Wed'
        when 4 then 'Thu' when 5 then 'Fri' when 6 then 'Sat' else 'Sun' end
      ) <> all(coalesce(sh.scheduled_days, sm.scheduled_days)) then 'REST DAY'
      when d.day_date < local_today then 'MISSED' else 'PENDING'
    end
  from public.squad_members sm
  left join public.profile_preferences pp on pp.user_id = sm.user_id
  cross join lateral (
    select g::date as day_date
    from pg_catalog.generate_series(p_start_date::timestamp, p_end_date::timestamp, interval '1 day') g
  ) d
  left join lateral (
    select h.scheduled_days from public.squad_member_schedule_history h
    where h.squad_member_id = sm.id and h.effective_from <= d.day_date
    order by h.effective_from desc limit 1
  ) sh on true
  left join public.daily_commitment_logs l
    on l.squad_id = p_squad_id and l.user_id = sm.user_id and l.log_date = d.day_date
  where sm.squad_id = p_squad_id and sm.status = 'active' and sm.user_id = uid
    and (
      d.day_date < local_today
      or (d.day_date = local_today and (
        exists (select 1 from public.daily_proofs dp where dp.squad_id = p_squad_id and dp.user_id = sm.user_id and dp.proof_date = d.day_date)
        or l.log_status is not null or sm.is_paused
        or (case extract(isodow from d.day_date)
          when 1 then 'Mon' when 2 then 'Tue' when 3 then 'Wed'
          when 4 then 'Thu' when 5 then 'Fri' when 6 then 'Sat' else 'Sun' end
        ) <> all(coalesce(sh.scheduled_days, sm.scheduled_days))
      ))
    )
  order by sm.user_id, d.day_date;
end;
$function$;

revoke all on function public.get_squad_commitment_statuses(uuid, date, date) from public, anon;
grant execute on function public.get_squad_commitment_statuses(uuid, date, date) to authenticated;

notify pgrst, 'reload schema';
