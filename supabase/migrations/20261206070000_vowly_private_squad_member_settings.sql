-- Move member-only commitment preferences behind an authenticated security-definer RPC.
create or replace function public.get_my_squad_commitment_settings(p_squad_id uuid default null)
returns table (
  squad_id uuid,
  habit_title text,
  daily_deadline_hour integer,
  scheduled_days text[],
  is_paused boolean,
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
    sm.squad_id,
    sm.habit_title,
    sm.daily_deadline_hour,
    sm.scheduled_days,
    sm.is_paused,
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

-- Replace broad table SELECT access with the fields intended for the shared roster.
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

notify pgrst, 'reload schema';
