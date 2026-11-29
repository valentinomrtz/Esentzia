-- Esentzia · Storage para imágenes de frascos (Fase 1)
-- Bucket privado; cada usuario solo accede a su carpeta {user_id}/...
-- Ruta prevista: {user_id}/{fragrance_id}.webp y {user_id}/{fragrance_id}_thumb.webp

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'fragrance-images',
  'fragrance-images',
  false,
  5242880, -- 5 MB
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "fragrance_images_select_propias"
on storage.objects for select to authenticated
using (
  bucket_id = 'fragrance-images'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy "fragrance_images_insert_propias"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'fragrance-images'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy "fragrance_images_update_propias"
on storage.objects for update to authenticated
using (
  bucket_id = 'fragrance-images'
  and (storage.foldername(name))[1] = (select auth.uid())::text
)
with check (
  bucket_id = 'fragrance-images'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy "fragrance_images_delete_propias"
on storage.objects for delete to authenticated
using (
  bucket_id = 'fragrance-images'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);
