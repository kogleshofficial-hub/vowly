-- Public roster for the bearer-linked squad recruitment landing page.
-- Deliberately exposes only the real, active, free squad membership fields needed by the invite page.
create or replace function private.get_public_squad_recruitment(p_code text)
returns table (
  mission_tag text,
  username text,
  display_name text,
  avatar_url text,
  habit_title text
)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select
    s.category,
    p.username,
    coalesce(nullif(pp.display_name, ''), p.username),
    p.avatar_url,
    coalesce(nullif(m.habit_title, ''), 'Build a daily habit')
  from public.squads s
  join public.squad_members m
    on m.squad_id = s.id
   and m.status = 'active'
  join public.profiles p on p.id = m.user_id
  left join public.profile_preferences pp on pp.user_id = m.user_id
  where upper(s.invite_code) = upper(trim(p_code))
    and trim(p_code) ~* '^[a-z0-9]{6}$'
    and s.status = 'active'
    and s.is_paid_mode = false
    and s.stake_amount_cents = 0
    -- Only show members who explicitly opted into public profile visibility.
    and pp.profile_visibility is true
  order by m.joined_at asc
  limit 4;
$$;

revoke all on function private.get_public_squad_recruitment(text) from public, anon;
grant usage on schema private to anon, authenticated;
grant execute on function private.get_public_squad_recruitment(text) to anon, authenticated;

create or replace function public.get_public_squad_recruitment(p_code text)
returns table (
  mission_tag text,
  username text,
  display_name text,
  avatar_url text,
  habit_title text
)
language sql
stable
security invoker
set search_path = pg_catalog, public
as $$
  select * from private.get_public_squad_recruitment(p_code);
$$;

revoke all on function public.get_public_squad_recruitment(text) from public;
grant execute on function public.get_public_squad_recruitment(text) to anon, authenticated;
