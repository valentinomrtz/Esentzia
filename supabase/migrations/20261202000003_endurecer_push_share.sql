-- Esentzia · Endurecimiento de push_subscription y wishlist_share (revisión R3).
--
-- 1) push_subscription.endpoint: el servidor hace POST a esa URL, así que solo se admiten los
--    servicios de push de los navegadores (misma lista que PUSH_HOSTS en lib/push/schema.ts y
--    misma forma que PUSH_ENDPOINT_REGEX): https, host exacto o subdominio, sin puerto ni
--    credenciales, y ruta sin espacios, caracteres de control ni barras invertidas.
--    sendPush vuelve a validarlo antes de cada envío (defensa en profundidad).
--
-- 2) wishlist_share: el token solo lo genera el servidor de BD. `authenticated` pierde insert,
--    update y delete; conserva select de su fila (RLS). Crear/regenerar y revocar pasan por dos
--    funciones `security definer` con search_path vacío que actúan solo sobre la fila de
--    auth.uid(). Se eligen funciones frente al cliente de servicio porque es lo más simple y
--    lo más seguro: no hace falta la clave de servicio en el flujo normal de la app, la
--    comprobación del usuario la hace Postgres (auth.uid(), no un parámetro) y el token sale de
--    gen_random_bytes sin pasar nunca por el cliente. Al no haber update directo, un usuario
--    no puede escribir un token a mano ni reactivar uno revocado (poner revoked_at a null):
--    regenerar siempre crea un token NUEVO.

-- 1 · push_subscription ---------------------------------------------------------------------

-- Filas que no cumplirían el nuevo CHECK: se borran (el navegador volverá a suscribirse).
delete from public.push_subscription
where endpoint !~* '^https://([a-z0-9-]+\.)*(fcm\.googleapis\.com|android\.googleapis\.com|updates\.push\.services\.mozilla\.com|push\.services\.mozilla\.com|notify\.windows\.com|push\.apple\.com)([/?#][^[:space:][:cntrl:]\\]*)?$';

alter table public.push_subscription
  add constraint push_subscription_endpoint_host check (
    endpoint ~* '^https://([a-z0-9-]+\.)*(fcm\.googleapis\.com|android\.googleapis\.com|updates\.push\.services\.mozilla\.com|push\.services\.mozilla\.com|notify\.windows\.com|push\.apple\.com)([/?#][^[:space:][:cntrl:]\\]*)?$'
  );

-- 2 · wishlist_share --------------------------------------------------------------------------

revoke insert, update, delete on table public.wishlist_share from authenticated;
drop policy if exists wishlist_share_insert_propias on public.wishlist_share;
drop policy if exists wishlist_share_update_propias on public.wishlist_share;
drop policy if exists wishlist_share_delete_propias on public.wishlist_share;
-- Se mantiene: grant select + política wishlist_share_select_propias.

comment on column public.wishlist_share.token is
  'Token aleatorio de 32 bytes en base64url, generado por rotate_wishlist_share() (gen_random_bytes). En claro: el propietario debe poder volver a copiar el enlace.';

-- Crea el enlace o lo sustituye por un token NUEVO (el anterior deja de funcionar al instante).
create or replace function public.rotate_wishlist_share()
returns table (token text, created_at timestamptz, revoked_at timestamptz)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  uid uuid := auth.uid();
  nuevo text;
begin
  if uid is null then
    raise exception 'Sin sesión' using errcode = '42501';
  end if;
  -- 32 bytes → base64 (44 caracteres con un '=') → base64url sin relleno (43).
  nuevo := rtrim(
    translate(encode(extensions.gen_random_bytes(32), 'base64'), E'+/\n', '-_'),
    '='
  );
  return query
    insert into public.wishlist_share as s (user_id, token, created_at, revoked_at)
    values (uid, nuevo, now(), null)
    on conflict (user_id) do update
      set token = excluded.token, created_at = excluded.created_at, revoked_at = null
    returning s.token, s.created_at, s.revoked_at;
end;
$$;

-- Revoca el enlace activo del usuario (idempotente).
create or replace function public.revoke_wishlist_share()
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'Sin sesión' using errcode = '42501';
  end if;
  update public.wishlist_share
    set revoked_at = now()
    where user_id = uid and revoked_at is null;
end;
$$;

revoke all on function public.rotate_wishlist_share() from public, anon;
revoke all on function public.revoke_wishlist_share() from public, anon;
grant execute on function public.rotate_wishlist_share() to authenticated;
grant execute on function public.revoke_wishlist_share() to authenticated;
