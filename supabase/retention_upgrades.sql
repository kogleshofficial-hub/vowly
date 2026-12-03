-- VOWLY retention upgrades. Idempotent schema changes and trigger logic.
alter table public.profiles
  add column if not exists grace_shields integer not null default 1,
  add column if not exists consecutive_days_toward_shield integer not null default 0,
  add column if not exists last_shield_used_date date,
  add column if not exists last_shield_progress_date date;

alter table public.profiles drop constraint if exists profiles_grace_shields_range;
alter table public.profiles add constraint profiles_grace_shields_range check (grace_shields between 0 and 3);
alter table public.profiles drop constraint if exists profiles_shield_progress_range;
alter table public.profiles add constraint profiles_shield_progress_range check (consecutive_days_toward_shield between 0 and 6);

alter table public.squads add column if not exists mission_tag text not null default 'Consistency';
alter table public.squads drop constraint if exists squads_mission_tag_check;
alter table public.squads add constraint squads_mission_tag_check check (mission_tag in ('Exam Grind','5AM Club','75-Day Focus','Fitness','Builder Sprint','Consistency'));

create table if not exists public.user_milestones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  milestone_key text not null check (milestone_key in ('DAY_7','DAY_14','DAY_30','DAY_100')),
  unlocked_at timestamptz not null default now(),
  constraint user_milestones_user_key_unique unique (user_id, milestone_key)
);
create index if not exists user_milestones_user_unlocked_idx on public.user_milestones(user_id, unlocked_at desc);
alter table public.user_milestones enable row level security;
drop policy if exists user_milestones_read_self_or_public on public.user_milestones;
drop policy if exists user_milestones_insert_self on public.user_milestones;

create or replace function private.is_vowly_profile_public(p_user_id uuid)
returns boolean language sql stable security definer set search_path = pg_catalog, public as $$
  select exists (select 1 from public.profile_preferences pref where pref.user_id = p_user_id and pref.profile_visibility = true);
$$;
revoke all on function private.is_vowly_profile_public(uuid) from public;
grant usage on schema private to anon, authenticated;
grant execute on function private.is_vowly_profile_public(uuid) to anon, authenticated;
create policy user_milestones_read_self_or_public on public.user_milestones for select to anon, authenticated
  using (user_id = (select auth.uid()) or private.is_vowly_profile_public(user_id));
create policy user_milestones_insert_self on public.user_milestones for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.profiles p
      where p.id = user_milestones.user_id
        and p.longest_streak >= case user_milestones.milestone_key
          when 'DAY_7' then 7 when 'DAY_14' then 14 when 'DAY_30' then 30 when 'DAY_100' then 100
          else 2147483647
        end
    )
  );
grant select on public.user_milestones to anon, authenticated;
grant insert on public.user_milestones to authenticated;

create or replace function private.apply_proof_progress()
returns trigger language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  prior_day date;
  next_streak integer;
  next_shields integer;
  next_shield_progress integer;
  used_shield boolean := false;
  milestone text;
begin
  select max(proof_date) into prior_day
  from public.daily_proofs
  where user_id = new.user_id and id <> new.id and proof_date < new.proof_date;

  select (p.grace_shields > 0 and p.last_shield_used_date is distinct from (new.proof_date - 1))
  into used_shield
  from public.profiles p where p.id = new.user_id for update;

  used_shield := coalesce(used_shield, false) and prior_day = new.proof_date - 2;

  select
    case when prior_day = new.proof_date - 1 or used_shield then p.current_streak + 1 else 1 end,
    p.grace_shields - case when used_shield then 1 else 0 end,
    case
      when p.last_shield_progress_date = new.proof_date then p.consecutive_days_toward_shield
      when prior_day = new.proof_date - 1 or used_shield then p.consecutive_days_toward_shield + 1
      else 1
    end
  into next_streak, next_shields, next_shield_progress
  from public.profiles p where p.id = new.user_id;

  if next_shield_progress >= 7 then
    next_shield_progress := 0;
    if next_shields < 3 then next_shields := least(3, next_shields + 1); end if;
  end if;

  update public.profiles p set
    xp_points = p.xp_points + new.xp_earned,
    current_streak = next_streak,
    longest_streak = greatest(p.longest_streak, next_streak),
    rank_tier = case when greatest(p.longest_streak, next_streak) >= 21 then 'Mythic'
      when greatest(p.longest_streak, next_streak) >= 14 then 'Relentless'
      when greatest(p.longest_streak, next_streak) >= 7 then 'Ironclad' else 'Initiate' end,
    grace_shields = next_shields,
    consecutive_days_toward_shield = next_shield_progress,
    last_shield_progress_date = case when p.last_shield_progress_date is distinct from new.proof_date then new.proof_date else p.last_shield_progress_date end,
    last_shield_used_date = case when used_shield then new.proof_date - 1 else p.last_shield_used_date end
  where p.id = new.user_id;

  milestone := case next_streak when 7 then 'DAY_7' when 14 then 'DAY_14' when 30 then 'DAY_30' when 100 then 'DAY_100' else null end;
  if milestone is not null then
    insert into public.user_milestones(user_id, milestone_key) values (new.user_id, milestone)
    on conflict (user_id, milestone_key) do nothing;
  end if;
  return new;
end;
$$;

insert into public.user_milestones(user_id, milestone_key)
select p.id, m.milestone_key
from public.profiles p
cross join (values (7, 'DAY_7'), (14, 'DAY_14'), (30, 'DAY_30'), (100, 'DAY_100')) as m(days_required, milestone_key)
where p.longest_streak >= m.days_required
on conflict (user_id, milestone_key) do nothing;

update public.profiles p
set consecutive_days_toward_shield = mod(p.current_streak, 7),
    last_shield_progress_date = recent.last_proof_date
from (
  select user_id, max(proof_date) as last_proof_date
  from public.daily_proofs
  group by user_id
) recent
where p.id = recent.user_id
  and recent.last_proof_date = current_date - 1
  and p.last_shield_progress_date is null
  and p.current_streak > 0;

create or replace function private.create_squad_with_owner(p_name text,p_duration integer,p_habit text,p_deadline integer,p_mission_tag text)
returns uuid language plpgsql security definer set search_path = pg_catalog, public, auth as $$
declare v_user uuid := (select auth.uid()); v_squad uuid; v_tag text := coalesce(nullif(trim(p_mission_tag), ''), 'Consistency');
begin
  if v_user is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if char_length(trim(p_name)) not between 2 and 48 or p_duration not in (7,14,30)
    or char_length(trim(p_habit)) not between 3 and 120 or p_deadline not between 0 and 23
    or v_tag not in ('Exam Grind','5AM Club','75-Day Focus','Fitness','Builder Sprint','Consistency') then
    raise exception 'Invalid squad details' using errcode = '22023';
  end if;
  if exists (select 1 from public.squad_members where user_id = v_user and status = 'active') then
    raise exception 'You already belong to an active squad' using errcode = '23505';
  end if;
  insert into public.squads(name,duration_days,created_by,is_paid_mode,stake_amount_cents,mission_tag)
  values (trim(p_name),p_duration,v_user,false,0,v_tag) returning id into v_squad;
  insert into public.squad_members(squad_id,user_id,habit_title,daily_deadline_hour,role)
  values (v_squad,v_user,trim(p_habit),p_deadline,'owner');
  return v_squad;
end;
$$;
create or replace function public.create_squad_with_owner(p_name text,p_duration integer,p_habit text,p_deadline integer,p_mission_tag text)
returns uuid language sql set search_path = pg_catalog, public, auth as $$
  select private.create_squad_with_owner(p_name,p_duration,p_habit,p_deadline,p_mission_tag);
$$;
revoke all on function private.create_squad_with_owner(text,integer,text,integer,text) from public, anon;
revoke all on function public.create_squad_with_owner(text,integer,text,integer,text) from public, anon;
grant execute on function private.create_squad_with_owner(text,integer,text,integer,text) to authenticated;
grant execute on function public.create_squad_with_owner(text,integer,text,integer,text) to authenticated;

create or replace function private.update_squad_mission_tag(p_squad_id uuid,p_mission_tag text)
returns void language plpgsql security definer set search_path = pg_catalog, public, auth as $$
declare v_user uuid := (select auth.uid());
begin
  if v_user is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if p_mission_tag not in ('Exam Grind','5AM Club','75-Day Focus','Fitness','Builder Sprint','Consistency') then
    raise exception 'Invalid mission tag' using errcode = '22023';
  end if;
  if not exists (select 1 from public.squad_members where squad_id = p_squad_id and user_id = v_user and status = 'active' and role = 'owner') then
    raise exception 'Only the squad leader can change the mission' using errcode = '42501';
  end if;
  update public.squads set mission_tag = p_mission_tag where id = p_squad_id;
end;
$$;
create or replace function public.update_squad_mission_tag(p_squad_id uuid,p_mission_tag text)
returns void language sql set search_path = pg_catalog, public, auth as $$
  select private.update_squad_mission_tag(p_squad_id,p_mission_tag);
$$;
revoke all on function private.update_squad_mission_tag(uuid,text) from public, anon;
revoke all on function public.update_squad_mission_tag(uuid,text) from public, anon;
grant execute on function private.update_squad_mission_tag(uuid,text) to authenticated;
grant execute on function public.update_squad_mission_tag(uuid,text) to authenticated;
create or replace function private.get_public_squad_mission_tags(p_squad_ids uuid[])
returns table(squad_id uuid, mission_tag text)
language sql stable security definer set search_path = pg_catalog, public as $$
  select s.id, s.mission_tag
  from public.squads s
  where s.id = any(coalesce(p_squad_ids, array[]::uuid[]))
    and exists (select 1 from public.daily_proofs d where d.squad_id = s.id and d.is_public = true);
$$;
create or replace function public.get_public_squad_mission_tags(p_squad_ids uuid[])
returns table(squad_id uuid, mission_tag text)
language sql stable security invoker set search_path = pg_catalog, public as $$
  select * from private.get_public_squad_mission_tags(p_squad_ids);
$$;
revoke all on function private.get_public_squad_mission_tags(uuid[]) from public, anon;
revoke all on function public.get_public_squad_mission_tags(uuid[]) from public, anon;
grant execute on function private.get_public_squad_mission_tags(uuid[]) to authenticated;
grant execute on function public.get_public_squad_mission_tags(uuid[]) to authenticated;
notify pgrst, 'reload schema';
