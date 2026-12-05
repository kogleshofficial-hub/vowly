CREATE OR REPLACE FUNCTION public.toggle_commitment_pause(p_squad_id uuid, p_pause boolean, p_resume_date date DEFAULT NULL::date)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
declare uid uuid:=(select auth.uid()); m public.squad_members%rowtype; tz text:='UTC'; d date; start_day date; metrics jsonb;
begin
 perform pg_catalog.set_config('vowly.allow_commitment_mutation','on',true);
 if uid is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if p_pause is null then raise exception 'Choose pause or resume' using errcode='22023'; end if;
 select * into m from public.squad_members where squad_id=p_squad_id and user_id=uid and status='active' for update;
 if not found then raise exception 'Active squad membership required' using errcode='42501'; end if;
 select coalesce(nullif(timezone,''),'UTC') into tz from public.profile_preferences where user_id=uid;
 if not exists(select 1 from pg_catalog.pg_timezone_names where name=tz) then tz:='UTC'; end if;
 d:=(pg_catalog.now() at time zone tz)::date;
 if p_pause then
  if m.is_paused then return pg_catalog.jsonb_build_object('is_paused',true,'pause_resume_date',m.pause_resume_date); end if;
  if p_resume_date is not null and p_resume_date<=d then raise exception 'Resume date must be after today' using errcode='22023'; end if;
  if exists(select 1 from public.daily_proofs where squad_id=p_squad_id and user_id=uid and proof_date=d)
  or exists(select 1 from public.daily_commitment_logs where squad_id=p_squad_id and user_id=uid and log_date=d and log_status in('completed','absence_checkin')) then
   raise exception 'Today already has a check-in. Pause can begin tomorrow.' using errcode='23505';
  end if;
  update public.squad_members set is_paused=true,paused_at=now(),pause_resume_date=p_resume_date where id=m.id;
  insert into public.daily_commitment_logs(squad_id,user_id,log_date,log_status)
  values(p_squad_id,uid,d,'paused')
  on conflict(user_id,squad_id,log_date) do update set
   log_status=case when public.daily_commitment_logs.log_status in('completed','absence_checkin') then public.daily_commitment_logs.log_status else 'paused' end,
   absence_preset=case when public.daily_commitment_logs.log_status='absence_checkin' then public.daily_commitment_logs.absence_preset else null end,
   is_private_to_user=case when public.daily_commitment_logs.log_status='absence_checkin' then public.daily_commitment_logs.is_private_to_user else false end,updated_at=now();
  if p_resume_date is not null and p_resume_date>d+1 then
   insert into public.daily_commitment_logs(squad_id,user_id,log_date,log_status)
   select p_squad_id,uid,g::date,'paused' from pg_catalog.generate_series((d+1)::timestamp,(p_resume_date-1)::timestamp,interval '1 day') g
   on conflict(user_id,squad_id,log_date) do update set
    log_status=case when public.daily_commitment_logs.log_status in('completed','absence_checkin') then public.daily_commitment_logs.log_status else 'paused' end,updated_at=now();
  end if;
 else
  if not m.is_paused then return pg_catalog.jsonb_build_object('is_paused',false,'pause_resume_date',null); end if;
  start_day:=(m.paused_at at time zone tz)::date;
  if start_day<d then
   insert into public.daily_commitment_logs(squad_id,user_id,log_date,log_status)
   select p_squad_id,uid,g::date,'paused' from pg_catalog.generate_series(start_day::timestamp,(d-1)::timestamp,interval '1 day') g
   where not exists(select 1 from public.daily_proofs dp where dp.squad_id=p_squad_id and dp.user_id=uid and dp.proof_date=g::date)
   on conflict(user_id,squad_id,log_date) do update set
    log_status=case when public.daily_commitment_logs.log_status in('completed','absence_checkin') then public.daily_commitment_logs.log_status else 'paused' end,updated_at=now();
  end if;
  -- The current day becomes active immediately when the member resumes.
  delete from public.daily_commitment_logs where squad_id=p_squad_id and user_id=uid and log_date=d and log_status='paused'
    and not exists(select 1 from public.daily_proofs where squad_id=p_squad_id and user_id=uid and proof_date=d);
  -- Remove future pause placeholders when the member resumes before the selected date.
  if m.pause_resume_date is not null and m.pause_resume_date>d then
   delete from public.daily_commitment_logs pause_row
   where pause_row.squad_id=p_squad_id
     and pause_row.user_id=uid
     and pause_row.log_date>d
     and pause_row.log_date<m.pause_resume_date
     and pause_row.log_status='paused'
     and not exists(
       select 1 from public.daily_proofs dp
       where dp.squad_id=p_squad_id
         and dp.user_id=uid
         and dp.proof_date=pause_row.log_date
     );
  end if;
  update public.squad_members set is_paused=false,paused_at=null,pause_resume_date=null where id=m.id;
 end if;
 metrics:=private.reconcile_commitment_streak(p_squad_id,uid);
 return pg_catalog.jsonb_build_object('is_paused',p_pause,'pause_resume_date',case when p_pause then p_resume_date else null end,'metrics',metrics);
end;
$function$;
REVOKE ALL ON FUNCTION public.toggle_commitment_pause(uuid,boolean,date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.toggle_commitment_pause(uuid,boolean,date) TO authenticated;
