-- Force all buddy message writes through validated, recipient-scoped RPC functions.
revoke update on table public.buddy_pings from authenticated;
revoke update (read_at, reply_text) on table public.buddy_pings from authenticated;
revoke insert on table public.buddy_pings from authenticated;

drop policy if exists "Only recipients can update private buddy pings" on public.buddy_pings;
drop policy if exists "Recipients can reply to private buddy pings" on public.buddy_pings;
create policy "Recipients can reply to private buddy pings"
on public.buddy_pings
for update to authenticated
using ((select auth.uid()) = recipient_id)
with check ((select auth.uid()) = recipient_id);

notify pgrst, 'reload schema';
