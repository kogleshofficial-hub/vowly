-- Save the complete profile and settings form in one authenticated transaction.
create or replace function private.update_my_vowly_profile(
  p_username text,
  p_display_name text,
  p_bio text,
  p_avatar_url text,
  p_primary_habit text,
  p_is_public boolean,
  p_blur_proofs boolean,
  p_deadline_hour integer,
  p_avatar_accent text,
  p_show_deadline_countdown boolean,
  p_reminders_enabled boolean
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
    raise exception 'Username must be 2 to 24 lowercase letters, numbers, or underscores.' using errcode = '22023';
  end if;
  if p_display_name is null or char_length(trim(p_display_name)) not between 1 and 48 then
    raise exception 'Display name must be between 1 and 48 characters.' using errcode = '22023';
  end if;
  if p_bio is null or char_length(p_bio) > 120 then
    raise exception 'Bio must be 120 characters or fewer.' using errcode = '22023';
  end if;
  if p_primary_habit is null or char_length(trim(p_primary_habit)) > 120 then
    raise exception 'Primary habit must be 120 characters or fewer.' using errcode = '22023';
  end if;
  if p_is_public is null or p_blur_proofs is null
     or p_deadline_hour is null or p_deadline_hour not between 0 and 23
     or p_show_deadline_countdown is null or p_reminders_enabled is null then
    raise exception 'Invalid profile settings.' using errcode = '22023';
  end if;
  if p_avatar_accent not in ('#A3E635', '#F59E0B', '#60A5FA', '#C084FC', '#FB7185') then
    raise exception 'Invalid avatar accent.' using errcode = '22023';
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
    avatar_accent,
    profile_visibility,
    auto_blur_squad_proofs,
    show_deadline_countdown,
    daily_deadline_hour,
    reminders_enabled,
    updated_at
  )
  values (
    v_user,
    trim(p_display_name),
    p_bio,
    trim(p_primary_habit),
    p_avatar_accent,
    p_is_public,
    p_blur_proofs,
    p_show_deadline_countdown,
    p_deadline_hour,
    p_reminders_enabled,
    now()
  )
  on conflict (user_id) do update
  set display_name = excluded.display_name,
      bio = excluded.bio,
      primary_habit = excluded.primary_habit,
      avatar_accent = excluded.avatar_accent,
      profile_visibility = excluded.profile_visibility,
      auto_blur_squad_proofs = excluded.auto_blur_squad_proofs,
      show_deadline_countdown = excluded.show_deadline_countdown,
      daily_deadline_hour = excluded.daily_deadline_hour,
      reminders_enabled = excluded.reminders_enabled,
      updated_at = now();

  update public.squad_members
  set daily_deadline_hour = p_deadline_hour
  where user_id = v_user and status = 'active';
end;
$$;

revoke all on function private.update_my_vowly_profile(text, text, text, text, text, boolean, boolean, integer, text, boolean, boolean) from public, anon;
grant execute on function private.update_my_vowly_profile(text, text, text, text, text, boolean, boolean, integer, text, boolean, boolean) to authenticated;
grant usage on schema private to authenticated;

create or replace function public.update_my_vowly_profile(
  p_username text,
  p_display_name text,
  p_bio text,
  p_avatar_url text,
  p_primary_habit text,
  p_is_public boolean,
  p_blur_proofs boolean,
  p_deadline_hour integer,
  p_avatar_accent text,
  p_show_deadline_countdown boolean,
  p_reminders_enabled boolean
)
returns void
language sql
security invoker
set search_path = pg_catalog, public
as $$
  select private.update_my_vowly_profile(
    p_username,
    p_display_name,
    p_bio,
    p_avatar_url,
    p_primary_habit,
    p_is_public,
    p_blur_proofs,
    p_deadline_hour,
    p_avatar_accent,
    p_show_deadline_countdown,
    p_reminders_enabled
  );
$$;

revoke all on function public.update_my_vowly_profile(text, text, text, text, text, boolean, boolean, integer, text, boolean, boolean) from public, anon;
grant execute on function public.update_my_vowly_profile(text, text, text, text, text, boolean, boolean, integer, text, boolean, boolean) to authenticated;

notify pgrst, 'reload schema';
