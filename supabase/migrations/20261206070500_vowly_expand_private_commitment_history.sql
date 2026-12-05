-- Expand the self-only commitment settings RPC for the member's private history view.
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

notify pgrst, 'reload schema';
