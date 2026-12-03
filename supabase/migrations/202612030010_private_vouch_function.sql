-- Keep privileged peer-vouch checks in the unexposed private schema.
-- Public RPC wrapper is SECURITY INVOKER and remains callable only by authenticated users.

create index if not exists proof_vouches_witness_id_idx
  on public.proof_vouches(witness_id);

create or replace function private.vouch_proof(p_proof_id uuid)
returns integer
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_user uuid := (select auth.uid());
  v_squad uuid;
  v_count integer;
begin
  if v_user is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select p.squad_id into v_squad
  from public.daily_proofs p
  where p.id = p_proof_id;

  if v_squad is null then
    raise exception 'Proof not found' using errcode = 'P0002';
  end if;

  if not exists (
    select 1 from public.squad_members m
    where m.squad_id = v_squad
      and m.user_id = v_user
      and m.status = 'active'
  ) then
    raise exception 'Only active squadmates can vouch' using errcode = '42501';
  end if;

  if exists (
    select 1 from public.daily_proofs p
    where p.id = p_proof_id and p.user_id = v_user
  ) then
    raise exception 'You cannot vouch for your own proof' using errcode = '22023';
  end if;

  insert into public.proof_vouches(proof_id, witness_id)
  values (p_proof_id, v_user)
  on conflict (proof_id, witness_id) do nothing;

  select count(*)::integer into v_count
  from public.proof_vouches
  where proof_id = p_proof_id;

  return v_count;
end;
$$;

revoke all on function private.vouch_proof(uuid) from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.vouch_proof(uuid) to authenticated;

create or replace function public.vouch_proof(p_proof_id uuid)
returns integer
language sql
security invoker
set search_path = pg_catalog, public
as $$
  select private.vouch_proof(p_proof_id);
$$;

revoke all on function public.vouch_proof(uuid) from public, anon;
grant execute on function public.vouch_proof(uuid) to authenticated;
