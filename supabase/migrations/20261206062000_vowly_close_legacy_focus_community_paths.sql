-- Close legacy public-room RPC paths while preserving the old squad join contract.
drop function if exists public.create_focus_session(uuid, text, integer, text, text);

create or replace function public.join_focus_session(
  p_session_id uuid,
  p_personal_goal text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_uid uuid := (select auth.uid());
  v_session public.focus_sessions%rowtype;
  v_goal text := nullif(pg_catalog.btrim(coalesce(p_personal_goal, '')), '');
  v_participant public.focus_session_participants%rowtype;
  v_now timestamptz := pg_catalog.clock_timestamp();
begin
  if v_uid is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if p_session_id is null or (v_goal is not null and pg_catalog.char_length(v_goal) > 120) then
    raise exception 'Invalid focus session details' using errcode = '22023';
  end if;
  select * into v_session from public.focus_sessions fs
  where fs.id = p_session_id for update;
  if not found then raise exception 'Focus session not found' using errcode = 'P0002'; end if;
  if v_session.room_scope <> 'squad' or v_session.squad_id is null then
    raise exception 'Only private squad focus sessions are available' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.squad_members sm
    where sm.squad_id = v_session.squad_id and sm.user_id = v_uid and sm.status = 'active'
  ) then raise exception 'Only active members of this squad can join' using errcode = '42501'; end if;
  if v_session.status <> 'active' or v_session.ends_at <= v_now then
    update public.focus_sessions set status = 'completed'
    where id = p_session_id and status = 'active' and ends_at <= v_now;
    raise exception 'This focus session has ended' using errcode = '22023';
  end if;
  if exists (
    select 1
    from public.focus_session_participants current_participant
    join public.focus_sessions current_session on current_session.id = current_participant.session_id
    where current_participant.user_id = v_uid
      and current_participant.session_id <> p_session_id
      and current_participant.left_at is null
      and current_session.status = 'active'
      and current_session.ends_at > v_now
  ) then
    raise exception 'Leave your current focus session before joining another' using errcode = '23505';
  end if;
  insert into public.focus_session_participants(session_id, user_id, personal_goal)
  values (v_session.id, v_uid, v_goal)
  on conflict (session_id, user_id)
  do update set personal_goal = excluded.personal_goal, joined_at = v_now, left_at = null
  returning * into v_participant;
  return pg_catalog.jsonb_build_object(
    'id', v_participant.id,
    'session_id', v_participant.session_id,
    'user_id', v_participant.user_id,
    'personal_goal', v_participant.personal_goal,
    'joined_at', v_participant.joined_at,
    'left_at', v_participant.left_at
  );
end;
$function$;

revoke all on function public.join_focus_session(uuid, text) from public, anon;
grant execute on function public.join_focus_session(uuid, text) to authenticated;

update public.focus_sessions set status = 'completed'
where room_scope = 'open_community' and status = 'active';

notify pgrst, 'reload schema';
