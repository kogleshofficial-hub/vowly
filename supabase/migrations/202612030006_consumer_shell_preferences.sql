-- VOWLY consumer shell preferences and privacy-aware discovery.
create table if not exists public.profile_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 48),
  bio text not null default '' check (char_length(bio) <= 160),
  avatar_accent text not null default '#A3E635'
    check (avatar_accent in ('#A3E635', '#F59E0B', '#60A5FA', '#C084FC', '#FB7185')),
  profile_visibility boolean not null default false,
  auto_blur_squad_proofs boolean not null default true,
  show_deadline_countdown boolean not null default true,
  daily_deadline_hour integer not null default 23 check (daily_deadline_hour between 0 and 23),
  reminders_enabled boolean not null default false,
  updated_at timestamptz not null default now()
);

alter table public.profile_preferences enable row level security;
revoke all on public.profile_preferences from public, anon;
grant select, insert, update on public.profile_preferences to authenticated;

drop policy if exists profile_preferences_read_self on public.profile_preferences;
create policy profile_preferences_read_self on public.profile_preferences
for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists profile_preferences_insert_self on public.profile_preferences;
create policy profile_preferences_insert_self on public.profile_preferences
for insert to authenticated with check (user_id = (select auth.uid()));

drop policy if exists profile_preferences_update_self on public.profile_preferences;
create policy profile_preferences_update_self on public.profile_preferences
for update to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

create or replace function private.save_profile_preferences(
  p_username text,
  p_display_name text,
  p_bio text,
  p_avatar_accent text,
  p_profile_visibility boolean,
  p_auto_blur_squad_proofs boolean,
  p_show_deadline_countdown boolean,
  p_daily_deadline_hour integer,
  p_reminders_enabled boolean
) returns public.profile_preferences
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_user uuid := (select auth.uid());
  v_result public.profile_preferences;
begin
  if v_user is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_username !~ '^[a-z0-9_]{2,24}$'
     or char_length(trim(p_display_name)) not between 1 and 48
     or char_length(p_bio) > 160
     or p_avatar_accent not in ('#A3E635', '#F59E0B', '#60A5FA', '#C084FC', '#FB7185')
     or p_daily_deadline_hour not between 0 and 23 then
    raise exception 'Invalid profile preferences' using errcode = '22023';
  end if;

  update public.profiles
  set username = lower(p_username)
  where id = v_user;

  insert into public.profile_preferences (
    user_id, display_name, bio, avatar_accent, profile_visibility,
    auto_blur_squad_proofs, show_deadline_countdown, daily_deadline_hour,
    reminders_enabled, updated_at
  ) values (
    v_user, trim(p_display_name), trim(p_bio), p_avatar_accent, p_profile_visibility,
    p_auto_blur_squad_proofs, p_show_deadline_countdown, p_daily_deadline_hour,
    p_reminders_enabled, now()
  )
  on conflict (user_id) do update set
    display_name = excluded.display_name,
    bio = excluded.bio,
    avatar_accent = excluded.avatar_accent,
    profile_visibility = excluded.profile_visibility,
    auto_blur_squad_proofs = excluded.auto_blur_squad_proofs,
    show_deadline_countdown = excluded.show_deadline_countdown,
    daily_deadline_hour = excluded.daily_deadline_hour,
    reminders_enabled = excluded.reminders_enabled,
    updated_at = now()
  returning * into v_result;

  update public.squad_members
  set daily_deadline_hour = p_daily_deadline_hour
  where user_id = v_user and status = 'active';

  return v_result;
end;
$$;

revoke all on function private.save_profile_preferences(text, text, text, text, boolean, boolean, boolean, integer, boolean) from public, anon, authenticated;
grant execute on function private.save_profile_preferences(text, text, text, text, boolean, boolean, boolean, integer, boolean) to authenticated;

create or replace function public.save_profile_preferences(
  p_username text,
  p_display_name text,
  p_bio text,
  p_avatar_accent text,
  p_profile_visibility boolean,
  p_auto_blur_squad_proofs boolean,
  p_show_deadline_countdown boolean,
  p_daily_deadline_hour integer,
  p_reminders_enabled boolean
) returns public.profile_preferences
language sql
security invoker
set search_path = pg_catalog, public
as $$
  select private.save_profile_preferences(
    p_username, p_display_name, p_bio, p_avatar_accent,
    p_profile_visibility, p_auto_blur_squad_proofs,
    p_show_deadline_countdown, p_daily_deadline_hour,
    p_reminders_enabled
  );
$$;

revoke all on function public.save_profile_preferences(text, text, text, text, boolean, boolean, boolean, integer, boolean) from public, anon;
grant execute on function public.save_profile_preferences(text, text, text, text, boolean, boolean, boolean, integer, boolean) to authenticated;

create or replace function private.global_leaderboard()
returns table (
  rank_position bigint,
  username text,
  avatar_url text,
  xp_points integer,
  current_streak integer,
  rank_tier text,
  is_current_user boolean
)
language plpgsql
stable
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_user uuid := (select auth.uid());
begin
  if v_user is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  return query
  with ranked as (
    select
      row_number() over (
        order by p.xp_points desc, p.current_streak desc, p.created_at asc, p.id
      ) as position,
      p.id, p.username, p.avatar_url, p.xp_points, p.current_streak, p.rank_tier
    from public.profiles p
    left join public.profile_preferences pref on pref.user_id = p.id
    where coalesce(pref.profile_visibility, false) = true or p.id = v_user
  )
  select r.position, r.username, r.avatar_url, r.xp_points,
         r.current_streak, r.rank_tier, r.id = v_user
  from ranked r
  where r.position <= 100 or r.id = v_user
  order by r.position;
end;
$$;

create or replace function public.get_global_leaderboard()
returns table (
  rank_position bigint,
  username text,
  avatar_url text,
  xp_points integer,
  current_streak integer,
  rank_tier text,
  is_current_user boolean
)
language sql
stable
security invoker
set search_path = pg_catalog, public
as $$
  select * from private.global_leaderboard();
$$;

revoke all on function private.global_leaderboard() from public, anon;
grant execute on function private.global_leaderboard() to authenticated;
revoke all on function public.get_global_leaderboard() from public, anon;
grant execute on function public.get_global_leaderboard() to authenticated;

create or replace function private.public_community_feed()
returns table (
  username text,
  display_name text,
  avatar_url text,
  xp_earned integer,
  proof_date date,
  current_streak integer,
  rank_tier text,
  ai_assessed boolean,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select p.username,
         coalesce(nullif(pref.display_name, ''), p.username),
         p.avatar_url,
         d.xp_earned,
         d.proof_date,
         p.current_streak,
         p.rank_tier,
         d.ai_verified,
         d.created_at
  from public.daily_proofs d
  join public.profiles p on p.id = d.user_id
  join public.profile_preferences pref on pref.user_id = p.id
  where pref.profile_visibility = true and d.share_enabled = true
  order by d.created_at desc
  limit 50;
$$;

revoke all on function private.public_community_feed() from public, anon, authenticated;
grant execute on function private.public_community_feed() to anon, authenticated;

create or replace function public.get_public_community_feed()
returns table (
  username text,
  display_name text,
  avatar_url text,
  xp_earned integer,
  proof_date date,
  current_streak integer,
  rank_tier text,
  ai_assessed boolean,
  created_at timestamptz
)
language sql
stable
security invoker
set search_path = pg_catalog, public
as $$
  select * from private.public_community_feed();
$$;

revoke all on function public.get_public_community_feed() from public;
grant execute on function public.get_public_community_feed() to anon, authenticated;
