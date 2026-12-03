-- Public proof feed, social counts and privacy-safe blurred squad previews.
alter table public.daily_proofs
  add column if not exists preview_image_url text;

create index if not exists daily_proofs_public_created_at_idx
  on public.daily_proofs (created_at desc)
  where is_public = true;

create or replace function private.can_read_proof_image(
  p_image_path text,
  p_user_id uuid
) returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, auth, storage
as $$
  select
    p_user_id is not null
    and (
      (storage.foldername(p_image_path))[2] = p_user_id::text
      or exists (
        select 1
        from public.daily_proofs target
        where target.image_url = p_image_path
          and (
            target.is_public = true
            or (
              private.is_active_member(target.squad_id, p_user_id)
              and exists (
                select 1
                from public.daily_proofs viewer_proof
                where viewer_proof.squad_id = target.squad_id
                  and viewer_proof.proof_date = target.proof_date
                  and viewer_proof.user_id = p_user_id
              )
            )
          )
      )
      or exists (
        select 1
        from public.daily_proofs target
        where target.preview_image_url = p_image_path
          and private.is_active_member(target.squad_id, p_user_id)
      )
    );
$$;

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
    current_date,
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

revoke all on function private.record_live_proof(uuid, text, text, timestamptz, text, boolean, text, text) from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.record_live_proof(uuid, text, text, timestamptz, text, boolean, text, text) to authenticated;

create or replace function public.record_live_proof(
  p_squad_id uuid,
  p_storage_path text,
  p_proof_hash text,
  p_captured_at timestamptz,
  p_habit_title text,
  p_is_public boolean,
  p_caption text,
  p_preview_path text
) returns uuid
language sql
security invoker
set search_path = pg_catalog, public
as $$
  select private.record_live_proof(
    p_squad_id,
    p_storage_path,
    p_proof_hash,
    p_captured_at,
    p_habit_title,
    p_is_public,
    p_caption,
    p_preview_path
  );
$$;

revoke all on function public.record_live_proof(uuid, text, text, timestamptz, text, boolean, text, text) from public, anon;
grant execute on function public.record_live_proof(uuid, text, text, timestamptz, text, boolean, text, text) to authenticated;

create or replace function private.get_vowly_proof_feed(
  p_squad_id uuid,
  p_public_only boolean,
  p_limit integer
)
returns table (
  id uuid,
  squad_id uuid,
  user_id uuid,
  username text,
  display_name text,
  avatar_url text,
  rank_tier text,
  current_streak integer,
  habit_title text,
  image_path text,
  preview_image_path text,
  xp_earned integer,
  proof_date date,
  created_at timestamptz,
  captured_at timestamptz,
  capture_quality_passed boolean,
  is_public boolean,
  caption text,
  squad_name text,
  respect_count integer,
  fire_count integer,
  lightning_count integer,
  reacted_respect boolean,
  reacted_fire boolean,
  reacted_lightning boolean,
  comment_count integer,
  recent_comments jsonb,
  vouch_count integer,
  peer_witnessed boolean
)
language plpgsql
stable
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_user uuid := (select auth.uid());
begin
  if v_user is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if p_public_only is null then
    raise exception 'Feed visibility mode is required' using errcode = '22023';
  end if;

  if not p_public_only and p_squad_id is not null
     and not private.is_active_member(p_squad_id, v_user) then
    raise exception 'Active squad membership required' using errcode = '42501';
  end if;

  return query
  select
    d.id,
    d.squad_id,
    d.user_id,
    p.username,
    coalesce(nullif(pref.display_name, ''), p.username),
    p.avatar_url,
    p.rank_tier,
    p.current_streak,
    d.habit_title,
    d.image_url,
    d.preview_image_url,
    d.xp_earned,
    d.proof_date,
    d.created_at,
    d.captured_at,
    d.capture_quality_passed,
    d.is_public,
    d.caption,
    s.name,
    (select count(*)::integer from public.proof_reactions r where r.proof_id = d.id and r.reaction_type = 'respect'),
    (select count(*)::integer from public.proof_reactions r where r.proof_id = d.id and r.reaction_type = 'fire'),
    (select count(*)::integer from public.proof_reactions r where r.proof_id = d.id and r.reaction_type = 'lightning'),
    exists (select 1 from public.proof_reactions r where r.proof_id = d.id and r.user_id = v_user and r.reaction_type = 'respect'),
    exists (select 1 from public.proof_reactions r where r.proof_id = d.id and r.user_id = v_user and r.reaction_type = 'fire'),
    exists (select 1 from public.proof_reactions r where r.proof_id = d.id and r.user_id = v_user and r.reaction_type = 'lightning'),
    (select count(*)::integer from public.proof_comments c where c.proof_id = d.id),
    coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', recent.id,
          'username', recent.username,
          'display_name', recent.display_name,
          'body', recent.body,
          'created_at', recent.created_at
        )
        order by recent.created_at asc
      )
      from (
        select
          c.id,
          p2.username,
          coalesce(nullif(pref2.display_name, ''), p2.username) as display_name,
          c.body,
          c.created_at
        from public.proof_comments c
        join public.profiles p2 on p2.id = c.user_id
        left join public.profile_preferences pref2 on pref2.user_id = p2.id
        where c.proof_id = d.id
        order by c.created_at desc
        limit 2
      ) recent
    ), '[]'::jsonb),
    (select count(*)::integer from public.proof_vouches v where v.proof_id = d.id),
    exists (select 1 from public.proof_vouches v where v.proof_id = d.id)
  from public.daily_proofs d
  join public.profiles p on p.id = d.user_id
  left join public.profile_preferences pref on pref.user_id = p.id
  join public.squads s on s.id = d.squad_id
  where (
    (p_public_only = true and d.is_public = true)
    or
    (
      p_public_only = false
      and (
        d.user_id = v_user
        or (
          p_squad_id is not null
          and d.squad_id = p_squad_id
          and private.is_active_member(d.squad_id, v_user)
        )
      )
    )
  )
  order by d.created_at desc
  limit greatest(1, least(coalesce(p_limit, 40), 100));
end;
$$;

revoke all on function private.get_vowly_proof_feed(uuid, boolean, integer) from public, anon;
grant execute on function private.get_vowly_proof_feed(uuid, boolean, integer) to authenticated;

create or replace function public.get_vowly_proof_feed(
  p_squad_id uuid,
  p_public_only boolean,
  p_limit integer
)
returns table (
  id uuid,
  squad_id uuid,
  user_id uuid,
  username text,
  display_name text,
  avatar_url text,
  rank_tier text,
  current_streak integer,
  habit_title text,
  image_path text,
  preview_image_path text,
  xp_earned integer,
  proof_date date,
  created_at timestamptz,
  captured_at timestamptz,
  capture_quality_passed boolean,
  is_public boolean,
  caption text,
  squad_name text,
  respect_count integer,
  fire_count integer,
  lightning_count integer,
  reacted_respect boolean,
  reacted_fire boolean,
  reacted_lightning boolean,
  comment_count integer,
  recent_comments jsonb,
  vouch_count integer,
  peer_witnessed boolean
)
language sql
security invoker
set search_path = pg_catalog, public
as $$
  select * from private.get_vowly_proof_feed(p_squad_id, p_public_only, p_limit);
$$;

revoke all on function public.get_vowly_proof_feed(uuid, boolean, integer) from public, anon;
grant execute on function public.get_vowly_proof_feed(uuid, boolean, integer) to authenticated;

notify pgrst, 'reload schema';
