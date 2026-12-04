-- Match the established 24-hour sentinel semantics used by the signed-in
-- discovery feed. A 1970 lower bound means "last 24 hours"; a 1970 upper
-- bound means "older than 24 hours".

create or replace function private.get_public_discovery_feed(
  p_since timestamptz default null,
  p_before timestamptz default null,
  p_search text default null,
  p_limit integer default 20,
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
security definer
set search_path to 'pg_catalog', 'public', 'auth'
as $function$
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
    null::text,
    null::text,
    d.xp_earned,
    d.proof_date,
    d.created_at,
    d.captured_at,
    d.capture_quality_passed,
    true,
    d.caption,
    s.name,
    (select count(*)::integer from public.proof_reactions r where r.proof_id = d.id and r.reaction_type = 'respect'),
    (select count(*)::integer from public.proof_reactions r where r.proof_id = d.id and r.reaction_type = 'fire'),
    (select count(*)::integer from public.proof_reactions r where r.proof_id = d.id and r.reaction_type = 'lightning'),
    false,
    false,
    false,
    (select count(*)::integer from public.proof_comments c where c.proof_id = d.id),
    '[]'::jsonb,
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
      nullif(left(trim(regexp_replace(coalesce(p_search, ''), '^@', '')), 80), '') is null
      or concat_ws(
        ' ',
        d.habit_title,
        d.caption,
        p.username,
        pref.display_name
      ) ilike '%' || left(trim(regexp_replace(coalesce(p_search, ''), '^@', '')), 80) || '%'
    )
  order by d.created_at desc
  limit greatest(1, least(coalesce(p_limit, 20), 40))
  offset greatest(coalesce(p_offset, 0), 0);
$function$;

revoke all on function private.get_public_discovery_feed(timestamptz, timestamptz, text, integer, integer) from public;
grant execute on function private.get_public_discovery_feed(timestamptz, timestamptz, text, integer, integer) to anon, authenticated, service_role;
