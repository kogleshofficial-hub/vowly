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
REVOKE ALL ON FUNCTION public.get_squad_commitment_status(uuid,date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_squad_commitment_status(uuid,date) TO authenticated;
