-- The proof RPC awards 50 XP for a normal check-in and 75 XP for a comeback.
-- Keep the table constraint aligned with both supported awards.
alter table public.daily_proofs
  drop constraint if exists daily_proofs_xp_earned_check;

alter table public.daily_proofs
  add constraint daily_proofs_xp_earned_check
  check (xp_earned >= 0 and xp_earned <= 75);

comment on constraint daily_proofs_xp_earned_check on public.daily_proofs
  is 'Allows the standard 50 XP proof award and the 75 XP comeback proof award.';
