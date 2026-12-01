-- Esentzia · Enlace público de solo lectura para la lista de deseos (v2, B3).
--
-- Una fila por usuario (user_id unique): crear o regenerar el enlace sustituye el token y
-- deja revoked_at a null; revocarlo fija revoked_at. La página pública /compartido/[token]
-- busca el token con service_role (salta RLS) y solo lee una lista blanca de columnas de
-- wishlist. anon no tiene ningún privilegio sobre esta tabla.
--
-- Decisión: el token se guarda EN CLARO (no su hash). El propietario tiene que poder volver a
-- copiar y compartir el enlace en cualquier momento desde /deseos; con solo el hash, cada copia
-- obligaría a regenerarlo e invalidaría el enlace ya enviado. El riesgo es acotado: la columna
-- solo la lee el propietario (RLS), anon no tiene privilegios, el token tiene 256 bits de
-- entropía (generado en el servidor con crypto.randomBytes) y lo que protege (marca, nombre e
-- imagen de los deseos) es de baja sensibilidad y revocable al instante. Quien pudiera leer esta
-- tabla saltándose RLS leería directamente la wishlist completa, así que el hash no añade una
-- barrera real.

create table public.wishlist_share (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique default auth.uid() references auth.users (id) on delete cascade,
  -- 32 bytes aleatorios en base64url sin relleno = 43 caracteres.
  token text not null unique check (token ~ '^[A-Za-z0-9_-]{43}$'),
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);

comment on table public.wishlist_share is
  'Enlace público de solo lectura a la lista de deseos (uno por usuario). revoked_at no nulo = revocado.';
comment on column public.wishlist_share.token is
  'Token aleatorio de 32 bytes en base64url, generado en el servidor. En claro: el propietario debe poder volver a copiar el enlace.';

-- Privilegios explícitos, como en el resto de tablas: nada para anon.
revoke all on table public.wishlist_share from anon, authenticated;
grant select, insert, update, delete on table public.wishlist_share to authenticated;
grant all on table public.wishlist_share to service_role;

alter table public.wishlist_share enable row level security;

create policy wishlist_share_select_propias on public.wishlist_share
  for select to authenticated using ((select auth.uid()) = user_id);

create policy wishlist_share_insert_propias on public.wishlist_share
  for insert to authenticated with check ((select auth.uid()) = user_id);

create policy wishlist_share_update_propias on public.wishlist_share
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy wishlist_share_delete_propias on public.wishlist_share
  for delete to authenticated using ((select auth.uid()) = user_id);
