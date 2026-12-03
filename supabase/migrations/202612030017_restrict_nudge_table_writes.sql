-- Restrict direct access to nudge writes. All mutations go through scoped RPCs.
revoke insert, update, delete on table public.squad_nudges from authenticated;
grant select on table public.squad_nudges to authenticated;
revoke all on table public.squad_nudges from anon, public;
