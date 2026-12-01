-- Esentzia · Atribución enlazada de la imagen (v2, tarea B1)
-- Las fotos propuestas de Open Beauty Facts (CC BY-SA 3.0) y Openverse (CC0, PDM, CC BY y
-- CC BY-SA) exigen mostrar autor y licencia con enlace. `imagen_atribucion` (texto, ya existe)
-- guarda «Foto: autor, licencia, fuente»; estas columnas guardan los enlaces:
--   imagen_fuente_url:   página de origen (ficha del producto en OBF, archivo en Commons, Flickr).
--   imagen_licencia_url: texto de la licencia (creativecommons.org).
-- Solo https y ≤ 500 caracteres (mismo criterio que url_fuente). Las RLS existentes de
-- fragrances y wishlist (por user_id) cubren las columnas nuevas: no hacen falta políticas.

alter table public.fragrances
  add column imagen_fuente_url text
    constraint fragrances_imagen_fuente_url_valida check (
      imagen_fuente_url is null
      or (char_length(imagen_fuente_url) <= 500 and imagen_fuente_url ~ '^https://[^[:space:]]+$')
    ),
  add column imagen_licencia_url text
    constraint fragrances_imagen_licencia_url_valida check (
      imagen_licencia_url is null
      or (char_length(imagen_licencia_url) <= 500 and imagen_licencia_url ~ '^https://[^[:space:]]+$')
    );

comment on column public.fragrances.imagen_fuente_url is
  'Página de origen de la imagen propuesta (atribución). Null en subidas propias.';
comment on column public.fragrances.imagen_licencia_url is
  'Enlace https a la licencia de la imagen (atribución). Null en subidas propias.';

alter table public.wishlist
  add column imagen_fuente_url text
    constraint wishlist_imagen_fuente_url_valida check (
      imagen_fuente_url is null
      or (char_length(imagen_fuente_url) <= 500 and imagen_fuente_url ~ '^https://[^[:space:]]+$')
    ),
  add column imagen_licencia_url text
    constraint wishlist_imagen_licencia_url_valida check (
      imagen_licencia_url is null
      or (char_length(imagen_licencia_url) <= 500 and imagen_licencia_url ~ '^https://[^[:space:]]+$')
    );

comment on column public.wishlist.imagen_fuente_url is
  'Página de origen de la imagen propuesta (atribución). Null en subidas propias.';
comment on column public.wishlist.imagen_licencia_url is
  'Enlace https a la licencia de la imagen (atribución). Null en subidas propias.';
