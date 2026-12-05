create or replace function private.reconcile_expired_focus_sessions(p_squad_id uuid)
returns integer
language plpgsql security definer
set search_path = pg_catalog, public, auth
as $function$
declare
  v_user uuid := (select auth.uid());
  v_completed integer;
begin
  if v_user is null or not exists (
    select 1 from public.squad_members sm
    where sm.squad_id = p_squad_id and sm.user_id = v_user and sm.status = 'active'
  ) then
    raise exception 'An active squad membership is required' using errcode = '42501';
  end if;
  update public.focus_sessions
  set status = 'completed'
  where squad_id = p_squad_id and room_scope = 'squad'
    and status = 'active' and ends_at <= now();
  get diagnostics v_completed = row_count;
  return v_completed;
end;
$function$;
revoke all on function private.reconcile_expired_focus_sessions(uuid) from public, anon;
grant execute on function private.reconcile_expired_focus_sessions(uuid) to authenticated;

create or replace function public.reconcile_expired_focus_sessions(p_squad_id uuid)
returns integer
language sql security invoker
set search_path = pg_catalog, public
as $function$
  select private.reconcile_expired_focus_sessions(p_squad_id);
$function$;
revoke all on function public.reconcile_expired_focus_sessions(uuid) from public, anon;
grant execute on function public.reconcile_expired_focus_sessions(uuid) to authenticated;
