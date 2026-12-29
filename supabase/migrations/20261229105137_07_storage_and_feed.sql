-- ============ STORAGE ============
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('bench-photos', 'bench-photos', true, 8388608, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update
  set public = true,
      file_size_limit = 8388608,
      allowed_mime_types = array['image/jpeg','image/png','image/webp'];

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update
  set public = true,
      file_size_limit = 2097152,
      allowed_mime_types = array['image/jpeg','image/png','image/webp'];

drop policy if exists "bench_photos_public_read" on storage.objects;
create policy "bench_photos_public_read" on storage.objects
  for select using (bucket_id in ('bench-photos', 'avatars'));

drop policy if exists "bench_photos_own_insert" on storage.objects;
create policy "bench_photos_own_insert" on storage.objects
  for insert to authenticated
  with check (
    bucket_id in ('bench-photos', 'avatars')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "bench_photos_own_update" on storage.objects;
create policy "bench_photos_own_update" on storage.objects
  for update to authenticated
  using (
    bucket_id in ('bench-photos', 'avatars')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "bench_photos_own_delete" on storage.objects;
create policy "bench_photos_own_delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id in ('bench-photos', 'avatars')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- ============ FEED VIEW ============
create or replace view public.photo_feed
with (security_invoker = true) as
select
  ph.id,
  ph.bench_id,
  ph.user_id,
  ph.back_url,
  ph.front_url,
  ph.caption,
  ph.is_dual,
  ph.like_count,
  ph.created_at,
  p.username,
  p.display_name,
  p.avatar_url,
  b.name as bench_name,
  b.lat,
  b.lng,
  b.region,
  b.avg_rating,
  b.is_secret,
  b.secret_title
from public.bench_photos ph
join public.profiles p on p.id = ph.user_id
join public.benches b on b.id = ph.bench_id;

grant select on public.photo_feed to anon, authenticated;
