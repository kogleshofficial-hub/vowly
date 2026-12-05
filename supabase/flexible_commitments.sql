-- VOWLY Honest & Flexible Commitments
-- Idempotent migration source. The existing buddy, focus, proof, and squad systems are preserved.

-- Separate private absence notices from actual buddy-to-member messages.
alter table public.buddy_pings
  add column if not exists kind text not null default 'ping',
  add column if not exists handled_at timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.buddy_pings'::regclass
      and conname = 'buddy_pings_kind_check'
  ) then
    alter table public.buddy_pings
      add constraint buddy_pings_kind_check
      check (kind in ('ping', 'absence_notice'));
  end if;
end $$;

ALTER TABLE public.squad_members
  ADD COLUMN IF NOT EXISTS scheduled_days text[] NOT NULL DEFAULT ARRAY['Mon','Tue','Wed','Thu','Fri','Sat','Sun']::text[],
  ADD COLUMN IF NOT EXISTS is_paused boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS paused_at timestamptz,
  ADD COLUMN IF NOT EXISTS pause_resume_date date,
  ADD COLUMN IF NOT EXISTS total_vows_completed integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS best_streak_ever integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS scheduled_days_effective_on date NOT NULL DEFAULT CURRENT_DATE;

CREATE TABLE IF NOT EXISTS public.daily_commitment_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  squad_id uuid NOT NULL REFERENCES public.squads(id) ON DELETE CASCADE,
  log_date date NOT NULL,
  log_status text NOT NULL DEFAULT 'completed' CHECK (log_status IN ('completed','absence_checkin','paused','missed')),
  absence_preset text,
  is_private_to_user boolean NOT NULL DEFAULT false,
  grace_shield_checked boolean NOT NULL DEFAULT false,
  grace_shield_used boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT daily_commitment_logs_user_squad_date_unique UNIQUE(user_id, squad_id, log_date),
  CONSTRAINT daily_commitment_logs_absence_preset_check CHECK (absence_preset IS NULL OR absence_preset IN ('Missed today, back tomorrow','Taking a rest day','Need to adjust my schedule')),
  CONSTRAINT daily_commitment_logs_preset_matches_status CHECK (
    (log_status = 'absence_checkin' AND absence_preset IS NOT NULL)
    OR (log_status <> 'absence_checkin' AND absence_preset IS NULL)
  )
);

ALTER TABLE public.daily_commitment_logs
  ADD COLUMN IF NOT EXISTS absence_preset text,
  ADD COLUMN IF NOT EXISTS is_private_to_user boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS grace_shield_checked boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS grace_shield_used boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

DO $constraints$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.daily_commitment_logs'::regclass AND conname = 'daily_commitment_logs_user_squad_date_unique') THEN
    ALTER TABLE public.daily_commitment_logs ADD CONSTRAINT daily_commitment_logs_user_squad_date_unique UNIQUE(user_id, squad_id, log_date);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.daily_commitment_logs'::regclass AND conname = 'daily_commitment_logs_log_status_check') THEN
    ALTER TABLE public.daily_commitment_logs ADD CONSTRAINT daily_commitment_logs_log_status_check CHECK(log_status IN ('completed','absence_checkin','paused','missed'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.daily_commitment_logs'::regclass AND conname = 'daily_commitment_logs_absence_preset_check') THEN
    ALTER TABLE public.daily_commitment_logs ADD CONSTRAINT daily_commitment_logs_absence_preset_check CHECK(absence_preset IS NULL OR absence_preset IN ('Missed today, back tomorrow','Taking a rest day','Need to adjust my schedule'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.daily_commitment_logs'::regclass AND conname = 'daily_commitment_logs_preset_matches_status') THEN
    ALTER TABLE public.daily_commitment_logs ADD CONSTRAINT daily_commitment_logs_preset_matches_status CHECK(
      (log_status = 'absence_checkin' AND absence_preset IS NOT NULL)
      OR (log_status <> 'absence_checkin' AND absence_preset IS NULL)
    );
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.squad_members'::regclass AND conname = 'squad_members_commitment_counters_nonnegative') THEN
    ALTER TABLE public.squad_members ADD CONSTRAINT squad_members_commitment_counters_nonnegative CHECK(total_vows_completed >= 0 AND best_streak_ever >= 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.squad_members'::regclass AND conname = 'squad_members_scheduled_days_valid') THEN
    ALTER TABLE public.squad_members ADD CONSTRAINT squad_members_scheduled_days_valid CHECK(cardinality(scheduled_days) BETWEEN 1 AND 7 AND scheduled_days <@ ARRAY['Mon','Tue','Wed','Thu','Fri','Sat','Sun']::text[]);
  END IF;
END;
$constraints$;

CREATE TABLE IF NOT EXISTS public.squad_member_schedule_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  squad_member_id uuid NOT NULL REFERENCES public.squad_members(id) ON DELETE CASCADE,
  effective_from date NOT NULL,
  scheduled_days text[] NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS squad_member_schedule_history_member_date_uidx
  ON public.squad_member_schedule_history(squad_member_id, effective_from);
CREATE INDEX IF NOT EXISTS daily_commitment_logs_squad_date_idx
  ON public.daily_commitment_logs(squad_id, log_date DESC);
CREATE INDEX IF NOT EXISTS daily_commitment_logs_user_date_idx
  ON public.daily_commitment_logs(user_id, log_date DESC);

ALTER TABLE public.daily_commitment_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.squad_member_schedule_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS commitment_logs_read_own ON public.daily_commitment_logs;
CREATE POLICY commitment_logs_read_own ON public.daily_commitment_logs
  FOR SELECT TO authenticated USING(user_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS commitment_logs_insert_own ON public.daily_commitment_logs;
CREATE POLICY commitment_logs_insert_own ON public.daily_commitment_logs
  FOR INSERT TO authenticated WITH CHECK (
    user_id = (SELECT auth.uid()) AND log_status <> 'completed'
    AND EXISTS (SELECT 1 FROM public.squad_members sm WHERE sm.squad_id = daily_commitment_logs.squad_id AND sm.user_id = (SELECT auth.uid()) AND sm.status = 'active')
  );
DROP POLICY IF EXISTS commitment_logs_update_own ON public.daily_commitment_logs;
CREATE POLICY commitment_logs_update_own ON public.daily_commitment_logs
  FOR UPDATE TO authenticated USING(user_id = (SELECT auth.uid())) WITH CHECK (
    user_id = (SELECT auth.uid()) AND log_status <> 'completed'
    AND EXISTS (SELECT 1 FROM public.squad_members sm WHERE sm.squad_id = daily_commitment_logs.squad_id AND sm.user_id = (SELECT auth.uid()) AND sm.status = 'active')
  );
DROP POLICY IF EXISTS squad_member_schedule_history_read_own ON public.squad_member_schedule_history;
CREATE POLICY squad_member_schedule_history_read_own ON public.squad_member_schedule_history
  FOR SELECT TO authenticated USING(EXISTS (
    SELECT 1 FROM public.squad_members sm WHERE sm.id = squad_member_schedule_history.squad_member_id AND sm.user_id = (SELECT auth.uid())
  ));
GRANT SELECT, INSERT, UPDATE ON public.daily_commitment_logs TO authenticated;
GRANT SELECT ON public.squad_member_schedule_history TO authenticated;
REVOKE ALL ON public.daily_commitment_logs FROM anon;
REVOKE ALL ON public.squad_member_schedule_history FROM anon;

INSERT INTO public.daily_commitment_logs(squad_id,user_id,log_date,log_status)
SELECT dp.squad_id,dp.user_id,dp.proof_date,'completed'
FROM public.daily_proofs dp
ON CONFLICT(user_id,squad_id,log_date) DO UPDATE SET
  log_status='completed',absence_preset=NULL,is_private_to_user=false,updated_at=now();

UPDATE public.squad_members sm
SET total_vows_completed = greatest(sm.total_vows_completed, counts.total_count),
    best_streak_ever = greatest(sm.best_streak_ever, coalesce(p.longest_streak,0), coalesce(p.current_streak,0))
FROM (SELECT squad_id,user_id,count(*)::integer AS total_count FROM public.daily_proofs GROUP BY squad_id,user_id) counts
LEFT JOIN public.profiles p ON p.id = counts.user_id
WHERE sm.squad_id = counts.squad_id AND sm.user_id = counts.user_id;

INSERT INTO public.squad_member_schedule_history(squad_member_id,effective_from,scheduled_days)
SELECT sm.id, (sm.joined_at AT TIME ZONE coalesce(nullif(pp.timezone,''),'UTC'))::date, sm.scheduled_days
FROM public.squad_members sm
LEFT JOIN public.profile_preferences pp ON pp.user_id = sm.user_id
ON CONFLICT(squad_member_id,effective_from) DO NOTHING;


CREATE OR REPLACE FUNCTION public.log_one_tap_absence(p_squad_id uuid, p_preset text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  uid uuid := (SELECT auth.uid());
  m public.squad_members%rowtype;
  tz text := 'UTC';
  d date;
  buddy uuid;
  buddy_timezone text := 'UTC';
  buddy_notifications_enabled boolean := true;
  buddy_quiet_hours_start time without time zone := '22:00';
  buddy_quiet_hours_end time without time zone := '07:00';
  buddy_local_time time without time zone;
  buddy_in_quiet_hours boolean := false;
  scheduled_days_for_day text[];
  weekday_name text;
  metrics jsonb;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING errcode = '42501';
  END IF;

  IF p_preset IS NULL OR p_preset NOT IN (
    'Missed today, back tomorrow',
    'Taking a rest day',
    'Need to adjust my schedule'
  ) THEN
    RAISE EXCEPTION 'Invalid absence preset' USING errcode = '22023';
  END IF;

  SELECT *
  INTO m
  FROM public.squad_members
  WHERE squad_id = p_squad_id
    AND user_id = uid
    AND status = 'active'
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Active squad membership required' USING errcode = '42501';
  END IF;

  IF m.is_paused THEN
    RAISE EXCEPTION 'Your commitment is paused' USING errcode = '22023';
  END IF;

  SELECT coalesce(nullif(timezone, ''), 'UTC')
  INTO tz
  FROM public.profile_preferences
  WHERE user_id = uid;

  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_timezone_names WHERE name = tz
  ) THEN
    tz := 'UTC';
  END IF;

  d := (pg_catalog.now() AT TIME ZONE tz)::date;

  SELECT sh.scheduled_days
  INTO scheduled_days_for_day
  FROM public.squad_member_schedule_history sh
  WHERE sh.squad_member_id = m.id
    AND sh.effective_from <= d
  ORDER BY sh.effective_from DESC
  LIMIT 1;

  IF scheduled_days_for_day IS NULL THEN
    scheduled_days_for_day := CASE
      WHEN m.scheduled_days_effective_on IS NOT NULL AND d >= m.scheduled_days_effective_on
        THEN coalesce(m.scheduled_days, ARRAY['Mon','Tue','Wed','Thu','Fri','Sat','Sun']::text[])
      ELSE ARRAY['Mon','Tue','Wed','Thu','Fri','Sat','Sun']::text[]
    END;
  END IF;

  weekday_name := CASE extract(isodow FROM d)::integer
    WHEN 1 THEN 'Mon' WHEN 2 THEN 'Tue' WHEN 3 THEN 'Wed'
    WHEN 4 THEN 'Thu' WHEN 5 THEN 'Fri' WHEN 6 THEN 'Sat' ELSE 'Sun'
  END;

  IF EXISTS (
    SELECT 1
    FROM public.daily_proofs
    WHERE squad_id = p_squad_id
      AND user_id = uid
      AND proof_date = d
  ) OR EXISTS (
    SELECT 1
    FROM public.daily_commitment_logs
    WHERE squad_id = p_squad_id
      AND user_id = uid
      AND log_date = d
      AND log_status = 'completed'
  ) THEN
    RAISE EXCEPTION 'Today is already checked in' USING errcode = '23505';
  END IF;

  INSERT INTO public.daily_commitment_logs(
    squad_id,
    user_id,
    log_date,
    log_status,
    absence_preset,
    is_private_to_user
  )
  VALUES (
    p_squad_id,
    uid,
    d,
    'absence_checkin',
    p_preset,
    true
  )
  ON CONFLICT (user_id, squad_id, log_date)
  DO UPDATE SET
    log_status = 'absence_checkin',
    absence_preset = EXCLUDED.absence_preset,
    is_private_to_user = true,
    grace_shield_used = false,
    grace_shield_checked = false,
    updated_at = pg_catalog.now();

  SELECT b.buddy_id
  INTO buddy
  FROM public.squad_buddies b
  JOIN public.squad_members buddy_member
    ON buddy_member.squad_id = b.squad_id
    AND buddy_member.user_id = b.buddy_id
    AND buddy_member.status = 'active'
  WHERE b.squad_id = p_squad_id
    AND b.user_id = uid
    AND b.week_start_date = pg_catalog.date_trunc('week', d::timestamp)::date
  ORDER BY b.created_at DESC
  LIMIT 1;

  IF buddy IS NOT NULL THEN
    SELECT
      coalesce(nullif(pp.timezone, ''), 'UTC'),
      coalesce(pp.buddy_notifications_enabled, true),
      coalesce(pp.buddy_quiet_hours_start, '22:00'::time),
      coalesce(pp.buddy_quiet_hours_end, '07:00'::time)
    INTO
      buddy_timezone,
      buddy_notifications_enabled,
      buddy_quiet_hours_start,
      buddy_quiet_hours_end
    FROM public.profile_preferences pp
    WHERE pp.user_id = buddy;

    IF NOT FOUND THEN
      buddy_timezone := 'UTC';
      buddy_notifications_enabled := true;
      buddy_quiet_hours_start := '22:00';
      buddy_quiet_hours_end := '07:00';
    END IF;

    IF NOT EXISTS (
      SELECT 1
      FROM pg_catalog.pg_timezone_names
      WHERE name = buddy_timezone
    ) THEN
      buddy_timezone := 'UTC';
    END IF;

    buddy_local_time := (pg_catalog.now() AT TIME ZONE buddy_timezone)::time;
    buddy_in_quiet_hours :=
      buddy_quiet_hours_start <> buddy_quiet_hours_end
      AND CASE
        WHEN buddy_quiet_hours_start < buddy_quiet_hours_end THEN
          buddy_local_time >= buddy_quiet_hours_start
          AND buddy_local_time < buddy_quiet_hours_end
        ELSE
          buddy_local_time >= buddy_quiet_hours_start
          OR buddy_local_time < buddy_quiet_hours_end
      END;

    IF p_preset = 'Missed today, back tomorrow'
       AND weekday_name = ANY(scheduled_days_for_day)
       AND buddy_notifications_enabled
       AND NOT buddy_in_quiet_hours THEN
      INSERT INTO public.buddy_pings(
        squad_id,
        sender_id,
        recipient_id,
        prompt_text,
        missed_date,
        kind
      )
      VALUES (
        p_squad_id,
        uid,
        buddy,
        'Your buddy logged a missed commitment.',
        d,
        'absence_notice'
      )
      ON CONFLICT (squad_id, sender_id, recipient_id, missed_date)
        WHERE missed_date IS NOT NULL
      DO NOTHING;
    END IF;
  END IF;

  metrics := private.reconcile_commitment_streak(p_squad_id, uid);

  RETURN pg_catalog.jsonb_build_object(
    'log_status', 'absence_checkin',
    'log_date', d,
    'is_private_to_user', true,
    'metrics', metrics
  );
END;
$function$;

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

CREATE OR REPLACE FUNCTION public.update_flexible_commitment(p_squad_id uuid, p_habit_title text, p_scheduled_days text[])
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
declare
 uid uuid:=(select auth.uid());
 title_value text:=pg_catalog.btrim(coalesce(p_habit_title,''));
 tz text:='UTC';
 d date;
 m public.squad_members%rowtype;
 metrics jsonb;
begin
 perform pg_catalog.set_config('vowly.allow_commitment_mutation','on',true);
 if uid is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if pg_catalog.char_length(title_value) not between 3 and 120 then raise exception 'Daily target must be between 3 and 120 characters' using errcode='22023'; end if;
 if p_scheduled_days is null or pg_catalog.cardinality(p_scheduled_days) not between 1 and 7
  or not(p_scheduled_days <@ array['Mon','Tue','Wed','Thu','Fri','Sat','Sun']::text[])
  or pg_catalog.cardinality(p_scheduled_days)<>(select count(distinct day_value) from pg_catalog.unnest(p_scheduled_days) as x(day_value)) then
  raise exception 'Select at least one valid day, without duplicates' using errcode='22023';
 end if;
 select * into m from public.squad_members where squad_id=p_squad_id and user_id=uid and status='active' for update;
 if not found then raise exception 'Active squad membership required' using errcode='42501'; end if;
 select coalesce(nullif(timezone,''),'UTC') into tz from public.profile_preferences where user_id=uid;
 if not exists(select 1 from pg_catalog.pg_timezone_names where name=tz) then tz:='UTC'; end if;
 d:=(pg_catalog.now() at time zone tz)::date;
 insert into public.squad_member_schedule_history(squad_member_id,effective_from,scheduled_days)
 values(m.id,(m.joined_at at time zone tz)::date,m.scheduled_days)
 on conflict(squad_member_id,effective_from) do nothing;
 update public.squad_members set habit_title=title_value,scheduled_days=p_scheduled_days,scheduled_days_effective_on=d+1
 where id=m.id;
 insert into public.squad_member_schedule_history(squad_member_id,effective_from,scheduled_days)
 values(m.id,d+1,p_scheduled_days)
 on conflict(squad_member_id,effective_from) do update set scheduled_days=excluded.scheduled_days;
 metrics:=private.reconcile_commitment_streak(p_squad_id,uid);
 return pg_catalog.jsonb_build_object('habit_title',title_value,'scheduled_days',p_scheduled_days,'scheduled_days_effective_on',d+1,'metrics',metrics);
end;
$function$;

CREATE OR REPLACE FUNCTION public.get_squad_commitment_status(p_squad_id uuid, p_log_date date DEFAULT NULL)
RETURNS TABLE(user_id uuid, status_code text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_timezone text := 'UTC';
  v_today date;
  v_date date;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING errcode = '42501';
  END IF;

  SELECT coalesce(nullif(pp.timezone, ''), 'UTC') INTO v_timezone
  FROM public.profile_preferences pp WHERE pp.user_id = v_uid;
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_timezone_names WHERE name = v_timezone) THEN
    v_timezone := 'UTC';
  END IF;
  v_today := (pg_catalog.now() AT TIME ZONE v_timezone)::date;
  v_date := coalesce(p_log_date, v_today);

  IF NOT EXISTS (
    SELECT 1 FROM public.squad_members viewer
    WHERE viewer.squad_id = p_squad_id AND viewer.user_id = v_uid AND viewer.status = 'active'
  ) THEN
    RAISE EXCEPTION 'Active squad membership required' USING errcode = '42501';
  END IF;

  -- Reconcile only the caller's own state when an auto-resume date has arrived.
  IF EXISTS (
    SELECT 1 FROM public.squad_members own_member
    WHERE own_member.squad_id = p_squad_id
      AND own_member.user_id = v_uid
      AND own_member.status = 'active'
      AND own_member.is_paused
      AND own_member.pause_resume_date IS NOT NULL
      AND own_member.pause_resume_date <= v_today
  ) THEN
    PERFORM private.reconcile_commitment_streak(p_squad_id, v_uid);
  END IF;

  RETURN QUERY
  SELECT sm.user_id,
    CASE
      WHEN EXISTS (
        SELECT 1 FROM public.daily_proofs dp
        WHERE dp.squad_id = sm.squad_id AND dp.user_id = sm.user_id AND dp.proof_date = v_date
      ) OR log_row.log_status = 'completed' THEN 'checked_in'
      WHEN log_row.log_status = 'absence_checkin' THEN
        CASE WHEN log_row.absence_preset = 'Taking a rest day' THEN 'rest_day' ELSE 'back_tomorrow' END
      WHEN log_row.log_status = 'paused' OR (
        sm.is_paused AND sm.paused_at IS NOT NULL
        AND v_date >= (sm.paused_at AT TIME ZONE coalesce(nullif(pref.timezone, ''), 'UTC'))::date
        AND (sm.pause_resume_date IS NULL OR v_date < sm.pause_resume_date)
      ) THEN 'paused'
      WHEN log_row.log_status = 'missed' THEN 'missed'
      WHEN NOT (
        CASE extract(isodow FROM v_date)::integer
          WHEN 1 THEN 'Mon' WHEN 2 THEN 'Tue' WHEN 3 THEN 'Wed'
          WHEN 4 THEN 'Thu' WHEN 5 THEN 'Fri' WHEN 6 THEN 'Sat' ELSE 'Sun'
        END = ANY(coalesce(history.scheduled_days,
          CASE WHEN v_date >= sm.scheduled_days_effective_on THEN sm.scheduled_days
          ELSE ARRAY['Mon','Tue','Wed','Thu','Fri','Sat','Sun']::text[] END))
      ) THEN 'scheduled_rest'
      WHEN v_date < (pg_catalog.now() AT TIME ZONE coalesce(nullif(pref.timezone, ''), 'UTC'))::date THEN 'missed'
      ELSE 'ready'
    END
  FROM public.squad_members sm
  LEFT JOIN public.profile_preferences pref ON pref.user_id = sm.user_id
  LEFT JOIN public.daily_commitment_logs log_row
    ON log_row.squad_id = sm.squad_id AND log_row.user_id = sm.user_id AND log_row.log_date = v_date
  LEFT JOIN LATERAL (
    SELECT sh.scheduled_days FROM public.squad_member_schedule_history sh
    WHERE sh.squad_member_id = sm.id AND sh.effective_from <= v_date
    ORDER BY sh.effective_from DESC LIMIT 1
  ) history ON true
  WHERE sm.squad_id = p_squad_id AND sm.status = 'active'
  ORDER BY sm.joined_at;
END;
$function$;
REVOKE ALL ON FUNCTION public.log_one_tap_absence(uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.log_one_tap_absence(uuid,text) TO authenticated;
REVOKE ALL ON FUNCTION public.toggle_commitment_pause(uuid,boolean,date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.toggle_commitment_pause(uuid,boolean,date) TO authenticated;
REVOKE ALL ON FUNCTION public.update_flexible_commitment(uuid,text,text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_flexible_commitment(uuid,text,text[]) TO authenticated;
REVOKE ALL ON FUNCTION public.get_squad_commitment_status(uuid,date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_squad_commitment_status(uuid,date) TO authenticated;

create or replace function private.send_buddy_ping_from_absence_notice(p_notice_id uuid)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $function$
declare
  v_user uuid := (select auth.uid());
  v_notice public.buddy_pings%rowtype;
  v_timezone text := 'UTC';
  v_notifications_enabled boolean := true;
  v_quiet_start time without time zone := '22:00';
  v_quiet_end time without time zone := '07:00';
  v_local_time time without time zone;
  v_log_status text;
  v_absence_preset text;
  v_ping_id uuid;
begin
  if v_user is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select ping.* into v_notice
  from public.buddy_pings ping
  where ping.id = p_notice_id
    and ping.kind = 'absence_notice'
    and ping.recipient_id = v_user
    and ping.handled_at is null
  for update;

  if not found then
    raise exception 'This private update is no longer available' using errcode = 'P0002';
  end if;

  if not exists (
    select 1 from public.squad_members sm
    where sm.squad_id = v_notice.squad_id and sm.user_id = v_user and sm.status = 'active'
  ) or not exists (
    select 1 from public.squad_members sm
    where sm.squad_id = v_notice.squad_id and sm.user_id = v_notice.sender_id and sm.status = 'active'
  ) then
    raise exception 'Both people must still be active squad members' using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.squad_buddies pairing
    where pairing.squad_id = v_notice.squad_id
      and pairing.week_start_date between date_trunc('week', now())::date - 1
                                      and date_trunc('week', now())::date + 1
      and (
        (pairing.user_id = v_user and pairing.buddy_id = v_notice.sender_id)
        or (pairing.user_id = v_notice.sender_id and pairing.buddy_id = v_user)
      )
  ) then
    raise exception 'A current weekly buddy pairing is required' using errcode = '42501';
  end if;

  select coalesce(nullif(pp.timezone, ''), 'UTC'),
         coalesce(pp.buddy_notifications_enabled, true),
         coalesce(pp.buddy_quiet_hours_start, '22:00'::time),
         coalesce(pp.buddy_quiet_hours_end, '07:00'::time)
    into v_timezone, v_notifications_enabled, v_quiet_start, v_quiet_end
  from public.profile_preferences pp
  where pp.user_id = v_notice.sender_id;

  if not exists (select 1 from pg_catalog.pg_timezone_names where name = v_timezone) then
    v_timezone := 'UTC';
  end if;
  if not v_notifications_enabled then
    raise exception 'This member has turned off buddy check-ins' using errcode = '42501';
  end if;

  v_local_time := (now() at time zone v_timezone)::time;
  if v_quiet_start <> v_quiet_end and (
    case
      when v_quiet_start < v_quiet_end
        then v_local_time >= v_quiet_start and v_local_time < v_quiet_end
      else v_local_time >= v_quiet_start or v_local_time < v_quiet_end
    end
  ) then
    raise exception 'Buddy quiet hours are active for this member' using errcode = 'P0001';
  end if;

  select log_row.log_status, log_row.absence_preset
    into v_log_status, v_absence_preset
  from public.daily_commitment_logs log_row
  where log_row.squad_id = v_notice.squad_id
    and log_row.user_id = v_notice.sender_id
    and log_row.log_date = v_notice.missed_date;

  if v_log_status <> 'absence_checkin'
     or v_absence_preset <> 'Missed today, back tomorrow'
     or exists (
       select 1 from public.daily_proofs dp
       where dp.squad_id = v_notice.squad_id
         and dp.user_id = v_notice.sender_id
         and dp.proof_date = v_notice.missed_date
     ) then
    raise exception 'The commitment status has changed' using errcode = 'P0001';
  end if;

  insert into public.buddy_pings (
    squad_id, sender_id, recipient_id, prompt_text, missed_date, kind
  ) values (
    v_notice.squad_id, v_user, v_notice.sender_id, 'You good?', v_notice.missed_date, 'ping'
  )
  on conflict (squad_id, sender_id, recipient_id, missed_date)
    where missed_date is not null
  do nothing
  returning id into v_ping_id;

  if v_ping_id is null then
    raise exception 'A private check-in was already sent for that day' using errcode = '23505';
  end if;

  update public.buddy_pings
  set handled_at = now()
  where id = v_notice.id and recipient_id = v_user and handled_at is null;

  return v_ping_id;
end;
$function$;

revoke all on function private.send_buddy_ping_from_absence_notice(uuid) from public, anon;
grant execute on function private.send_buddy_ping_from_absence_notice(uuid) to authenticated;

create or replace function public.send_buddy_ping_from_absence_notice(p_notice_id uuid)
returns uuid
language sql
security invoker
set search_path = pg_catalog, public
as $function$
  select private.send_buddy_ping_from_absence_notice(p_notice_id);
$function$;

revoke all on function public.send_buddy_ping_from_absence_notice(uuid) from public, anon;
grant execute on function public.send_buddy_ping_from_absence_notice(uuid) to authenticated;

create or replace function private.reply_weekly_buddy_ping(
  p_ping_id uuid,
  p_reply_text text
) returns boolean
language plpgsql
security definer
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

  update public.buddy_pings
  set reply_text = p_reply_text
  where id = p_ping_id
    and recipient_id = v_user
    and kind = 'ping'
    and reply_text is null;

  get diagnostics v_updated = row_count;
  if v_updated = 0 then
    raise exception 'This private check-in is no longer available' using errcode = 'P0002';
  end if;
  return true;
end;
$function$;

revoke all on function private.reply_weekly_buddy_ping(uuid, text) from public, anon;
grant execute on function private.reply_weekly_buddy_ping(uuid, text) to authenticated;

create or replace function public.reply_weekly_buddy_ping(
  p_ping_id uuid,
  p_reply_text text
) returns boolean
language sql
security invoker
set search_path = pg_catalog, public
as $function$
  select private.reply_weekly_buddy_ping(p_ping_id, p_reply_text);
$function$;

revoke all on function public.reply_weekly_buddy_ping(uuid, text) from public, anon;
grant execute on function public.reply_weekly_buddy_ping(uuid, text) to authenticated;

NOTIFY pgrst, 'reload schema';

drop function if exists public.get_my_squad_commitment_settings(uuid);

create function public.get_my_squad_commitment_settings(p_squad_id uuid default null)
returns table (
  id uuid,
  squad_id uuid,
  habit_title text,
  daily_deadline_hour integer,
  scheduled_days text[],
  scheduled_days_effective_on date,
  is_paused boolean,
  paused_at timestamptz,
  pause_resume_date date,
  total_vows_completed integer,
  best_streak_ever integer,
  joined_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $function$
  select
    sm.id,
    sm.squad_id,
    sm.habit_title,
    sm.daily_deadline_hour,
    sm.scheduled_days,
    sm.scheduled_days_effective_on,
    sm.is_paused,
    sm.paused_at,
    sm.pause_resume_date,
    sm.total_vows_completed,
    sm.best_streak_ever,
    sm.joined_at
  from public.squad_members sm
  where sm.user_id = (select auth.uid())
    and sm.status = 'active'
    and (p_squad_id is null or sm.squad_id = p_squad_id)
  order by sm.joined_at desc
  limit 1;
$function$;

revoke all on function public.get_my_squad_commitment_settings(uuid) from public, anon;
grant execute on function public.get_my_squad_commitment_settings(uuid) to authenticated;

NOTIFY pgrst, 'reload schema';

revoke select on table public.squad_members from public, anon, authenticated;
grant select (
  id,
  squad_id,
  user_id,
  habit_title,
  status,
  role,
  agreed_to_pact,
  agreed_at,
  joined_at,
  total_vows_completed,
  best_streak_ever
) on table public.squad_members to authenticated;

NOTIFY pgrst, 'reload schema';
