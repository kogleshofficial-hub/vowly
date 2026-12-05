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
        missed_date
      )
      VALUES (
        p_squad_id,
        uid,
        buddy,
        'A quiet check-in was logged. You good?',
        d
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

NOTIFY pgrst, 'reload schema';
