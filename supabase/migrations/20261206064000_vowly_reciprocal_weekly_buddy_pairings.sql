-- Make the weekly buddy relationship reciprocal and serialize pairing changes per squad.
revoke insert, update on table public.squad_buddies from authenticated;

create or replace function private.set_weekly_buddy_pair(
  p_squad_id uuid,
  p_buddy_id uuid,
  p_week_start_date date,
  p_pairing_mode text
) returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $function$
declare
  v_user uuid := (select auth.uid());
  v_pair_id uuid;
begin
  if v_user is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if p_squad_id is null or p_buddy_id is null or p_buddy_id = v_user
     or p_week_start_date is null or extract(isodow from p_week_start_date) <> 1
     or p_pairing_mode not in ('keep', 'auto_rotate', 'manual') then
    raise exception 'Invalid weekly buddy selection' using errcode = '22023';
  end if;
  perform 1 from public.squads squad where squad.id = p_squad_id for update;
  if not found then raise exception 'Squad not found' using errcode = 'P0002'; end if;
  if not exists (
    select 1 from public.squad_members member
    where member.squad_id = p_squad_id and member.user_id = v_user and member.status = 'active'
  ) or not exists (
    select 1 from public.squad_members member
    where member.squad_id = p_squad_id and member.user_id = p_buddy_id and member.status = 'active'
  ) then raise exception 'Both people must be active members of the same squad' using errcode = '42501'; end if;
  if exists (
    select 1 from public.squad_buddies pairing
    where pairing.squad_id = p_squad_id and pairing.week_start_date = p_week_start_date
      and ((pairing.user_id = p_buddy_id and pairing.buddy_id <> v_user)
        or (pairing.buddy_id = p_buddy_id and pairing.user_id <> v_user))
  ) then
    raise exception 'This member already has a buddy this week. Choose an unpaired squadmate.' using errcode = '23505';
  end if;
  delete from public.squad_buddies pairing
  where pairing.squad_id = p_squad_id and pairing.week_start_date = p_week_start_date
    and (pairing.user_id in (v_user, p_buddy_id) or pairing.buddy_id in (v_user, p_buddy_id));
  insert into public.squad_buddies(squad_id,user_id,buddy_id,week_start_date,pairing_mode)
  values (p_squad_id,v_user,p_buddy_id,p_week_start_date,p_pairing_mode)
  returning id into v_pair_id;
  insert into public.squad_buddies(squad_id,user_id,buddy_id,week_start_date,pairing_mode)
  values (p_squad_id,p_buddy_id,v_user,p_week_start_date,p_pairing_mode);
  return v_pair_id;
end;
$function$;

revoke all on function private.set_weekly_buddy_pair(uuid, uuid, date, text) from public, anon;
grant execute on function private.set_weekly_buddy_pair(uuid, uuid, date, text) to authenticated;

create or replace function public.set_weekly_buddy_pair(p_squad_id uuid,p_buddy_id uuid,p_week_start_date date,p_pairing_mode text)
returns uuid language sql security invoker set search_path = pg_catalog, public
as $function$
  select private.set_weekly_buddy_pair(p_squad_id,p_buddy_id,p_week_start_date,p_pairing_mode);
$function$;

revoke all on function public.set_weekly_buddy_pair(uuid, uuid, date, text) from public, anon;
grant execute on function public.set_weekly_buddy_pair(uuid, uuid, date, text) to authenticated;

notify pgrst, 'reload schema';
