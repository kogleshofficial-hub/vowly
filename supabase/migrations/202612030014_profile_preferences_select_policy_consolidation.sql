-- Keep one SELECT policy for self and squad peers.
drop policy if exists profile_preferences_read_self on public.profile_preferences;
drop policy if exists profile_preferences_read_squad_peers on public.profile_preferences;
create policy profile_preferences_read_self_or_squad
  on public.profile_preferences for select to authenticated
  using (
    user_id = (select auth.uid())
    or private.is_squad_peer(user_id)
  );
