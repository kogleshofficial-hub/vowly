-- Rank tiers are earned through sustained habit consistency, not XP totals.
-- Personal progress is preserved even when a squad member misses a day.

create or replace function private.apply_proof_progress()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  prior_day date;
  next_streak integer;
  next_longest integer;
begin
  select max(proof_date)
    into prior_day
    from public.daily_proofs
   where user_id = new.user_id
     and id <> new.id
     and proof_date < new.proof_date;

  update public.profiles p
     set xp_points = p.xp_points + new.xp_earned,
         current_streak = case
           when prior_day = new.proof_date - 1 then p.current_streak + 1
           else 1
         end,
         longest_streak = greatest(
           p.longest_streak,
           case when prior_day = new.proof_date - 1 then p.current_streak + 1 else 1 end
         ),
         rank_tier = case
           when greatest(p.longest_streak, case when prior_day = new.proof_date - 1 then p.current_streak + 1 else 1 end) >= 21 then 'Mythic'
           when greatest(p.longest_streak, case when prior_day = new.proof_date - 1 then p.current_streak + 1 else 1 end) >= 14 then 'Relentless'
           when greatest(p.longest_streak, case when prior_day = new.proof_date - 1 then p.current_streak + 1 else 1 end) >= 7 then 'Ironclad'
           else 'Initiate'
         end
   where p.id = new.user_id;

  return new;
end;
$$;

revoke all on function private.apply_proof_progress() from public, anon, authenticated;
drop trigger if exists proof_awards_progress on public.daily_proofs;
create trigger proof_awards_progress
after insert on public.daily_proofs
for each row execute function private.apply_proof_progress();

drop function if exists public.apply_proof_progress();
