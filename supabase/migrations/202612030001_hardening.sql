-- VOWLY hardening migration. Safe to re-run.
create unique index if not exists one_active_squad_per_user on public.squad_members(user_id) where status='active';
drop policy if exists profile_read_self_and_squad on public.profiles;
drop policy if exists profile_read_self on public.profiles;
create policy profile_read_self on public.profiles for select to authenticated using(id=auth.uid());
revoke update on public.profiles from authenticated;
grant update(username,avatar_url) on public.profiles to authenticated;
create or replace view public.squad_peer_profiles with (security_invoker=false) as
 select p.id as user_id,p.username,p.avatar_url,p.rank_tier
 from public.profiles p
 where exists(
  select 1 from public.squad_members viewer
  join public.squad_members peer on peer.squad_id=viewer.squad_id
  where viewer.user_id=auth.uid() and viewer.status='active'
    and peer.user_id=p.id and peer.status='active'
 );
revoke all on public.squad_peer_profiles from public,anon;
grant select on public.squad_peer_profiles to authenticated;
create or replace function public.create_squad_with_owner(p_name text,p_duration integer,p_habit text,p_deadline integer default 23)
returns uuid language plpgsql security definer set search_path=public,auth as $$
declare v_user uuid:=auth.uid(); v_squad uuid;
begin
 if v_user is null then raise exception 'Authentication required'; end if;
 if char_length(trim(p_name)) not between 2 and 48 or p_duration not in(7,14,30) or char_length(trim(p_habit)) not between 3 and 120 or p_deadline not between 0 and 23 then raise exception 'Invalid squad details'; end if;
 if exists(select 1 from public.squad_members where user_id=v_user and status='active') then raise exception 'You already belong to an active squad'; end if;
 insert into public.squads(name,duration_days,created_by,is_paid_mode,stake_amount_cents) values(trim(p_name),p_duration,v_user,false,0) returning id into v_squad;
 insert into public.squad_members(squad_id,user_id,habit_title,daily_deadline_hour,role) values(v_squad,v_user,trim(p_habit),p_deadline,'owner');
 return v_squad;
end $$;
create or replace function public.join_squad_by_code(p_invite_code text,p_habit text)
returns uuid language plpgsql security definer set search_path=public,auth as $$
declare v_user uuid:=auth.uid(); v_squad uuid;
begin
 if v_user is null then raise exception 'Authentication required'; end if;
 if p_invite_code !~ '^[A-Z0-9]{6}$' or char_length(trim(p_habit)) not between 3 and 120 then raise exception 'Invalid invite details'; end if;
 if exists(select 1 from public.squad_members where user_id=v_user and status='active') then raise exception 'You already belong to an active squad'; end if;
 select id into v_squad from public.squads where invite_code=p_invite_code and status='active' and is_paid_mode=false for update;
 if v_squad is null then raise exception 'Invite code not found'; end if;
 insert into public.squad_members(squad_id,user_id,habit_title) values(v_squad,v_user,trim(p_habit));
 return v_squad;
end $$;
revoke all on function public.create_squad_with_owner(text,integer,text,integer) from public,anon;
revoke all on function public.join_squad_by_code(text,text) from public,anon;
grant execute on function public.create_squad_with_owner(text,integer,text,integer) to authenticated;
grant execute on function public.join_squad_by_code(text,text) to authenticated;
drop policy if exists proof_insert_self on public.daily_proofs;
create policy proof_insert_self on public.daily_proofs for insert to authenticated
 with check(user_id=auth.uid() and proof_date=current_date and ai_verified=false and xp_earned=0
 and exists(select 1 from public.squad_members m where m.squad_id=daily_proofs.squad_id and m.user_id=auth.uid() and m.status='active'));
create or replace function public.apply_proof_progress() returns trigger language plpgsql security definer set search_path=public as $$
declare prior_day date;
begin
 select max(proof_date) into prior_day from public.daily_proofs where user_id=new.user_id and id<>new.id and proof_date<new.proof_date;
 update public.profiles set
  xp_points=xp_points+new.xp_earned,
  current_streak=case when prior_day=new.proof_date-1 then current_streak+1 else 1 end,
  longest_streak=greatest(longest_streak,case when prior_day=new.proof_date-1 then current_streak+1 else 1 end),
  rank_tier=case when xp_points+new.xp_earned>=2100 then 'Mythic' when xp_points+new.xp_earned>=1400 then 'Relentless' when xp_points+new.xp_earned>=700 then 'Ironclad' else 'Initiate' end
 where id=new.user_id;
 return new;
end $$;
drop trigger if exists proof_awards_progress on public.daily_proofs;
create trigger proof_awards_progress after insert on public.daily_proofs for each row execute function public.apply_proof_progress();
