-- Restrict profile preferences to their owner.
-- Squad members receive only the display name required by the squad UI.

create or replace function private.get_squad_peer_display_name(p_user_id uuid)
returns text
language sql
stable
security definer
set search_path = pg_catalog, public, auth
as $function$
  select coalesce(nullif(pref.display_name, ''), p.username)
  from public.profiles p
  left join public.profile_preferences pref on pref.user_id = p.id
  where p.id = p_user_id
    and (select auth.uid()) is not null
    and private.is_squad_peer(p_user_id)
  limit 1;
$function$;

revoke all on function private.get_squad_peer_display_name(uuid) from public, anon;
grant execute on function private.get_squad_peer_display_name(uuid) to authenticated;

drop policy if exists profile_preferences_read_self_or_squad on public.profile_preferences;
drop policy if exists profile_preferences_read_self on public.profile_preferences;
create policy profile_preferences_read_self
  on public.profile_preferences
  for select
  to authenticated
  using (user_id = (select auth.uid()));

create or replace view public.squad_peer_profiles
with (security_invoker = true)
as
select
  p.id as user_id,
  p.username,
  p.avatar_url,
  p.rank_tier,
  private.get_squad_peer_display_name(p.id) as display_name,
  ''::text as bio
from public.profiles p
where private.is_squad_peer(p.id);
