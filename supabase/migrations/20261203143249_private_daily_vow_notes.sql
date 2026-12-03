create table if not exists public.daily_vow_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  squad_id uuid references public.squads(id) on delete set null,
  habit_title text not null check (char_length(trim(habit_title)) between 3 and 120),
  body text not null check (char_length(trim(body)) between 1 and 1000),
  proof_date date not null default current_date,
  created_at timestamptz not null default now()
);

create index if not exists daily_vow_notes_user_date_idx
  on public.daily_vow_notes(user_id, proof_date desc, created_at desc);

alter table public.daily_vow_notes enable row level security;
revoke all on public.daily_vow_notes from public, anon;
grant select, insert, update, delete on public.daily_vow_notes to authenticated;

drop policy if exists daily_vow_notes_read_self on public.daily_vow_notes;
create policy daily_vow_notes_read_self on public.daily_vow_notes
for select to authenticated
using (user_id = (select auth.uid()));

drop policy if exists daily_vow_notes_insert_self on public.daily_vow_notes;
create policy daily_vow_notes_insert_self on public.daily_vow_notes
for insert to authenticated
with check (user_id = (select auth.uid()));

drop policy if exists daily_vow_notes_update_self on public.daily_vow_notes;
create policy daily_vow_notes_update_self on public.daily_vow_notes
for update to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

drop policy if exists daily_vow_notes_delete_self on public.daily_vow_notes;
create policy daily_vow_notes_delete_self on public.daily_vow_notes
for delete to authenticated
using (user_id = (select auth.uid()));

notify pgrst, 'reload schema';