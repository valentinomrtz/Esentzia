-- Esentzia · Placeholder blur de la imagen (Fase 2, P3)
-- Data URL WebP diminuta (~16 px) generada al subir la imagen.
alter table public.fragrances
  add column imagen_blur text check (char_length(imagen_blur) <= 2000);

alter table public.wishlist
  add column imagen_blur text check (char_length(imagen_blur) <= 2000);
