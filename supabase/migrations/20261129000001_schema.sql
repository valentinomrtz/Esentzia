-- Esentzia · Esquema base (Fase 1)
-- Tablas: fragrances, collection_items, usage_log, wishlist, recommendation_history.
-- Todas las filas pertenecen a un usuario (user_id -> auth.users, on delete cascade).
-- La integridad entre usuarios se garantiza con FKs compuestas (id, user_id):
-- una fila hija solo puede apuntar a una fila padre del MISMO usuario.

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------

create type public.concentracion as enum ('edc', 'edt', 'edp', 'parfum', 'extrait', 'otro');
comment on type public.concentracion is
  'Concentración: edc = Eau de Cologne, edt = Eau de Toilette, edp = Eau de Parfum, parfum = Parfum, extrait = Extrait de Parfum, otro = cualquier otra (eau fraîche, aceite, elixir...).';

create type public.fuente as enum ('scento', 'fragella', 'perfume_picks', 'manual');
comment on type public.fuente is 'Origen de los datos del perfume: proveedor externo o alta manual.';

create type public.estacion as enum ('primavera', 'verano', 'otono', 'invierno');
create type public.momento as enum ('dia', 'noche');
create type public.estado_deseo as enum ('deseado', 'comprado', 'descartado');

create type public.imagen_origen as enum ('proveedor', 'subida', 'url');
comment on type public.imagen_origen is
  'Cómo se obtuvo la imagen: proveedor = URL entregada por la API de datos, subida = archivo del usuario, url = URL pegada por el usuario. En todos los casos el archivo final vive en Storage.';

create type public.genero_percibido as enum ('masculino', 'femenino', 'unisex');

-- ---------------------------------------------------------------------------
-- Funciones auxiliares
-- ---------------------------------------------------------------------------

-- Valida un text[]: null permitido; si no, como mucho max_items elementos,
-- cada uno no nulo y con longitud entre 1 y max_len.
create function public.text_array_valid(arr text[], max_items integer, max_len integer)
returns boolean
language sql
immutable
parallel safe
set search_path = ''
as $$
  select arr is null or (
    cardinality(arr) <= max_items
    and not exists (
      select 1 from unnest(arr) as e
      where e is null or char_length(e) = 0 or char_length(e) > max_len
    )
  );
$$;

comment on function public.text_array_valid(text[], integer, integer) is
  'CHECK auxiliar: limita número de elementos y longitud de cada elemento de un text[].';

-- Mantiene actualizado_en en cada UPDATE.
create function public.set_actualizado_en()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.actualizado_en := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- fragrances: ficha normalizada del perfume (cacheada desde proveedor o manual)
-- ---------------------------------------------------------------------------

create table public.fragrances (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  marca text not null check (char_length(btrim(marca)) between 1 and 120),
  nombre text not null check (char_length(btrim(nombre)) between 1 and 160),
  anio smallint check (anio between 1700 and 2100),
  perfumista text check (char_length(perfumista) between 1 and 200),
  familia_olfativa text check (char_length(familia_olfativa) between 1 and 80),
  acordes text[] not null default '{}' check (public.text_array_valid(acordes, 30, 60)),
  notas_salida text[] not null default '{}' check (public.text_array_valid(notas_salida, 40, 80)),
  notas_corazon text[] not null default '{}' check (public.text_array_valid(notas_corazon, 40, 80)),
  notas_fondo text[] not null default '{}' check (public.text_array_valid(notas_fondo, 40, 80)),
  concentracion public.concentracion,
  genero_percibido public.genero_percibido,
  imagen_path text check (char_length(imagen_path) <= 300),
  imagen_thumb_path text check (char_length(imagen_thumb_path) <= 300),
  imagen_origen public.imagen_origen,
  imagen_atribucion text check (char_length(imagen_atribucion) <= 300),
  fuente public.fuente not null default 'manual',
  id_externo text check (char_length(id_externo) between 1 and 200),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  -- Las rutas de Storage siempre cuelgan de la carpeta del propietario.
  constraint fragrances_imagen_path_carpeta check (imagen_path is null or imagen_path like user_id::text || '/%'),
  constraint fragrances_imagen_thumb_path_carpeta check (imagen_thumb_path is null or imagen_thumb_path like user_id::text || '/%'),
  -- Un id externo de un proveedor solo se cachea una vez por usuario (permite upsert).
  constraint fragrances_externo_unico unique (user_id, fuente, id_externo),
  -- Destino de las FKs compuestas que impiden referencias entre usuarios.
  constraint fragrances_id_user_unico unique (id, user_id)
);

comment on table public.fragrances is 'Fichas de perfume normalizadas (desde proveedor o alta manual), propiedad de un usuario.';
comment on column public.fragrances.imagen_path is 'Ruta en el bucket privado fragrance-images: {user_id}/{fragrance_id}.webp';
comment on column public.fragrances.imagen_thumb_path is 'Miniatura de 400 px en el bucket fragrance-images, dentro de {user_id}/';

create index fragrances_user_id_idx on public.fragrances (user_id);

create trigger fragrances_set_actualizado_en
before update on public.fragrances
for each row execute function public.set_actualizado_en();

-- ---------------------------------------------------------------------------
-- collection_items: mis datos sobre cada frasco que tengo
-- ---------------------------------------------------------------------------

create table public.collection_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  fragrance_id uuid not null,
  tamano_ml numeric(6, 1) check (tamano_ml > 0 and tamano_ml <= 5000),
  fecha_compra date check (fecha_compra >= date '1900-01-01'),
  nivel_restante smallint not null default 100 check (nivel_restante between 0 and 100),
  valoracion_personal smallint check (valoracion_personal between 1 and 5),
  nota_personal text check (char_length(nota_personal) <= 2000),
  longevidad_percibida smallint check (longevidad_percibida between 1 and 5),
  proyeccion_percibida smallint check (proyeccion_percibida between 1 and 5),
  etiquetas_estacion public.estacion[] not null default '{}' check (cardinality(etiquetas_estacion) <= 4),
  etiquetas_momento public.momento[] not null default '{}' check (cardinality(etiquetas_momento) <= 2),
  etiquetas_ocasion text[] not null default '{}' check (public.text_array_valid(etiquetas_ocasion, 20, 40)),
  activo boolean not null default true,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  constraint collection_items_fragrance_fk
    foreign key (fragrance_id, user_id) references public.fragrances (id, user_id) on delete cascade,
  constraint collection_items_id_user_unico unique (id, user_id)
);

comment on table public.collection_items is 'Frascos de mi colección: datos personales sobre una ficha de fragrances del mismo usuario.';
comment on column public.collection_items.nivel_restante is 'Porcentaje aproximado que queda en el frasco (0 a 100).';
comment on column public.collection_items.valoracion_personal is 'Valoración personal de 1 (no me gusta) a 5 (favorito).';
comment on column public.collection_items.longevidad_percibida is
  'Escala 1 a 5: 1 = muy corta (<2 h), 2 = corta (2-4 h), 3 = moderada (4-6 h), 4 = larga (6-10 h), 5 = muy larga (>10 h).';
comment on column public.collection_items.proyeccion_percibida is
  'Escala 1 a 5: 1 = íntima (pegada a la piel), 2 = suave, 3 = moderada, 4 = fuerte, 5 = enorme (llena la habitación).';
comment on column public.collection_items.etiquetas_ocasion is
  'Ocasiones en texto libre normalizado (minúsculas, sin espacios extremos), p. ej. trabajo, cita, formal.';
comment on column public.collection_items.activo is 'false = archivado (no se borra de golpe).';

create index collection_items_user_id_idx on public.collection_items (user_id);
create index collection_items_fragrance_idx on public.collection_items (fragrance_id, user_id);

create trigger collection_items_set_actualizado_en
before update on public.collection_items
for each row execute function public.set_actualizado_en();

-- ---------------------------------------------------------------------------
-- usage_log: cada vez que me pongo un perfume
-- ---------------------------------------------------------------------------

create table public.usage_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  collection_item_id uuid not null,
  fecha date not null default current_date check (fecha >= date '1900-01-01'),
  ocasion_texto text check (char_length(ocasion_texto) <= 200),
  valoracion_del_dia smallint check (valoracion_del_dia between 1 and 5),
  nota text check (char_length(nota) <= 1000),
  clima text check (char_length(clima) <= 100),
  creado_en timestamptz not null default now(),
  constraint usage_log_collection_item_fk
    foreign key (collection_item_id, user_id) references public.collection_items (id, user_id) on delete cascade
);

comment on table public.usage_log is 'Registro de usos: qué perfume me puse, cuándo, para qué y cómo fue.';

create index usage_log_user_fecha_idx on public.usage_log (user_id, fecha desc);
create index usage_log_collection_item_idx on public.usage_log (collection_item_id, user_id);

-- ---------------------------------------------------------------------------
-- wishlist: perfumes que quiero (datos propios, independientes de fragrances)
-- ---------------------------------------------------------------------------

create table public.wishlist (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  marca text not null check (char_length(btrim(marca)) between 1 and 120),
  nombre text not null check (char_length(btrim(nombre)) between 1 and 160),
  familia_olfativa text check (char_length(familia_olfativa) between 1 and 80),
  concentracion public.concentracion,
  acordes text[] not null default '{}' check (public.text_array_valid(acordes, 30, 60)),
  notas_salida text[] not null default '{}' check (public.text_array_valid(notas_salida, 40, 80)),
  notas_corazon text[] not null default '{}' check (public.text_array_valid(notas_corazon, 40, 80)),
  notas_fondo text[] not null default '{}' check (public.text_array_valid(notas_fondo, 40, 80)),
  motivo text check (char_length(motivo) <= 1000),
  precio_objetivo numeric(10, 2) check (precio_objetivo >= 0 and precio_objetivo <= 100000),
  estado public.estado_deseo not null default 'deseado',
  fuente public.fuente not null default 'manual',
  id_externo text check (char_length(id_externo) between 1 and 200),
  imagen_path text check (char_length(imagen_path) <= 300),
  imagen_thumb_path text check (char_length(imagen_thumb_path) <= 300),
  imagen_origen public.imagen_origen,
  imagen_atribucion text check (char_length(imagen_atribucion) <= 300),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  constraint wishlist_imagen_path_carpeta check (imagen_path is null or imagen_path like user_id::text || '/%'),
  constraint wishlist_imagen_thumb_path_carpeta check (imagen_thumb_path is null or imagen_thumb_path like user_id::text || '/%')
);

comment on table public.wishlist is 'Lista de deseos. Guarda los datos del perfume para poder pasarlo a la colección con un toque.';
comment on column public.wishlist.precio_objetivo is 'Precio objetivo orientativo en euros (opcional).';
comment on column public.wishlist.motivo is 'Por qué lo quiero, p. ej. qué hueco de la colección cubre.';

create index wishlist_user_estado_idx on public.wishlist (user_id, estado);

create trigger wishlist_set_actualizado_en
before update on public.wishlist
for each row execute function public.set_actualizado_en();

-- ---------------------------------------------------------------------------
-- recommendation_history: cada consulta al recomendador y su respuesta
-- ---------------------------------------------------------------------------

create table public.recommendation_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  prompt text not null check (char_length(btrim(prompt)) between 1 and 2000),
  respuesta_json jsonb not null check (pg_column_size(respuesta_json) <= 65536),
  modelo text check (char_length(modelo) <= 100),
  version_prompt text check (char_length(version_prompt) <= 50),
  creado_en timestamptz not null default now()
);

comment on table public.recommendation_history is 'Historial del recomendador: prompt del usuario y respuesta JSON validada.';
comment on column public.recommendation_history.modelo is 'Modelo de Claude usado (opcional).';
comment on column public.recommendation_history.version_prompt is 'Versión del prompt de sistema usada (opcional).';

create index recommendation_history_user_creado_idx on public.recommendation_history (user_id, creado_en desc);
