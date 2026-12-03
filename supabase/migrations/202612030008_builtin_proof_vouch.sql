-- VOWLY built-in proof capture, SHA-256 integrity and squad peer vouches.
alter table public.daily_proofs
  add column if not exists proof_hash text,
  add column if not exists captured_at timestamptz;

create unique index if not exists daily_proofs_proof_hash_unique
  on public.daily_proofs(proof_hash)
  where proof_hash is not null;

create table if not exists public.proof_vouches (
  id uuid primary key default gen_random_uuid(),
  proof_id uuid not null references public.daily_proofs(id) on delete cascade,
  witness_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (proof_id, witness_id)
);

alter table public.proof_vouches enable row level security;
revoke all on public.proof_vouches from public, anon;
grant select on public.proof_vouches to authenticated;

drop policy if exists proof_vouches_read_squad on public.proof_vouches;
create policy proof_vouches_read_squad on public.proof_vouches
for select to authenticated
using (
  witness_id = (select auth.uid())
  or exists (
    select 1
    from public.daily_proofs p
    join public.squad_members m
      on m.squad_id = p.squad_id
     and m.user_id = (select auth.uid())
     and m.status = 'active'
    where p.id = proof_vouches.proof_id
  )
);

create or replace function public.record_live_proof(
  p_squad_id uuid,
  p_storage_path text,
  p_proof_hash text,
  p_captured_at timestamptz
) returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, auth, storage
as $$
declare
  v_user uuid := (select auth.uid());
  v_proof_id uuid;
begin
  if v_user is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if p_proof_hash !~ '^[a-f0-9]{64}$'
     or p_captured_at is null
     or p_captured_at > now() + interval '30 seconds'
     or p_captured_at < now() - interval '5 minutes'
     or p_storage_path !~ (
       '^' || p_squad_id::text || '/' || v_user::text ||
       '/[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}[.]jpg$'
     ) then
    raise exception 'Invalid or expired camera proof' using errcode = '22023';
  end if;

  if not exists (
    select 1 from public.squad_members m
    where m.squad_id = p_squad_id
      and m.user_id = v_user
      and m.status = 'active'
  ) then
    raise exception 'Active squad membership required' using errcode = '42501';
  end if;

  if not exists (
    select 1 from storage.objects o
    where o.bucket_id = 'proof-images'
      and o.name = p_storage_path
  ) then
    raise exception 'Uploaded proof image not found' using errcode = '22023';
  end if;

  insert into public.daily_proofs (
    squad_id,
    user_id,
    image_url,
    ai_verified,
    ai_confidence,
    ai_verdict,
    xp_earned,
    proof_date,
    proof_hash,
    captured_at
  ) values (
    p_squad_id,
    v_user,
    p_storage_path,
    false,
    null,
    'Verified Live · ' || to_char(p_captured_at at time zone 'UTC', 'YYYY-MM-DD HH24:MI:SS') || ' UTC',
    50,
    current_date,
    lower(p_proof_hash),
    p_captured_at
  )
  returning id into v_proof_id;

  return v_proof_id;
end;
$$;

revoke all on function public.record_live_proof(uuid, text, text, timestamptz) from public, anon;
grant execute on function public.record_live_proof(uuid, text, text, timestamptz) to authenticated;

create or replace function public.vouch_proof(p_proof_id uuid)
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

revoke all on function public.vouch_proof(uuid) from public, anon;
grant execute on function public.vouch_proof(uuid) to authenticated;
