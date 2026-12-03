-- VOWLY post-deployment hardening.
-- Removes recursive RLS lookups and avoids a SECURITY DEFINER public view.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated;

create or replace function private.is_active_member(p_squad_id uuid, p_user_id uuid)
returns boolean language sql stable security definer
set search_path = pg_catalog, public
as $$
  select exists(select 1 from public.squad_members m
    where m.squad_id = p_squad_id and m.user_id = p_user_id and m.status = 'active');
$$;

create or replace function private.is_squad_peer(p_profile_id uuid)
returns boolean language sql stable security definer
set search_path = pg_catalog, public, auth
as $$
  select exists(
    select 1 from public.squad_members viewer
    join public.squad_members peer on peer.squad_id = viewer.squad_id
    where viewer.user_id = (select auth.uid())
      and viewer.status = 'active'
      and peer.user_id = p_profile_id
      and peer.status = 'active'
  );
$$;

revoke all on function private.is_active_member(uuid, uuid) from public, anon;
revoke all on function private.is_squad_peer(uuid) from public, anon;
grant execute on function private.is_active_member(uuid, uuid) to authenticated;
grant execute on function private.is_squad_peer(uuid) to authenticated;

drop policy if exists profile_read_self on public.profiles;
create policy profile_read_self on public.profiles for select to authenticated
using (id = (select auth.uid()) or private.is_squad_peer(id));

create or replace view public.squad_peer_profiles
with (security_invoker = true)
as
select p.id as user_id, p.username, p.avatar_url, p.rank_tier
from public.profiles p
where private.is_squad_peer(p.id);

drop policy if exists squad_read_members on public.squads;
create policy squad_read_members on public.squads for select to authenticated
using (private.is_active_member(id, (select auth.uid())));

drop policy if exists member_read_peers on public.squad_members;
create policy member_read_peers on public.squad_members for select to authenticated
using (private.is_active_member(squad_id, (select auth.uid())));

drop policy if exists proof_read_squad on public.daily_proofs;
create policy proof_read_squad on public.daily_proofs for select to authenticated
using (private.is_active_member(squad_id, (select auth.uid())));

drop policy if exists proof_insert_self on public.daily_proofs;
create policy proof_insert_self on public.daily_proofs for insert to authenticated
with check (
  user_id = (select auth.uid()) and proof_date = current_date
  and ai_verified = false and xp_earned = 0
  and private.is_active_member(squad_id, (select auth.uid()))
);

drop policy if exists vowly_proof_upload on storage.objects;
create policy vowly_proof_upload on storage.objects for insert to authenticated
with check (
  bucket_id = 'proof-images'
  and (storage.foldername(name))[2] = (select auth.uid())::text
  and private.is_active_member(((storage.foldername(name))[1])::uuid, (select auth.uid()))
);

drop policy if exists vowly_proof_read on storage.objects;
create policy vowly_proof_read on storage.objects for select to authenticated
using (bucket_id = 'proof-images' and (storage.foldername(name))[2] = (select auth.uid())::text);

alter function public.guard_squad_capacity() set search_path = pg_catalog, public;
alter function public.guard_phase_one_money() set search_path = pg_catalog, public;
alter function public.deny_ledger_mutation() set search_path = pg_catalog, public;
revoke all on function public.apply_proof_progress() from public, anon, authenticated;
revoke all on function public.handle_vowly_signup() from public, anon, authenticated;
revoke all on function public.guard_squad_capacity() from public, anon, authenticated;
revoke all on function public.guard_phase_one_money() from public, anon, authenticated;
revoke all on function public.deny_ledger_mutation() from public, anon, authenticated;
revoke all on function public.create_squad_with_owner(text, integer, text, integer) from public, anon;
revoke all on function public.join_squad_by_code(text, text) from public, anon;
grant execute on function public.create_squad_with_owner(text, integer, text, integer) to authenticated;
grant execute on function public.join_squad_by_code(text, text) to authenticated;
