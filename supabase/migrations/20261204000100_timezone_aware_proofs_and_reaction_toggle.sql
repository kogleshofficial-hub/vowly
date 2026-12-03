-- Keep proof-day boundaries aligned with each user's saved browser timezone.
-- Repair the reaction RPC's ambiguous ON CONFLICT target in PL/pgSQL.

alter table public.profile_preferences
  add column if not exists timezone text not null default 'UTC';

create or replace function private.record_live_proof(
  p_squad_id uuid,
  p_storage_path text,
  p_proof_hash text,
  p_captured_at timestamptz,
  p_habit_title text,
  p_is_public boolean,
  p_caption text,
  p_preview_path text
) returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, auth, storage
as $$
declare
  v_user uuid := (select auth.uid());
  v_proof_id uuid;
  v_caption text := left(trim(coalesce(p_caption, '')), 100);
  v_habit text := trim(coalesce(p_habit_title, ''));
  v_timezone text := 'UTC';
  v_proof_date date;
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
     )
     or p_preview_path !~ (
       '^' || p_squad_id::text || '/' || v_user::text ||
       '/[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}[.]preview[.]jpg$'
     )
     or char_length(v_caption) > 100
     or char_length(v_habit) not between 3 and 120 then
    raise exception 'Invalid or expired camera proof details' using errcode = '22023';
  end if;

  select coalesce(
    (select nullif(pp.timezone, '') from public.profile_preferences pp where pp.user_id = v_user),
    'UTC'
  ) into v_timezone;

  if not exists (select 1 from pg_catalog.pg_timezone_names where name = v_timezone) then
    v_timezone := 'UTC';
  end if;
  v_proof_date := (p_captured_at at time zone v_timezone)::date;

  if not exists (
    select 1
    from public.squad_members m
    where m.squad_id = p_squad_id
      and m.user_id = v_user
      and m.status = 'active'
      and (
        m.habit_title = v_habit
        or exists (
          select 1
          from public.profile_preferences pref
          where pref.user_id = v_user
            and pref.primary_habit = v_habit
        )
      )
  ) then
    raise exception 'Choose one of your saved habits in this squad' using errcode = '42501';
  end if;

  if not exists (
    select 1 from storage.objects o
    where o.bucket_id = 'proof-images'
      and o.name = p_storage_path
  ) or not exists (
    select 1 from storage.objects o
    where o.bucket_id = 'proof-images'
      and o.name = p_preview_path
  ) then
    raise exception 'Uploaded proof image or privacy preview not found' using errcode = '22023';
  end if;

  insert into public.daily_proofs (
    squad_id,
    user_id,
    image_url,
    preview_image_url,
    ai_verified,
    ai_confidence,
    ai_verdict,
    xp_earned,
    proof_date,
    proof_hash,
    captured_at,
    capture_quality_passed,
    capture_quality_checked_at,
    is_public,
    caption,
    habit_title
  ) values (
    p_squad_id,
    v_user,
    p_storage_path,
    p_preview_path,
    false,
    null,
    'Camera frame passed browser and server image-quality checks. This is not proof of habit completion.',
    50,
    v_proof_date,
    lower(p_proof_hash),
    p_captured_at,
    true,
    now(),
    coalesce(p_is_public, false),
    v_caption,
    v_habit
  )
  returning id into v_proof_id;

  return v_proof_id;
end;
$$;

create or replace function private.toggle_proof_reaction(
  p_proof_id uuid,
  p_reaction_type text
)
returns table(reaction_type text, reaction_count integer, reacted boolean)
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_user uuid := (select auth.uid());
  v_public boolean;
  v_squad uuid;
  v_exists boolean;
begin
  if v_user is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_reaction_type not in ('respect', 'fire', 'lightning') then
    raise exception 'Reaction type is invalid' using errcode = '22023';
  end if;

  select d.squad_id, d.is_public into v_squad, v_public
  from public.daily_proofs d where d.id = p_proof_id;
  if v_squad is null then
    raise exception 'Proof not found' using errcode = 'P0002';
  end if;

  if not v_public and not private.is_active_member(v_squad, v_user) then
    raise exception 'Only squad members can react to this proof' using errcode = '42501';
  end if;

  select exists (
    select 1 from public.proof_reactions r
    where r.proof_id = p_proof_id
      and r.user_id = v_user
      and r.reaction_type = p_reaction_type
  ) into v_exists;

  if v_exists then
    delete from public.proof_reactions r
    where r.proof_id = p_proof_id
      and r.user_id = v_user
      and r.reaction_type = p_reaction_type;
  else
    insert into public.proof_reactions(proof_id, user_id, reaction_type)
    values (p_proof_id, v_user, p_reaction_type)
    on conflict on constraint proof_reactions_proof_id_user_id_reaction_type_key do nothing;
  end if;

  return query
  select p_reaction_type, count(*)::integer, not v_exists
  from public.proof_reactions r
  where r.proof_id = p_proof_id
    and r.reaction_type = p_reaction_type;
end;
$$;

create or replace function public.toggle_proof_reaction(
  p_proof_id uuid,
  p_reaction_type text
)
returns table(reaction_type text, reaction_count integer, reacted boolean)
language sql
set search_path = pg_catalog, public
as $$
  select * from private.toggle_proof_reaction(p_proof_id, p_reaction_type);
$$;

revoke all on function private.toggle_proof_reaction(uuid, text) from public, anon;
grant execute on function private.toggle_proof_reaction(uuid, text) to authenticated;
revoke all on function public.toggle_proof_reaction(uuid, text) from public, anon;
grant execute on function public.toggle_proof_reaction(uuid, text) to authenticated, service_role;

notify pgrst, 'reload schema';
