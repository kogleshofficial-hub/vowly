-- Final Phase 1 privilege tightening.
drop policy if exists member_join_self on public.squad_members;
drop policy if exists member_update_self on public.squad_members;
revoke insert,update on public.squad_members from authenticated;
grant select on public.squad_members to authenticated;
drop policy if exists squad_insert_owner on public.squads;
revoke insert,update,delete on public.squads from authenticated;
grant select on public.squads to authenticated;
drop policy if exists vowly_proof_read on storage.objects;
create policy vowly_proof_read on storage.objects for select to authenticated
 using(bucket_id='proof-images' and (storage.foldername(name))[2]=auth.uid()::text);
-- RPCs are the only path for squad creation/joining; they enforce one active squad and capacity atomically.
