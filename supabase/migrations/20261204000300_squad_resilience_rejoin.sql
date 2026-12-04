-- Rejoining an old squad starts a fresh charter period for that member.
create or replace function private.accept_squad_resilience_invite(p_code text)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_user uuid := (select auth.uid());
  v_squad uuid;
  v_habit text;
  v_existing_status text;
  v_member_count integer;
begin
  if v_user is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if trim(coalesce(p_code, '')) !~* '^[a-z0-9]{6}$' then
    raise exception 'Invalid invite link' using errcode = '22023';
  end if;

  select s.id,
         coalesce(nullif(pref.primary_habit, ''), nullif(owner_member.habit_title, ''), 'Build a daily habit')
  into v_squad, v_habit
  from public.squads s
  left join public.profile_preferences pref on pref.user_id = v_user
  left join public.squad_members owner_member
    on owner_member.squad_id = s.id and owner_member.user_id = s.created_by and owner_member.status = 'active'
  where upper(s.invite_code) = upper(trim(p_code))
    and s.status = 'active'
    and s.is_paid_mode = false
    and s.stake_amount_cents = 0
  for update of s;

  if v_squad is null then
    raise exception 'This invite is no longer available' using errcode = 'P0002';
  end if;

  select m.status into v_existing_status
  from public.squad_members m
  where m.squad_id = v_squad and m.user_id = v_user
  for update;

  if v_existing_status = 'active' then
    return v_squad;
  end if;

  if exists (
    select 1 from public.squad_members m
    where m.user_id = v_user and m.status = 'active'
  ) then
    raise exception 'You already belong to another active squad' using errcode = '23505';
  end if;

  select count(*)::integer into v_member_count
  from public.squad_members m
  where m.squad_id = v_squad and m.status = 'active';
  if v_member_count >= 4 then
    raise exception 'This squad is full' using errcode = '23514';
  end if;

  if v_existing_status is null then
    insert into public.squad_members(squad_id, user_id, habit_title, daily_deadline_hour, role, agreed_to_pact, agreed_at)
    values (v_squad, v_user, v_habit, 23, 'member', false, null);
  else
    update public.squad_members
    set status = 'active', habit_title = v_habit, daily_deadline_hour = 23,
        joined_at = now(), agreed_to_pact = false, agreed_at = null,
        missed_yesterday = false
    where squad_id = v_squad and user_id = v_user;
  end if;

  update public.squads
  set invite_conversions = invite_conversions + 1
  where id = v_squad;

  return v_squad;
end;
$$;
