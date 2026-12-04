-- Add covering indexes for foreign keys identified by Supabase Performance Advisor.
-- These indexes improve joins and delete/update checks without changing row data.

create index if not exists proof_comments_user_id_idx
  on public.proof_comments (user_id);

create index if not exists proof_reactions_user_id_idx
  on public.proof_reactions (user_id);

create index if not exists squad_encouragements_sender_id_idx
  on public.squad_encouragements (sender_id);

create index if not exists squad_nudges_sender_id_idx
  on public.squad_nudges (sender_id);

create index if not exists squad_nudges_squad_id_idx
  on public.squad_nudges (squad_id);
