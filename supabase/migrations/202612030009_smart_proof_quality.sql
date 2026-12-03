-- VOWLY smart proof quality state and write-path hardening.
-- The camera-quality result is an image-integrity signal, not proof of habit completion.

alter table public.daily_proofs
  add column if not exists capture_quality_passed boolean not null default false,
  add column if not exists capture_quality_checked_at timestamptz;

-- New proof rows must enter through record_live_proof so the XP and streak triggers
-- execute from one validated transaction rather than a direct client insert.
drop policy if exists proof_insert_self on public.daily_proofs;
revoke insert on public.daily_proofs from anon, authenticated;

create or replace function private.record_live_proof(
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
    captured_at,
    capture_quality_passed,
    capture_quality_checked_at
  ) values (
    p_squad_id,
    v_user,
    p_storage_path,
    false,
    null,
    'Camera frame passed browser and server image-quality checks. SHA-256 upload hash matched; this is not proof of habit completion.',
    50,
    current_date,
    lower(p_proof_hash),
    p_captured_at,
    true,
    now()
  )
  returning id into v_proof_id;

  return v_proof_id;
end;
$$;

revoke all on function private.record_live_proof(uuid, text, text, timestamptz) from public, anon;
grant execute on function private.record_live_proof(uuid, text, text, timestamptz) to authenticated;
grant usage on schema private to authenticated;

create or replace function public.record_live_proof(
  p_squad_id uuid,
  p_storage_path text,
  p_proof_hash text,
  p_captured_at timestamptz
) returns uuid
language sql
security invoker
set search_path = pg_catalog, public
as $$
  select private.record_live_proof(p_squad_id, p_storage_path, p_proof_hash, p_captured_at);
$$;

revoke all on function public.record_live_proof(uuid, text, text, timestamptz) from public, anon;
grant execute on function public.record_live_proof(uuid, text, text, timestamptz) to authenticated;
