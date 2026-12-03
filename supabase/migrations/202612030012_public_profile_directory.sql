-- Public profile directory and squad-visible profile presentation.

drop policy if exists profile_preferences_read_self on public.profile_preferences;
drop policy if exists profile_preferences_read_squad_peers on public.profile_preferences;
create policy profile_preferences_read_self_or_squad
  on public.profile_preferences for select to authenticated
  using (
    user_id = (select auth.uid())
    or private.is_squad_peer(user_id)
  );

create or replace view public.squad_peer_profiles
with (security_invoker = true)
as
select
  p.id as user_id,
  p.username,
  p.avatar_url,
  p.rank_tier,
  coalesce(nullif(pref.display_name, ''), p.username) as display_name,
  coalesce(pref.bio, '') as bio
from public.profiles p
left join public.profile_preferences pref on pref.user_id = p.id
where private.is_squad_peer(p.id);

revoke all on public.squad_peer_profiles from public, anon;
grant select on public.squad_peer_profiles to authenticated;

create or replace function private.public_community_profiles()
returns table (
  username text,
  display_name text,
  bio text,
  primary_habit text,
  avatar_url text,
  rank_tier text
)
language plpgsql
stable
security definer
set search_path = pg_catalog, public, auth
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  return query
  select
    p.username,
    coalesce(nullif(pref.display_name, ''), p.username),
    pref.bio,
    pref.primary_habit,
    p.avatar_url,
    p.rank_tier
  from public.profiles p
  join public.profile_preferences pref on pref.user_id = p.id
  where pref.profile_visibility is true
  order by coalesce(nullif(pref.display_name, ''), p.username);
end;
$$;

revoke all on function private.public_community_profiles() from public, anon;
grant execute on function private.public_community_profiles() to authenticated;

create or replace function public.get_public_community_profiles()
returns table (
  username text,
  display_name text,
  bio text,
  primary_habit text,
  avatar_url text,
  rank_tier text
)
language sql
stable
security invoker
set search_path = pg_catalog, public
as $$
  select * from private.public_community_profiles();
$$;

revoke all on function public.get_public_community_profiles() from public, anon;
grant execute on function public.get_public_community_profiles() to authenticated;

notify pgrst, 'reload schema';
