-- Export the signed-in member's own VOWLY data without exposing peer records.

create or replace function private.export_my_vowly_data()
returns jsonb
language plpgsql
stable
security definer
set search_path to 'pg_catalog', 'public', 'auth'
as $function$
declare
  v_user uuid := (select auth.uid());
  v_email text;
  v_auth_created_at timestamptz;
begin
  if v_user is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select u.email, u.created_at
    into v_email, v_auth_created_at
  from auth.users u
  where u.id = v_user;

  if not found then
    raise exception 'Account not found' using errcode = 'P0002';
  end if;

  return jsonb_build_object(
    'schema_version', 1,
    'product', 'VOWLY',
    'exported_at', now(),
    'account', jsonb_build_object('id', v_user, 'email', v_email, 'created_at', v_auth_created_at),
    'profile', (select to_jsonb(p) from public.profiles p where p.id = v_user),
    'preferences', (select to_jsonb(pref) from public.profile_preferences pref where pref.user_id = v_user),
    'created_squads', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', s.id, 'name', s.name, 'duration_days', s.duration_days, 'squad_streak', s.squad_streak,
        'multiplier', s.multiplier, 'status', s.status, 'is_paid_mode', s.is_paid_mode,
        'stake_amount_cents', s.stake_amount_cents, 'created_at', s.created_at,
        'streak_last_completed_on', s.streak_last_completed_on, 'is_public', s.is_public,
        'category', s.category, 'mission_tag', s.mission_tag,
        'charter_duration_days', s.charter_duration_days,
        'charter_weekly_target', s.charter_weekly_target,
        'charter_promise', s.charter_promise,
        'invite_link_opens', s.invite_link_opens, 'invite_conversions', s.invite_conversions
      ) order by s.created_at)
      from public.squads s where s.created_by = v_user
    ), '[]'::jsonb),
    'squad_memberships', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', m.id, 'squad_id', m.squad_id, 'habit_title', m.habit_title,
        'daily_deadline_hour', m.daily_deadline_hour, 'role', m.role, 'status', m.status,
        'joined_at', m.joined_at, 'agreed_to_pact', m.agreed_to_pact, 'agreed_at', m.agreed_at,
        'missed_yesterday', m.missed_yesterday, 'comeback_count', m.comeback_count,
        'reminders_enabled', m.reminders_enabled, 'reminder_time', m.reminder_time
      ) order by m.joined_at)
      from public.squad_members m where m.user_id = v_user
    ), '[]'::jsonb),
    'proofs', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', d.id, 'squad_id', d.squad_id, 'habit_title', d.habit_title,
        'proof_date', d.proof_date, 'captured_at', d.captured_at, 'created_at', d.created_at,
        'xp_earned', d.xp_earned, 'ai_verified', d.ai_verified,
        'ai_confidence', d.ai_confidence, 'ai_verdict', d.ai_verdict,
        'capture_quality_passed', d.capture_quality_passed,
        'capture_quality_checked_at', d.capture_quality_checked_at,
        'is_public', d.is_public, 'share_enabled', d.share_enabled, 'caption', d.caption,
        'image_url', d.image_url, 'preview_image_url', d.preview_image_url, 'is_comeback', d.is_comeback
      ) order by d.proof_date, d.created_at)
      from public.daily_proofs d where d.user_id = v_user
    ), '[]'::jsonb),
    'daily_vow_notes', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', n.id, 'squad_id', n.squad_id, 'habit_title', n.habit_title,
        'body', n.body, 'proof_date', n.proof_date, 'created_at', n.created_at
      ) order by n.created_at)
      from public.daily_vow_notes n where n.user_id = v_user
    ), '[]'::jsonb),
    'milestones', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', m.id, 'milestone_key', m.milestone_key, 'unlocked_at', m.unlocked_at
      ) order by m.unlocked_at)
      from public.user_milestones m where m.user_id = v_user
    ), '[]'::jsonb),
    'comments_written', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', c.id, 'proof_id', c.proof_id, 'body', c.body, 'created_at', c.created_at
      ) order by c.created_at)
      from public.proof_comments c where c.user_id = v_user
    ), '[]'::jsonb),
    'reactions_given', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id, 'proof_id', r.proof_id, 'reaction_type', r.reaction_type, 'created_at', r.created_at
      ) order by r.created_at)
      from public.proof_reactions r where r.user_id = v_user
    ), '[]'::jsonb),
    'vouches_given', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', v.id, 'proof_id', v.proof_id, 'created_at', v.created_at
      ) order by v.created_at)
      from public.proof_vouches v where v.witness_id = v_user
    ), '[]'::jsonb),
    'nudges_received', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', n.id, 'squad_id', n.squad_id, 'sender_id', n.sender_id,
        'created_at', n.created_at, 'read_at', n.read_at
      ) order by n.created_at)
      from public.squad_nudges n where n.recipient_id = v_user
    ), '[]'::jsonb),
    'encouragements_sent_or_received', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', e.id, 'squad_id', e.squad_id, 'sender_id', e.sender_id,
        'recipient_id', e.recipient_id, 'note_type', e.note_type,
        'message', e.message, 'created_at', e.created_at
      ) order by e.created_at)
      from public.squad_encouragements e
      where e.sender_id = v_user or e.recipient_id = v_user
    ), '[]'::jsonb),
    'stake_ledger', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', l.id, 'squad_id', l.squad_id, 'amount_cents', l.amount_cents,
        'transaction_type', l.transaction_type, 'created_at', l.created_at
      ) order by l.created_at)
      from public.stakes_ledger l where l.user_id = v_user
    ), '[]'::jsonb),
    'feedback_submitted', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', b.id, 'rating', b.rating, 'category', b.category,
        'message', b.message, 'created_at', b.created_at
      ) order by b.created_at)
      from public.beta_reviews b where b.user_id = v_user
    ), '[]'::jsonb)
  );
end;
$function$;

revoke all on function private.export_my_vowly_data() from public, anon;
grant execute on function private.export_my_vowly_data() to authenticated, service_role;

create or replace function public.export_my_vowly_data()
returns jsonb
language sql
stable
security invoker
set search_path to 'pg_catalog', 'public'
as $function$
  select private.export_my_vowly_data();
$function$;

revoke all on function public.export_my_vowly_data() from public, anon;
grant execute on function public.export_my_vowly_data() to authenticated, service_role;
