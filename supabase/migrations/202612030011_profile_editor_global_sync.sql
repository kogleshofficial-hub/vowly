-- Profile editing, privacy controls, and cross-session profile sync.
-- This migration extends the existing VOWLY profile_preferences table.

alter table public.profile_preferences
  add column if not exists primary_habit text not null default '';

do $$
declare
  v_constraint record;
begin
  for v_constraint in
    select conname
    from pg_constraint
    where conrelid = 'public.profile_preferences'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%bio%'
  loop
    execute format('alter table public.profile_preferences drop constraint %I', v_constraint.conname);
  end loop;
end
$$;

alter table public.profile_preferences
  add constraint profile_preferences_bio_length_check
  check (char_length(bio) <= 120);

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.profile_preferences'::regclass
      and conname = 'profile_preferences_primary_habit_length_check'
  ) then
    alter table public.profile_preferences
      add constraint profile_preferences_primary_habit_length_check
      check (char_length(primary_habit) <= 120);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.profile_preferences'::regclass
      and conname = 'profile_preferences_deadline_hour_check'
  ) then
    alter table public.profile_preferences
      add constraint profile_preferences_deadline_hour_check
      check (daily_deadline_hour between 0 and 23);
  end if;
end
$$;

alter table public.profile_preferences enable row level security;

drop policy if exists profile_preferences_read_self on public.profile_preferences;
create policy profile_preferences_read_self
  on public.profile_preferences for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists profile_preferences_insert_self on public.profile_preferences;
create policy profile_preferences_insert_self
  on public.profile_preferences for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists profile_preferences_update_self on public.profile_preferences;
create policy profile_preferences_update_self
  on public.profile_preferences for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

revoke all on table public.profile_preferences from anon;
grant select, insert, update on table public.profile_preferences to authenticated;

create or replace function private.update_my_vowly_profile(
  p_username text,
  p_display_name text,
  p_bio text,
  p_avatar_url text,
  p_primary_habit text,
  p_is_public boolean,
  p_blur_proofs boolean,
  p_deadline_hour integer
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_user uuid := (select auth.uid());
begin
  if v_user is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if p_username is null or p_username !~ '^[a-z0-9_]{2,24}$' then
    raise exception 'Invalid username.' using errcode = '22023';
  end if;
  if p_display_name is null or char_length(trim(p_display_name)) > 48 then
    raise exception 'Display name must be 48 characters or fewer.' using errcode = '22023';
  end if;
  if p_bio is null or char_length(p_bio) > 120 then
    raise exception 'Bio must be 120 characters or fewer.' using errcode = '22023';
  end if;
  if p_primary_habit is null or char_length(trim(p_primary_habit)) > 120 then
    raise exception 'Primary habit must be 120 characters or fewer.' using errcode = '22023';
  end if;
  if p_is_public is null or p_blur_proofs is null
    or p_deadline_hour is null or p_deadline_hour not between 0 and 23 then
    raise exception 'Invalid profile settings.' using errcode = '22023';
  end if;
  if p_avatar_url is not null and (
    char_length(p_avatar_url) > 180000
    or not (
      p_avatar_url like 'data:image/jpeg;base64,%'
      or p_avatar_url like 'https://%'
    )
  ) then
    raise exception 'Avatar must be a compressed JPEG image or a secure image URL.' using errcode = '22023';
  end if;

  update public.profiles
  set username = p_username,
      avatar_url = p_avatar_url
  where id = v_user;

  if not found then
    raise exception 'Profile not found.' using errcode = 'P0002';
  end if;

  insert into public.profile_preferences (
    user_id,
    display_name,
    bio,
    primary_habit,
    profile_visibility,
    auto_blur_squad_proofs,
    daily_deadline_hour,
    updated_at
  )
  values (
    v_user,
    trim(p_display_name),
    p_bio,
    trim(p_primary_habit),
    p_is_public,
    p_blur_proofs,
    p_deadline_hour,
    now()
  )
  on conflict (user_id) do update
  set display_name = excluded.display_name,
      bio = excluded.bio,
      primary_habit = excluded.primary_habit,
      profile_visibility = excluded.profile_visibility,
      auto_blur_squad_proofs = excluded.auto_blur_squad_proofs,
      daily_deadline_hour = excluded.daily_deadline_hour,
      updated_at = now();

  update public.squad_members
  set daily_deadline_hour = p_deadline_hour
  where user_id = v_user and status = 'active';
end;
$$;

revoke all on function private.update_my_vowly_profile(text, text, text, text, text, boolean, boolean, integer) from public, anon;
grant execute on function private.update_my_vowly_profile(text, text, text, text, text, boolean, boolean, integer) to authenticated;
grant usage on schema private to authenticated;

create or replace function public.update_my_vowly_profile(
  p_username text,
  p_display_name text,
  p_bio text,
  p_avatar_url text,
  p_primary_habit text,
  p_is_public boolean,
  p_blur_proofs boolean,
  p_deadline_hour integer
)
returns void
language sql
security invoker
set search_path = pg_catalog, public
as $$
  select private.update_my_vowly_profile(
    p_username, p_display_name, p_bio, p_avatar_url,
    p_primary_habit, p_is_public, p_blur_proofs, p_deadline_hour
  );
$$;

revoke all on function public.update_my_vowly_profile(text, text, text, text, text, boolean, boolean, integer) from public, anon;
grant execute on function public.update_my_vowly_profile(text, text, text, text, text, boolean, boolean, integer) to authenticated;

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
      p.id,
      coalesce(nullif(pref.display_name, ''), p.username) as public_name,
      p.avatar_url,
      p.xp_points,
      p.current_streak,
      p.rank_tier
    from public.profiles p
    inner join public.profile_preferences pref on pref.user_id = p.id
    where pref.profile_visibility is true
  )
  select
    r.position,
    r.public_name,
    r.avatar_url,
    r.xp_points,
    r.current_streak,
    r.rank_tier,
    r.id = v_user
  from ranked r
  where r.position <= 100
  order by r.position;
end;
$$;

revoke all on function private.global_leaderboard() from public, anon;
grant execute on function private.global_leaderboard() to authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public' and tablename = 'profiles'
    ) then
      execute 'alter publication supabase_realtime add table public.profiles';
    end if;
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public' and tablename = 'profile_preferences'
    ) then
      execute 'alter publication supabase_realtime add table public.profile_preferences';
    end if;
  end if;
end
$$;

notify pgrst, 'reload schema';
