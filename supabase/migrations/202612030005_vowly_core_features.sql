-- VOWLY Phase 1 feature and security hardening.
-- Safe to re-apply. No money movement or stakes functionality is enabled.

-- Move privileged squad mutations out of the exposed public schema.
create or replace function private.create_squad_with_owner(
  p_name text,
  p_duration integer,
  p_habit text,
  p_deadline integer default 23
) returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_user uuid := (select auth.uid());
  v_squad uuid;
begin
  if v_user is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if char_length(trim(p_name)) not between 2 and 48
     or p_duration not in (7, 14, 30)
     or char_length(trim(p_habit)) not between 3 and 120
     or p_deadline not between 0 and 23 then
    raise exception 'Invalid squad details' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.squad_members
    where user_id = v_user and status = 'active'
  ) then
    raise exception 'You already belong to an active squad' using errcode = '23505';
  end if;
  insert into public.squads(name, duration_days, created_by, is_paid_mode, stake_amount_cents)
  values (trim(p_name), p_duration, v_user, false, 0)
  returning id into v_squad;
  insert into public.squad_members(squad_id, user_id, habit_title, daily_deadline_hour, role)
  values (v_squad, v_user, trim(p_habit), p_deadline, 'owner');
  return v_squad;
end;
$$;

create or replace function private.join_squad_by_code(
  p_invite_code text,
  p_habit text
) returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_user uuid := (select auth.uid());
  v_squad uuid;
begin
  if v_user is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if upper(trim(p_invite_code)) !~ '^[A-Z0-9]{6}$'
     or char_length(trim(p_habit)) not between 3 and 120 then
    raise exception 'Invalid invite details' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.squad_members
    where user_id = v_user and status = 'active'
  ) then
    raise exception 'You already belong to an active squad' using errcode = '23505';
  end if;
  select id into v_squad
  from public.squads
  where invite_code = upper(trim(p_invite_code))
    and status = 'active'
    and is_paid_mode = false
    and stake_amount_cents = 0
  for update;
  if v_squad is null then
    raise exception 'Invite code not found' using errcode = 'P0002';
  end if;
  insert into public.squad_members(squad_id, user_id, habit_title)
  values (v_squad, v_user, trim(p_habit));
  return v_squad;
end;
$$;

revoke all on function private.create_squad_with_owner(text, integer, text, integer) from public, anon;
revoke all on function private.join_squad_by_code(text, text) from public, anon;
grant execute on function private.create_squad_with_owner(text, integer, text, integer) to authenticated;
grant execute on function private.join_squad_by_code(text, text) to authenticated;

create or replace function public.create_squad_with_owner(
  p_name text,
  p_duration integer,
  p_habit text,
  p_deadline integer default 23
) returns uuid
language sql
security invoker
set search_path = pg_catalog, public, auth
as $$
  select private.create_squad_with_owner(p_name, p_duration, p_habit, p_deadline);
$$;

create or replace function public.join_squad_by_code(
  p_invite_code text,
  p_habit text
) returns uuid
language sql
security invoker
set search_path = pg_catalog, public, auth
as $$
  select private.join_squad_by_code(p_invite_code, p_habit);
$$;

revoke all on function public.create_squad_with_owner(text, integer, text, integer) from public, anon;
revoke all on function public.join_squad_by_code(text, text) from public, anon;
grant execute on function public.create_squad_with_owner(text, integer, text, integer) to authenticated;
grant execute on function public.join_squad_by_code(text, text) to authenticated;

-- Only completed squad check-ins increase the shared streak. Individual progress is never erased.
alter table public.squads
  add column if not exists streak_last_completed_on date;

create or replace function private.record_squad_completion()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_members integer;
  v_completed integer;
  v_next_streak integer;
begin
  select count(*) into v_members
  from public.squad_members
  where squad_id = new.squad_id and status = 'active';

  if v_members < 2 then
    return new;
  end if;

  select count(*) into v_completed
  from public.daily_proofs p
  where p.squad_id = new.squad_id
    and p.proof_date = new.proof_date
    and exists (
      select 1 from public.squad_members m
      where m.squad_id = p.squad_id
        and m.user_id = p.user_id
        and m.status = 'active'
    );

  if v_completed = v_members then
    update public.squads s
    set squad_streak = case
          when s.streak_last_completed_on = new.proof_date - 1 then s.squad_streak + 1
          else 1
        end,
        streak_last_completed_on = new.proof_date,
        multiplier = least(
          5.0::numeric,
          1.0::numeric + floor(
            (case when s.streak_last_completed_on = new.proof_date - 1
              then s.squad_streak + 1 else 1 end)::numeric / 7
          ) * 0.5::numeric
        )
    where s.id = new.squad_id
      and s.streak_last_completed_on is distinct from new.proof_date;
  end if;

  return new;
end;
$$;

revoke all on function private.record_squad_completion() from public, anon, authenticated;
drop trigger if exists squad_completion_progress on public.daily_proofs;
create trigger squad_completion_progress
after insert on public.daily_proofs
for each row execute function private.record_squad_completion();

-- Leaderboard exposes only display-name and habit-score fields, never email or private proof data.
create or replace function private.global_leaderboard()
returns table (
  rank_position bigint,
  username text,
  avatar_url text,
  xp_points integer,
  current_streak integer,
  rank_tier text,
  is_current_user boolean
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

  return query
  with ranked as (
    select
      row_number() over (
        order by p.xp_points desc, p.current_streak desc, p.created_at asc, p.id
      ) as position,
      p.id,
      p.username,
      p.avatar_url,
      p.xp_points,
      p.current_streak,
      p.rank_tier
    from public.profiles p
  )
  select
    r.position,
    r.username,
    r.avatar_url,
    r.xp_points,
    r.current_streak,
    r.rank_tier,
    r.id = v_user
  from ranked r
  where r.position <= 100 or r.id = v_user
  order by r.position;
end;
$$;

revoke all on function private.global_leaderboard() from public, anon;
grant execute on function private.global_leaderboard() to authenticated;

create or replace function public.get_global_leaderboard()
returns table (
  rank_position bigint,
  username text,
  avatar_url text,
  xp_points integer,
  current_streak integer,
  rank_tier text,
  is_current_user boolean
)
language sql
stable
security invoker
set search_path = pg_catalog, public
as $$
  select * from private.global_leaderboard();
$$;

revoke all on function public.get_global_leaderboard() from public, anon;
grant execute on function public.get_global_leaderboard() to authenticated;

-- Public share cards use a random token and expose a deliberately limited data set.
alter table public.daily_proofs
  add column if not exists share_token uuid;
alter table public.daily_proofs
  add column if not exists share_enabled boolean not null default false;

create unique index if not exists daily_proofs_share_token_unique
  on public.daily_proofs(share_token)
  where share_token is not null;

create or replace function private.create_proof_share_link(p_proof_id uuid)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_user uuid := (select auth.uid());
  v_token uuid;
begin
  if v_user is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  update public.daily_proofs
  set share_token = coalesce(share_token, gen_random_uuid()),
      share_enabled = true
  where id = p_proof_id and user_id = v_user
  returning share_token into v_token;

  if v_token is null then
    raise exception 'Proof not found or not owned by this account' using errcode = 'P0002';
  end if;
  return v_token;
end;
$$;

create or replace function private.disable_proof_share_link(p_proof_id uuid)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_user uuid := (select auth.uid());
  v_count integer;
begin
  if v_user is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  update public.daily_proofs
  set share_enabled = false, share_token = null
  where id = p_proof_id and user_id = v_user;
  get diagnostics v_count = row_count;
  return v_count = 1;
end;
$$;

create or replace function private.get_public_share_card(p_token uuid)
returns table (
  username text,
  xp_earned integer,
  proof_date date,
  current_streak integer,
  rank_tier text,
  ai_assessed boolean
)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select
    p.username,
    d.xp_earned,
    d.proof_date,
    p.current_streak,
    p.rank_tier,
    d.ai_verified
  from public.daily_proofs d
  join public.profiles p on p.id = d.user_id
  where d.share_token = p_token
    and d.share_enabled = true
  limit 1;
$$;

revoke all on function private.create_proof_share_link(uuid) from public, anon;
revoke all on function private.disable_proof_share_link(uuid) from public, anon;
revoke all on function private.get_public_share_card(uuid) from public, authenticated;
grant execute on function private.create_proof_share_link(uuid) to authenticated;
grant execute on function private.disable_proof_share_link(uuid) to authenticated;
grant execute on function private.get_public_share_card(uuid) to anon, authenticated;
grant usage on schema private to anon;

create or replace function public.create_proof_share_link(p_proof_id uuid)
returns uuid
language sql
security invoker
set search_path = pg_catalog, public
as $$
  select private.create_proof_share_link(p_proof_id);
$$;

create or replace function public.disable_proof_share_link(p_proof_id uuid)
returns boolean
language sql
security invoker
set search_path = pg_catalog, public
as $$
  select private.disable_proof_share_link(p_proof_id);
$$;

create or replace function public.get_public_share_card(p_token uuid)
returns table (
  username text,
  xp_earned integer,
  proof_date date,
  current_streak integer,
  rank_tier text,
  ai_assessed boolean
)
language sql
stable
security invoker
set search_path = pg_catalog, public
as $$
  select * from private.get_public_share_card(p_token);
$$;

revoke all on function public.create_proof_share_link(uuid) from public, anon;
revoke all on function public.disable_proof_share_link(uuid) from public, anon;
revoke all on function public.get_public_share_card(uuid) from public;
grant execute on function public.create_proof_share_link(uuid) to authenticated;
grant execute on function public.disable_proof_share_link(uuid) to authenticated;
grant execute on function public.get_public_share_card(uuid) to anon, authenticated;

-- Unlock squad proof image reads only after the viewer has checked in for that same day.
drop policy if exists vowly_proof_read on storage.objects;
create policy vowly_proof_read on storage.objects
for select to authenticated
using (
  bucket_id = 'proof-images'
  and (
    (storage.foldername(name))[2] = (select auth.uid())::text
    or exists (
      select 1
      from public.daily_proofs target
      join public.daily_proofs viewer_proof
        on viewer_proof.squad_id = target.squad_id
       and viewer_proof.proof_date = target.proof_date
       and viewer_proof.user_id = (select auth.uid())
      where target.image_url = storage.objects.name
        and private.is_active_member(target.squad_id, (select auth.uid()))
    )
  )
);

