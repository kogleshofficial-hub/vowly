-- Unlock full squad proof originals once the viewer has completed today's vow.
create or replace function private.can_read_proof_image(
  p_image_path text,
  p_user_id uuid
) returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, auth, storage
as $$
  select
    p_user_id is not null
    and (
      (storage.foldername(p_image_path))[2] = p_user_id::text
      or exists (
        select 1
        from public.daily_proofs target
        where target.image_url = p_image_path
          and (
            target.is_public = true
            or (
              private.is_active_member(target.squad_id, p_user_id)
              and exists (
                select 1
                from public.daily_proofs viewer_proof
                where viewer_proof.squad_id = target.squad_id
                  and viewer_proof.proof_date = current_date
                  and viewer_proof.user_id = p_user_id
              )
            )
          )
      )
      or exists (
        select 1
        from public.daily_proofs target
        where target.preview_image_url = p_image_path
          and private.is_active_member(target.squad_id, p_user_id)
      )
    );
$$;

notify pgrst, 'reload schema';
