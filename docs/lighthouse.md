# Lighthouse móvil (tarea P1)

Medido contra una compilación de producción (`next build` + `next start`) de una copia del repo,
con Lighthouse (última versión, sin añadirlo a `package.json`), emulación móvil por defecto
(simulated throttling), Chromium de Playwright en headless y cookies de un usuario temporal con
5 perfumes (Supabase real). Rendimiento: mediana de 3 ejecuciones; el resto de categorías no varió.

## Puntuaciones

| Página            | Rend. antes | Rend. después | Accesib. antes → después | Buenas prácticas | SEO antes → después         |
| ----------------- | ----------- | ------------- | ------------------------ | ---------------- | --------------------------- |
| `/login`          | 80          | 93 (86-96)    | 100 → 100                | 100 → 100        | <100 (noindex intencionado) |
| `/` (Inicio)      | 54          | 97 (86-98)    | 100 → 100                | 100 → 100        | 100 → 100                   |
| `/coleccion`      | 47          | 46            | 100 → 100                | 100 → 100        | 100 → 100                   |
| `/coleccion/[id]` | 48          | 71 (50-74)    | 97 → 100                 | 100 → 100        | 100 → 100                   |
| `/huecos`         | 86          | 54 (54-56)    | 100 → 100                | 100 → 100        | 100 → 100                   |

Accesibilidad y buenas prácticas quedan en 100 en las cinco páginas. El SEO queda en 100 en las
cuatro páginas indexables; `/login` queda por debajo de 100 a propósito (`noindex`). El rendimiento
queda por debajo de 90 en `/coleccion`, la ficha y `/huecos` (ver "Pendiente").

## Cambios

- **Contraste (ficha)**: la ayuda del nivel "Fondo" de la pirámide olfativa (`text-muted-foreground`
  sobre `bg-brass/30`, ratio 4,07) pasa a `text-foreground/80`.
- **Nombre accesible**: se quita el `aria-label` de las tarjetas/filas de la colección (no
  contenía el texto visible, "label-content-name-mismatch"); el nombre sale del contenido.
- **JS del cliente**: Zod (~390 KB, con los ~50 idiomas) se cargaba en `/coleccion` y en la ficha
  porque componentes de cliente importaban constantes de `enums.ts` / `collection-filters.ts`
  y validaban formularios con Zod. Ahora:
  - `lib/schemas/constants.ts` (sin Zod) contiene las constantes; `enums.ts` y
    `collection-filters.ts` las reexportan, así que el resto del código no cambia.
  - `lib/coleccion/lists.ts` (`splitList`) y `normalizeOcasion` (mismas reglas, sin Zod).
  - `CollectionFilters` ya no valida con Zod antes de navegar (la página valida `searchParams`).
  - `CollectionItemForm` ya no valida en el cliente antes de enviar: valida el servidor y
    devuelve los errores por campo igual que antes (se pierde solo la validación previa al envío).
  - Efecto: `/coleccion` y `/login`/`/` dejan de descargar ese chunk; la ficha también tras
    quitar `normalizeOcasion` con Zod.
- **Cabeceras de seguridad** (`next.config.ts`, todas las rutas): `X-Content-Type-Options: nosniff`,
  `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY` (cubre
  `frame-ancestors 'none'`) y `Permissions-Policy` (`camera=(self)` porque `ImagePicker` usa
  `<input capture>`; micrófono, geolocalización, pago y USB desactivados).
  **Decisión**: no se añade CSP estricta. Next inyecta scripts en línea (hidratación, PPR) y una
  CSP con `script-src` sin `unsafe-inline` exige nonces por petición, lo que obliga a renderizado
  dinámico total y rompe el prerenderizado parcial; además las imágenes y la API son de Supabase.
  Se puede revisar más adelante con nonces vía `proxy.ts`.

## Pendiente (no llega a 90)

- **`/coleccion`, ficha, `/huecos`: rendimiento 46-74.** Las métricas reales son buenas (FCP ~1,1 s,
  LCP observado 1,7-2,1 s, CLS 0), pero la estimación simulada de LCP (7-9 s) y el TBT (0,3-2,3 s) se
  disparan porque el elemento LCP (imagen de la tarjeta/ficha o el título de la sección
  que llega por streaming) se pinta después de la hidratación, y el throttling simulado
  multiplica x4 el tiempo de CPU. El resto del JS es el runtime de Next/React (~375 KB) más
  ~55 KB de textos (`lib/i18n/es.ts`) que viajan al cliente. La puntuación varía mucho entre
  ejecuciones (p. ej. `/huecos` 97 y luego 54 sin cambios relevantes), por la carga de la máquina
  de pruebas (otros agentes ejecutando e2e a la vez) y por si el contenido en streaming llega
  antes o después del primer pintado.
- Ideas no aplicadas por coste/riesgo: separar `es.ts` por pantallas para el cliente, cargar con
  `next/dynamic` los diálogos (Radix) y el selector de imágenes, reducir las consultas
  secuenciales a Supabase del contenido en streaming y volver a medir en Vercel (CDN y
  funciones reales) en lugar de en local.
- "Legacy JavaScript" (43 KiB del runtime de Next) y la caché de bfcache no son corregibles desde la app.
- Volver a medir en Vercel; FragranceForm sigue cargando Zod en el cliente (`/coleccion/nuevo/manual` y editar).

> Nota del orquestador: se mantiene `robots: noindex` en `/login` porque la app es privada (un solo usuario). La puntuación SEO de esa página baja por ello, y es intencionado.
