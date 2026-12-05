-- Focus session membership changes must go through server-validated RPCs.
revoke insert, update on table public.focus_session_participants from authenticated;
revoke update (left_at, personal_goal) on table public.focus_session_participants from authenticated;

drop policy if exists "Active squad members can join active squad focus sessions" on public.focus_session_participants;
drop policy if exists "Active squad members can update their own participation" on public.focus_session_participants;

create or replace function public.leave_focus_session(p_session_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_uid uuid := (select auth.uid());
  v_participant_id uuid;
begin
  if v_uid is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  update public.focus_session_participants participant
  set left_at = pg_catalog.clock_timestamp()
  from public.focus_sessions session
  join public.squad_members member
    on member.squad_id = session.squad_id and member.user_id = v_uid and member.status = 'active'
  where session.id = p_session_id and session.room_scope = 'squad'
    and participant.session_id = session.id and participant.user_id = v_uid and participant.left_at is null
  returning participant.id into v_participant_id;
  return v_participant_id is not null;
end;
$function$;

revoke all on function public.leave_focus_session(uuid) from public, anon;
grant execute on function public.leave_focus_session(uuid) to authenticated;

notify pgrst, 'reload schema';
