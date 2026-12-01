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

## P2: segunda pasada de rendimiento (/coleccion, ficha, /huecos)

Mismo entorno que P1 (copia del repo, `next build` + `next start`, Lighthouse móvil con
simulated throttling, usuario temporal con 5 perfumes). Mediana de 3 ejecuciones, medida de forma
secuencial con la máquina sin otras cargas. Aviso: el `benchmarkIndex` de Lighthouse bajó de
~1250-1500 (base) a ~1050-1200 (medidas finales) entre sesiones, es decir, el equipo estaba más
lento al medir "después" que al medir "antes", así que la comparación favorece a la base.

| Página            | Antes (mediana) | Después (mediana) | JS transferido antes → después |
| ----------------- | --------------- | ----------------- | ------------------------------ |
| `/coleccion`      | 45 (42-48)      | 44 (44-44)        | 615 KB → 561 KB                |
| `/coleccion/[id]` | 49 (46-73)      | 45 (43-47)        | 623 KB → 561 KB                |
| `/huecos`         | 64 (59-67)      | 52 (48-56)        | 569 KB → 550 KB                |

Tras cada paso (medianas intermedias de `/coleccion`, ficha, `/huecos`): textos por pantallas
57 / 73 / 67; diálogos y parseo diferidos, fetchPriority y consultas en paralelo 44 / 46 / 50;
textos de `app/error.tsx` y `global-error.tsx` 43 / 49 / 51; repetición final 44 / 45 / 52. Las
variaciones dentro de una misma configuración (p. ej. 43 a 72 en `/coleccion` sin cambios de
código) son mayores que cualquier efecto de los cambios.

### Cambios

- **Textos por pantallas**: `lib/i18n/es.ts` (30 KB, no 55) se trocea en un fichero por sección
  (`lib/i18n/coleccion.ts`, `ficha.ts`, `huecos.ts`, ...; cada uno exporta `esColeccion`, `esFicha`...).
  `es` sigue existiendo (agrega todas las secciones) para páginas y acciones del servidor y para
  los tests. Los componentes y `lib/` usados desde el cliente importan solo su sección.
  Detalle importante: `app/error.tsx` y `app/global-error.tsx` son componentes de cliente que viajan
  en TODAS las páginas e importaban `es` entero; ahora importan `esEstados`. Comprobado: ningún
  chunk del cliente contiene ya los textos de otras pantallas (p. ej. "Tu colección cubre").
- **Diálogos bajo demanda**: el botón disparador se renderiza desde el servidor como botón normal
  y el diálogo (Radix) se carga con `next/dynamic` (`ssr: false`) en el primer clic, precargándolo al
  pasar el ratón o enfocar. `useLazyDialog` (`components/ui/lazy-dialog.ts`) mantiene `aria-haspopup`,
  `aria-expanded` y devuelve el foco al botón al cerrar, como `DialogTrigger`. Aplicado a la hoja de
  filtros (`FiltersDialog`, `FilterFields`), "Cambiar imagen" (`ChangeImageDialogContent`, que arrastra
  `ImagePicker`) y "Eliminar" (`DeleteDialogContent`). Los diálogos de otras pantallas no se tocan.
- **FragranceForm sin Zod en el cliente**: se quita `parseFragranceForm` del cliente, igual que en
  `CollectionItemForm`; valida el servidor (las acciones ya lo hacían) y devuelve los errores por campo.
  Se pierde solo la validación previa al envío.
- **LCP**: `FragranceImage` con `priority` ahora también emite `fetchpriority="high"` (antes solo la
  precarga); se quita `animate-enter` del bloque de la ficha que contiene la imagen principal y de la
  sección "cobertura" de `/huecos` (su título es el LCP). Ya no hay animación sobre el LCP; el resto de
  secciones conserva la entrada con fade.
- **Consultas en paralelo**: `loadRecommendationData` (colección + usos) y `loadGapsData` (+ estadísticas
  de uso) lanzan sus consultas a la vez con `Promise.all`; la ficha pide los usos recientes a la vez que
  el perfume (se descarta si no existe). No se paraleliza el `AuthGate` del layout con la página: es la
  defensa en profundidad y no se debilita. Lo demás es secuencial por dependencia real (la URL firmada
  necesita la ruta de la imagen).

### Por qué sigue por debajo de 90

El código propio del cliente en estas páginas ya es pequeño: ~130 KB sin comprimir de ~1,5 MB de
chunks del build, y el resto es React DOM (~230 KB) y el runtime de Next (~135 KB). Con un trace sin
throttling la hidratación de `/coleccion` dura ~120 ms, pero Lighthouse mide una tarea larga de ~1 s
(la traza lleva su propia sobrecarga) y la simulación la multiplica por 4: el LCP simulado (7-8 s)
es FCP (1,5-1,7 s) + esa tarea x4, aunque el LCP real es ~2-3 s. Por eso quitar 50-60 KB de JS apenas
se nota y el resultado depende sobre todo de la carga de la máquina de pruebas (mismo código: 43 a 72).
Las páginas ligeras sin contenido en streaming (login, inicio) sí superan 90. Para ir más allá habría
que reducir el coste de hidratación del runtime (fuera del alcance de la app) o medir en Vercel (CDN y
Brotli) y en un dispositivo real.

> Nota del orquestador: se mantiene `robots: noindex` en `/login` porque la app es privada (un solo usuario). La puntuación SEO de esa página baja por ello, y es intencionado.

## Medición en producción (Vercel, 01/12/2026)

Lighthouse móvil sobre `https://esentzia.vercel.app`, 3 ejecuciones.

| Página | Rendimiento | Accesibilidad | Buenas prácticas | SEO | LCP | TBT |
|---|---|---|---|---|---|---|
| `/login` | 93 (91–94) | 100 | 100 | 60 (noindex intencionado) | ~1,2 s | 290–390 ms |

Las páginas privadas (`/coleccion`, ficha, `/huecos`) solo se pueden medir con la sesión del propietario: un usuario temporal no está en `ALLOWED_EMAILS` de producción. Para medirlas, entra en la app desde Chrome y usa DevTools → Lighthouse → Mobile en cada página.
