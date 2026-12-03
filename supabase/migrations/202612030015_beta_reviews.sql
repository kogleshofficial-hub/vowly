-- Early beta review storage and authenticated community feed.
create table if not exists public.beta_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  rating integer not null default 5
    constraint beta_reviews_rating_check check (rating between 1 and 5),
  category text not null default 'Praise'
    constraint beta_reviews_category_check check (category in ('Praise', 'Bug Report', 'Feature Idea')),
  message text not null
    constraint beta_reviews_message_length_check check (char_length(trim(message)) between 1 and 240),
  is_featured boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists beta_reviews_featured_created_at_idx
  on public.beta_reviews (created_at desc) where is_featured is true;
create index if not exists beta_reviews_user_id_idx
  on public.beta_reviews (user_id);

alter table public.beta_reviews enable row level security;

revoke all on table public.beta_reviews from anon, authenticated;
grant select, delete on table public.beta_reviews to authenticated;
grant insert (user_id, rating, category, message) on public.beta_reviews to authenticated;
grant update (rating, category, message) on public.beta_reviews to authenticated;

drop policy if exists beta_reviews_read_featured_or_own on public.beta_reviews;
create policy beta_reviews_read_featured_or_own on public.beta_reviews
for select to authenticated
using (is_featured is true or user_id = (select auth.uid()));

drop policy if exists beta_reviews_insert_own on public.beta_reviews;
create policy beta_reviews_insert_own on public.beta_reviews
for insert to authenticated
with check (user_id = (select auth.uid()));

drop policy if exists beta_reviews_update_own on public.beta_reviews;
create policy beta_reviews_update_own on public.beta_reviews
for update to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

drop policy if exists beta_reviews_delete_own on public.beta_reviews;
create policy beta_reviews_delete_own on public.beta_reviews
for delete to authenticated
using (user_id = (select auth.uid()));

create or replace function private.get_beta_review_feed()
returns table (
  id uuid, user_id uuid, rating integer, category text, message text,
  created_at timestamptz, username text, avatar_url text
)
language plpgsql stable security definer
set search_path = pg_catalog, public, auth
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  return query
  select r.id, r.user_id, r.rating, r.category, r.message, r.created_at,
         p.username, p.avatar_url
  from public.beta_reviews r
  join public.profiles p on p.id = r.user_id
  where r.is_featured is true
  order by r.created_at desc
  limit 5;
end;
$$;

revoke all on function private.get_beta_review_feed() from public, anon;
grant execute on function private.get_beta_review_feed() to authenticated;
grant usage on schema private to authenticated;

create or replace function public.get_beta_review_feed()
returns table (
  id uuid, user_id uuid, rating integer, category text, message text,
  created_at timestamptz, username text, avatar_url text
)
language sql stable security invoker
set search_path = pg_catalog, public
as $$ select * from private.get_beta_review_feed(); $$;

revoke all on function public.get_beta_review_feed() from public, anon;
grant execute on function public.get_beta_review_feed() to authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'beta_reviews'
    ) then
    alter publication supabase_realtime add table public.beta_reviews;
  end if;
end;
$$;

notify pgrst, 'reload schema';
