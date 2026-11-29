-- Esentzia · Row Level Security y privilegios (Fase 1)
-- Cada usuario autenticado solo puede leer y modificar sus propias filas.
-- anon no tiene acceso a ninguna tabla.

-- Privilegios explícitos (no dependemos de los default privileges del proyecto).
revoke all on table
  public.fragrances,
  public.collection_items,
  public.usage_log,
  public.wishlist,
  public.recommendation_history
from anon, authenticated;

grant select, insert, update, delete on table
  public.fragrances,
  public.collection_items,
  public.usage_log,
  public.wishlist,
  public.recommendation_history
to authenticated;

grant all on table
  public.fragrances,
  public.collection_items,
  public.usage_log,
  public.wishlist,
  public.recommendation_history
to service_role;

-- Las funciones auxiliares no deben ser invocables vía RPC por anon.
revoke execute on function public.set_actualizado_en() from public, anon, authenticated;
revoke execute on function public.text_array_valid(text[], integer, integer) from public, anon;
grant execute on function public.text_array_valid(text[], integer, integer) to authenticated, service_role;

-- RLS + 4 políticas (select/insert/update/delete) por tabla, todas con la misma regla:
-- (select auth.uid()) = user_id  (el subselect permite a Postgres evaluarlo una vez por consulta).
do $$
declare
  t text;
begin
  foreach t in array array['fragrances', 'collection_items', 'usage_log', 'wishlist', 'recommendation_history']
  loop
    execute format('alter table public.%I enable row level security', t);

    execute format(
      'create policy %I on public.%I for select to authenticated using ((select auth.uid()) = user_id)',
      t || '_select_propias', t);

    execute format(
      'create policy %I on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)',
      t || '_insert_propias', t);

    execute format(
      'create policy %I on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)',
      t || '_update_propias', t);

    execute format(
      'create policy %I on public.%I for delete to authenticated using ((select auth.uid()) = user_id)',
      t || '_delete_propias', t);
  end loop;
end;
$$;
