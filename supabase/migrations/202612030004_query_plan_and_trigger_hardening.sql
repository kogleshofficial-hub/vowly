-- VOWLY query-plan and trigger hardening.
create index if not exists squads_created_by_idx on public.squads(created_by);
create index if not exists stakes_ledger_user_idx on public.stakes_ledger(user_id);
drop policy if exists profile_update_self on public.profiles;
create policy profile_update_self on public.profiles
for update to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));
alter function public.apply_proof_progress() set search_path = pg_catalog, public;
alter function public.handle_vowly_signup() set search_path = pg_catalog, public, auth;
