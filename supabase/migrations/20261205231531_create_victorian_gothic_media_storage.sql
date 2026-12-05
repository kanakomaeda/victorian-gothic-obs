insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'overlay-media',
  'overlay-media',
  true,
  52428800,
  array['video/mp4', 'video/webm', 'video/ogg']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Only designated owner can upload overlay media" on storage.objects;
create policy "Only designated owner can upload overlay media"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'overlay-media'
  and lower(coalesce((select auth.jwt() ->> 'email'), '')) = 'kanak0.ma3da@gmail.com'
);

drop policy if exists "Only designated owner can delete overlay media" on storage.objects;
create policy "Only designated owner can delete overlay media"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'overlay-media'
  and lower(coalesce((select auth.jwt() ->> 'email'), '')) = 'kanak0.ma3da@gmail.com'
);
