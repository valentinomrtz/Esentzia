-- Esentzia · Suscripciones Web Push (v2, B4: recordatorio semanal).
-- Una fila por navegador/dispositivo suscrito. El cron semanal las lee con service_role;
-- desde la app, cada usuario solo ve y modifica las suyas (RLS).

create table public.push_subscription (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- URL del servicio de push del navegador (siempre https). Única: un navegador = una fila.
  endpoint text not null unique
    check (char_length(endpoint) between 12 and 2048 and endpoint like 'https://%'),
  -- Claves de cifrado del navegador en base64url (p256dh: 65 bytes ≈ 87 caracteres; auth: 16 ≈ 22).
  p256dh text not null check (char_length(p256dh) between 80 and 100 and p256dh ~ '^[A-Za-z0-9_-]+=*$'),
  auth text not null check (char_length(auth) between 16 and 32 and auth ~ '^[A-Za-z0-9_-]+=*$'),
  created_at timestamptz not null default now(),
  last_sent_at timestamptz,
  failed_count integer not null default 0 check (failed_count >= 0)
);

create index push_subscription_user_idx on public.push_subscription (user_id);

-- Privilegios explícitos, como en el resto de tablas: nada para anon.
revoke all on table public.push_subscription from anon, authenticated;
grant select, insert, update, delete on table public.push_subscription to authenticated;
grant all on table public.push_subscription to service_role;

alter table public.push_subscription enable row level security;

create policy push_subscription_select_propias on public.push_subscription
  for select to authenticated using ((select auth.uid()) = user_id);

create policy push_subscription_insert_propias on public.push_subscription
  for insert to authenticated with check ((select auth.uid()) = user_id);

create policy push_subscription_update_propias on public.push_subscription
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy push_subscription_delete_propias on public.push_subscription
  for delete to authenticated using ((select auth.uid()) = user_id);
