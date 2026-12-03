create or replace function private.get_vowly_public_proof_feed(
  p_since timestamptz default null,
  p_before timestamptz default null,
  p_search text default null,
  p_limit integer default 40,
  p_offset integer default 0
)
returns table (
  id uuid,
  squad_id uuid,
  user_id uuid,
  username text,
  display_name text,
  avatar_url text,
  rank_tier text,
  current_streak integer,
  habit_title text,
  image_path text,
  preview_image_path text,
  xp_earned integer,
  proof_date date,
  created_at timestamptz,
  captured_at timestamptz,
  capture_quality_passed boolean,
  is_public boolean,
  caption text,
  squad_name text,
  respect_count integer,
  fire_count integer,
  lightning_count integer,
  reacted_respect boolean,
  reacted_fire boolean,
  reacted_lightning boolean,
  comment_count integer,
  recent_comments jsonb,
  vouch_count integer,
  peer_witnessed boolean
)
language plpgsql
stable
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_user uuid := (select auth.uid());
  v_search text := nullif(trim(regexp_replace(coalesce(p_search, ''), '^@', '')), '');
begin
  if v_user is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if p_since is not null and p_before is not null then
    raise exception 'Choose a live window or an archive window, not both' using errcode = '22023';
  end if;

  return query
  select
    d.id,
    d.squad_id,
    d.user_id,
    p.username,
    coalesce(nullif(pref.display_name, ''), p.username),
    p.avatar_url,
    p.rank_tier,
    p.current_streak,
    d.habit_title,
    d.image_url,
    d.preview_image_url,
    d.xp_earned,
    d.proof_date,
    d.created_at,
    d.captured_at,
    d.capture_quality_passed,
    d.is_public,
    d.caption,
    s.name,
    (select count(*)::integer from public.proof_reactions r where r.proof_id = d.id and r.reaction_type = 'respect'),
    (select count(*)::integer from public.proof_reactions r where r.proof_id = d.id and r.reaction_type = 'fire'),
    (select count(*)::integer from public.proof_reactions r where r.proof_id = d.id and r.reaction_type = 'lightning'),
    exists (select 1 from public.proof_reactions r where r.proof_id = d.id and r.user_id = v_user and r.reaction_type = 'respect'),
    exists (select 1 from public.proof_reactions r where r.proof_id = d.id and r.user_id = v_user and r.reaction_type = 'fire'),
    exists (select 1 from public.proof_reactions r where r.proof_id = d.id and r.user_id = v_user and r.reaction_type = 'lightning'),
    (select count(*)::integer from public.proof_comments c where c.proof_id = d.id),
    coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', recent.id,
          'username', recent.username,
          'display_name', recent.display_name,
          'body', recent.body,
          'created_at', recent.created_at
        )
        order by recent.created_at asc
      )
      from (
        select
          c.id,
          p2.username,
          coalesce(nullif(pref2.display_name, ''), p2.username) as display_name,
          c.body,
          c.created_at
        from public.proof_comments c
        join public.profiles p2 on p2.id = c.user_id
        left join public.profile_preferences pref2 on pref2.user_id = p2.id
        where c.proof_id = d.id
        order by c.created_at desc
        limit 2
      ) recent
    ), '[]'::jsonb),
    (select count(*)::integer from public.proof_vouches v where v.proof_id = d.id),
    exists (select 1 from public.proof_vouches v where v.proof_id = d.id)
  from public.daily_proofs d
  join public.profiles p on p.id = d.user_id
  left join public.profile_preferences pref on pref.user_id = p.id
  join public.squads s on s.id = d.squad_id
  where d.is_public = true
    and (
      p_since is null
      or (p_since <= '2000-01-01'::timestamptz and d.created_at >= now() - interval '24 hours')
      or (p_since > '2000-01-01'::timestamptz and d.created_at >= p_since)
    )
    and (
      p_before is null
      or (p_before <= '2000-01-01'::timestamptz and d.created_at < now() - interval '24 hours')
      or (p_before > '2000-01-01'::timestamptz and d.created_at < p_before)
    )
    and (
      v_search is null
      or concat_ws(' ', d.habit_title, d.caption, p.username, pref.display_name)
        ilike '%' || v_search || '%'
    )
  order by d.created_at desc
  limit greatest(1, least(coalesce(p_limit, 40), 50))
  offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

revoke all on function private.get_vowly_public_proof_feed(timestamptz, timestamptz, text, integer, integer) from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.get_vowly_public_proof_feed(timestamptz, timestamptz, text, integer, integer) to authenticated;

create or replace function public.get_vowly_public_proof_feed(
  p_since timestamptz default null,
  p_before timestamptz default null,
  p_search text default null,
  p_limit integer default 40,
  p_offset integer default 0
)
returns table (
  id uuid,
  squad_id uuid,
  user_id uuid,
  username text,
  display_name text,
  avatar_url text,
  rank_tier text,
  current_streak integer,
  habit_title text,
  image_path text,
  preview_image_path text,
  xp_earned integer,
  proof_date date,
  created_at timestamptz,
  captured_at timestamptz,
  capture_quality_passed boolean,
  is_public boolean,
  caption text,
  squad_name text,
  respect_count integer,
  fire_count integer,
  lightning_count integer,
  reacted_respect boolean,
  reacted_fire boolean,
  reacted_lightning boolean,
  comment_count integer,
  recent_comments jsonb,
  vouch_count integer,
  peer_witnessed boolean
)
language sql
stable
security invoker
set search_path = pg_catalog, public
as $$
  select * from private.get_vowly_public_proof_feed(
    p_since,
    p_before,
    p_search,
    p_limit,
    p_offset
  );
$$;

revoke all on function public.get_vowly_public_proof_feed(timestamptz, timestamptz, text, integer, integer) from public, anon;
grant execute on function public.get_vowly_public_proof_feed(timestamptz, timestamptz, text, integer, integer) to authenticated;

create or replace function private.ensure_vowly_profile(
  p_display_name text default null,
  p_avatar_url text default null
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_user uuid := (select auth.uid());
  v_display text := left(regexp_replace(trim(coalesce(p_display_name, '')), '[[:cntrl:]]', '', 'g'), 48);
  v_avatar text := left(trim(coalesce(p_avatar_url, '')), 2048);
  v_username text;
begin
  if v_user is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if v_avatar !~ '^https?://' then
    v_avatar := null;
  end if;

  v_username := 'vow_' || left(replace(v_user::text, '-', ''), 12);

  insert into public.profiles (id, username, avatar_url)
  values (v_user, v_username, v_avatar)
  on conflict (id) do update
    set avatar_url = coalesce(nullif(public.profiles.avatar_url, ''), excluded.avatar_url);

  insert into public.profile_preferences (user_id, display_name)
  values (v_user, coalesce(v_display, ''))
  on conflict (user_id) do update
    set display_name = case
      when coalesce(nullif(trim(public.profile_preferences.display_name), ''), '') = ''
        and excluded.display_name <> ''
      then excluded.display_name
      else public.profile_preferences.display_name
    end;
end;
$$;

revoke all on function private.ensure_vowly_profile(text, text) from public, anon;
grant execute on function private.ensure_vowly_profile(text, text) to authenticated;

create or replace function public.ensure_vowly_profile(
  p_display_name text default null,
  p_avatar_url text default null
)
returns void
language sql
security invoker
set search_path = pg_catalog, public
as $$
  select private.ensure_vowly_profile(p_display_name, p_avatar_url);
$$;

revoke all on function public.ensure_vowly_profile(text, text) from public, anon;
grant execute on function public.ensure_vowly_profile(text, text) to authenticated;

notify pgrst, 'reload schema';
