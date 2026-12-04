-- Keep privileged feed reads outside the exposed PostgREST schema.
-- Public RPCs become SECURITY INVOKER wrappers. The private functions retain
-- the explicit proof-visibility checks and are not exposed as REST endpoints.

create or replace function private.get_explore_public_feed(p_limit integer default 60)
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
  caption text,
  image_url text,
  xp_earned integer,
  proof_date date,
  captured_at timestamptz,
  created_at timestamptz,
  squad_name text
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
    d.caption,
    d.image_url,
    d.xp_earned,
    d.proof_date,
    d.captured_at,
    d.created_at,
    s.name
  from public.daily_proofs d
  join public.profiles p on p.id = d.user_id
  left join public.profile_preferences pref on pref.user_id = p.id
  join public.squads s on s.id = d.squad_id
  where d.is_public = true
  order by d.created_at desc
  limit greatest(1, least(coalesce(p_limit, 60), 100));
$function$;

revoke all on function private.get_explore_public_feed(integer) from public, anon;
grant execute on function private.get_explore_public_feed(integer) to authenticated, service_role;

create or replace function public.get_explore_public_feed(p_limit integer default 60)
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
  caption text,
  image_url text,
  xp_earned integer,
  proof_date date,
  captured_at timestamptz,
  created_at timestamptz,
  squad_name text
)
language sql
stable
security invoker
set search_path to 'pg_catalog', 'public'
as $function$
  select * from private.get_explore_public_feed(p_limit);
$function$;

revoke all on function public.get_explore_public_feed(integer) from public, anon;
grant execute on function public.get_explore_public_feed(integer) to authenticated, service_role;

create or replace function private.get_proof_social_data(p_proof_ids uuid[])
returns table (
  proof_id uuid,
  reactions jsonb,
  comments jsonb,
  vouch_count integer
)
language sql
stable
security definer
set search_path to 'pg_catalog', 'public', 'auth'
as $function$
  select
    d.id,
    jsonb_build_object(
      'respect', jsonb_build_object(
        'count', (select count(*) from public.proof_reactions r where r.proof_id = d.id and r.reaction_type = 'respect'),
        'reacted', exists (select 1 from public.proof_reactions r where r.proof_id = d.id and r.user_id = auth.uid() and r.reaction_type = 'respect')
      ),
      'fire', jsonb_build_object(
        'count', (select count(*) from public.proof_reactions r where r.proof_id = d.id and r.reaction_type = 'fire'),
        'reacted', exists (select 1 from public.proof_reactions r where r.proof_id = d.id and r.user_id = auth.uid() and r.reaction_type = 'fire')
      ),
      'lightning', jsonb_build_object(
        'count', (select count(*) from public.proof_reactions r where r.proof_id = d.id and r.reaction_type = 'lightning'),
        'reacted', exists (select 1 from public.proof_reactions r where r.proof_id = d.id and r.user_id = auth.uid() and r.reaction_type = 'lightning')
      )
    ),
    coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', c.id,
        'username', cp.username,
        'display_name', coalesce(nullif(cpref.display_name, ''), cp.username),
        'body', c.body,
        'created_at', c.created_at
      ) order by c.created_at desc)
      from (
        select * from public.proof_comments c0
        where c0.proof_id = d.id
        order by c0.created_at desc
        limit 3
      ) c
      join public.profiles cp on cp.id = c.user_id
      left join public.profile_preferences cpref on cpref.user_id = cp.id
    ), '[]'::jsonb),
    (select count(*)::integer from public.proof_vouches v where v.proof_id = d.id)
  from public.daily_proofs d
  where d.id in (
    select requested.proof_id
    from unnest(coalesce(p_proof_ids, '{}'::uuid[])) with ordinality as requested(proof_id, position)
    order by requested.position
    limit 100
  )
    and (select auth.uid()) is not null
    and (
      d.user_id = (select auth.uid())
      or d.is_public = true
      or private.is_active_member(d.squad_id, (select auth.uid()))
    );
$function$;

revoke all on function private.get_proof_social_data(uuid[]) from public, anon;
grant execute on function private.get_proof_social_data(uuid[]) to authenticated, service_role;

create or replace function public.get_proof_social_data(p_proof_ids uuid[])
returns table (
  proof_id uuid,
  reactions jsonb,
  comments jsonb,
  vouch_count integer
)
language sql
stable
security invoker
set search_path to 'pg_catalog', 'public'
as $function$
  select * from private.get_proof_social_data(p_proof_ids);
$function$;

revoke all on function public.get_proof_social_data(uuid[]) from public, anon;
grant execute on function public.get_proof_social_data(uuid[]) to authenticated, service_role;
