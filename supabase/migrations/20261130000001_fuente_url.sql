-- Esentzia · Enlace a la ficha del proveedor (Fase 2)
-- url_fuente: página pública del perfume en el proveedor de datos (p. ej. scento.com),
-- para la atribución que exige la fuente y el enlace "ver en ...". Solo https, ≤ 500.
-- No es una imagen ni se usa para hotlinking: es un enlace de texto.

alter table public.fragrances
  add column url_fuente text
  constraint fragrances_url_fuente_valida check (
    url_fuente is null
    or (char_length(url_fuente) <= 500 and url_fuente ~ '^https://[^[:space:]]+$')
  );

comment on column public.fragrances.url_fuente is
  'Enlace https a la ficha del perfume en el proveedor (atribución). Null en altas manuales.';

alter table public.wishlist
  add column url_fuente text
  constraint wishlist_url_fuente_valida check (
    url_fuente is null
    or (char_length(url_fuente) <= 500 and url_fuente ~ '^https://[^[:space:]]+$')
  );

comment on column public.wishlist.url_fuente is
  'Enlace https a la ficha del perfume en el proveedor (atribución). Null en altas manuales.';
