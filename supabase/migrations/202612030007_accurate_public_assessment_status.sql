-- Make assessment state truthful in public, summary-only views.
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
         d.ai_confidence is not null,
         d.created_at
  from public.daily_proofs d
  join public.profiles p on p.id = d.user_id
  join public.profile_preferences pref on pref.user_id = p.id
  where pref.profile_visibility = true and d.share_enabled = true
  order by d.created_at desc
  limit 50;
$$;

create or replace function private.get_public_share_card(p_token uuid)
returns table (
  username text,
  xp_earned integer,
  proof_date date,
  current_streak integer,
  rank_tier text,
  ai_assessed boolean
)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select
    p.username,
    d.xp_earned,
    d.proof_date,
    p.current_streak,
    p.rank_tier,
    d.ai_confidence is not null
  from public.daily_proofs d
  join public.profiles p on p.id = d.user_id
  where d.share_token = p_token
    and d.share_enabled = true
  limit 1;
$$;
