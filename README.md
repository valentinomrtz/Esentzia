<div align="center">

# 🧴 Esentzia

### Tu colección de perfumes, con criterio propio.

**Dile a Esentzia a dónde vas. Ella sabe qué ponerte.**

![Next.js](https://img.shields.io/badge/Next.js-000000?logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?logo=supabase&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?logo=tailwindcss&logoColor=white)
![IA](https://img.shields.io/badge/IA-reglas_%7C_Gemini_%7C_Claude-D97757)
![PWA](https://img.shields.io/badge/PWA-instalable-5A0FC8?logo=pwa&logoColor=white)
![Estado](https://img.shields.io/badge/estado-en_desarrollo-C9A24B)

</div>

---

## ✨ La idea

Abres el cajón. Tienes diez perfumes. Hay una cena importante, un día de calor o una cita informal en una terraza… y acabas poniéndote siempre el mismo.

**Esentzia** convierte tu colección en un asistente personal. No te propone perfumes al azar: te ayuda a elegir bien entre **los que ya tienes**, te explica por qué, y te dice qué te falta para que tu colección cubra todas las ocasiones de tu vida.

Escribes la situación con tus palabras. Esentzia hace el resto.

> _"Cena formal en otoño, noche fresca."_
> _"Cita informal en una terraza, en mayo, de noche."_
> _"Reunión importante, mucho calor."_

---

## 🎯 Por qué es diferente

| Una app de perfumes normal                             | Esentzia                                                       |
| ------------------------------------------------------ | -------------------------------------------------------------- |
| Te enseña un catálogo enorme de perfumes que no tienes | Trabaja solo con **tu** colección                              |
| Reseñas de desconocidos                                | Tus valoraciones, tus notas y lo que **de verdad** te funcionó |
| Recomendaciones genéricas                              | Recomendaciones por **ocasión, estación y momento del día**    |
| Se queda en descubrir y comprar                        | Te ayuda a **elegir mejor** y a comprar solo lo que te falta   |
| Olvida lo que te pusiste                               | **Aprende** de tu historial de usos                            |

---

## 🔮 Cómo funciona

```mermaid
flowchart LR
    A[🧴 Registras tu perfume] --> B[📚 Esentzia trae notas, acordes y familia]
    B --> C[🖼️ Guardas imagen, valoración y notas personales]
    C --> D[💬 Describes la ocasión]
    D --> E[✨ Recomendación con justificación]
    E --> F[📅 Registras lo que te pusiste]
    F --> G[🧠 Esentzia aprende de ti]
    G --> D
```

1. **Registra.** Busca un perfume por nombre y Esentzia trae su marca, sus notas de salida, corazón y fondo, y su familia olfativa. Si no existe, lo creas a mano. Añade la foto del frasco, tu valoración y tus notas.
2. **Pregunta.** Escribe la situación en lenguaje natural.
3. **Elige.** Recibe de dos a cuatro opciones de tu propia colección, cada una con su justificación basada en notas, acordes y en lo que tú mismo opinas de ese perfume. Y siempre una elección destacada.
4. **Aprende.** Anota qué te pusiste y cómo fue. Con el tiempo, las recomendaciones se afinan.

---

## 🌟 Funciones

### 🗂️ Tu colección, bonita y ordenada

Vista en cuadrícula o en lista, con la imagen de cada frasco. Filtra por familia olfativa, estación, ocasión o valoración. Edita, archiva y lleva el control de cuánto te queda en cada frasco.

### 🔬 Ficha de cada perfume

Pirámide olfativa visual (salida, corazón, fondo), acordes, concentración y tus datos personales: longevidad percibida, proyección, etiquetas de estación, momento del día y ocasión.

### 🎩 El recomendador por ocasión

El corazón de Esentzia. Combina los datos objetivos del perfume con **tus impresiones personales** y tu historial, y te dice cuál ponerte y por qué. Si nada de tu colección encaja, te lo dice con honestidad en lugar de forzar una respuesta.

### 📅 Historial de usos

Registra en segundos qué te pusiste, en qué ocasión y qué tal fue. Ese historial alimenta las recomendaciones y te enseña lo que de verdad funciona.

### 🧭 Análisis de huecos

Esentzia revisa las familias de tu colección y detecta lo que falta. Primero te sugiere **qué familia** te hace falta y por qué, usando tus propias ocasiones. Después te propone **perfumes concretos** dentro de esa familia, con filtros de presupuesto, diseñador o nicho e intensidad.

### 🛍️ De la sugerencia a la compra

Cada perfume sugerido lleva botones que abren una búsqueda ya montada en tiendas como Amazon, Notino o Sephora, para comparar precios de un vistazo. Y una lista de deseos para guardar los candidatos.

### 📱 Una app en tu bolsillo

Es una **PWA**: la abres desde el navegador del móvil, la añades a la pantalla de inicio y se comporta como una app nativa, con tu colección disponible incluso sin conexión.

---

## 💬 Un ejemplo

> **Tú:** _Cena formal en otoño, noche fresca._
>
> **Esentzia:**
> **1. Tu amaderado de fondo cálido** · _Encaje: muy alto_
> Sus notas de madera y resina funcionan con el frío y aguantan toda la noche. Además, tú mismo lo valoraste con un 5 y anotaste que "da seriedad sin pesar".
>
> **2. Tu oriental especiado** · _Encaje: alto_
> Perfecto para otoño, aunque cuidado: lo marcaste como potente, así que conviene usar pocos pulverizadores en un espacio cerrado.
>
> **Mi elección:** el primero. Es el que mejor te ha funcionado en cenas parecidas.

_Ejemplo ilustrativo del formato de las respuestas._

---

## 🧱 Hecho con

- **Next.js** (App Router) y **TypeScript** estricto
- **Tailwind CSS** y **shadcn/ui**, con un diseño sobrio y elegante pensado para el móvil
- **Supabase**: base de datos Postgres, autenticación por enlace mágico, almacenamiento de imágenes y seguridad a nivel de fila
- **IA opcional** para las recomendaciones y los huecos: por defecto, reglas sin IA; con **Gemini** (gratis) o **Claude** (de pago), siempre llamados desde el servidor
- **Zod** para validar todo lo que entra y todo lo que devuelve la IA
- **Vercel** para el despliegue

---

## 🔒 Principios

- **Tus datos son tuyos.** Cada fila pertenece a un usuario y solo ese usuario puede leerla, gracias a la seguridad a nivel de fila de Supabase.
- **Ninguna clave en el navegador.** Las claves de la IA y de los proveedores viven solo en el servidor.
- **Datos obtenidos de forma legítima.** Las notas y las imágenes vienen de APIs permitidas o las subes tú. Esentzia no hace scraping de sitios que lo prohíben.
- **Honestidad ante todo.** Si tu colección no tiene nada adecuado para una ocasión, la app te lo dirá y te sugerirá qué te falta.
- **Uso personal.** Es una aplicación de usuario único: solo entran los correos listados en `ALLOWED_EMAILS`.

---

## 🗺️ Estado del proyecto

Esentzia está **en desarrollo activo**. Hoja de ruta:

- [x] **Fase 1: Base.** Proyecto, sistema de diseño, base de datos con seguridad y acceso
- [x] **Fase 2: Colección.** Búsqueda, alta de perfumes, imágenes y vista de colección
- [x] **Fase 3: Recomendador.** Recomendaciones por ocasión, por reglas o con IA
- [x] **Fase 4: Uso y deseos.** Historial de usos y lista de deseos con botones de compra
- [x] **Fase 5: Huecos.** Análisis de familias y sugerencias de perfumes concretos
- [ ] **Fase 6: Pulido.** Instalación como PWA, modo sin conexión, estadísticas y rendimiento (despliegue en Vercel y Lighthouse pendientes)

## Requisitos

- Node.js 22 o superior.
- Una cuenta de Supabase con un proyecto creado.

## Instalación

```bash
npm install
npx playwright install chromium
```

## Variables de entorno

Copia `.env.example` a `.env.local` y rellena los valores. Cada variable está documentada en ese archivo. `.env.local` nunca se sube al repositorio. Las claves de servidor (`SUPABASE_SERVICE_ROLE_KEY`, `ANTHROPIC_API_KEY`) no deben tener prefijo `NEXT_PUBLIC_`.

## Supabase

1. En Supabase, Auth → URL Configuration, añade la redirect URL `http://localhost:3000/auth/callback` (y la de producción cuando despliegues).
2. Aplica las migraciones de `supabase/migrations/`:
   ```bash
   npm run db:push -- --yes
   npm run db:list
   ```
   `db:list` muestra qué migraciones están aplicadas en el proyecto remoto.
3. Tras cambiar el esquema, regenera los tipos (escribe y formatea `lib/types/database.ts`; funciona en PowerShell y en Bash):
   ```bash
   npm run db:types
   ```

Los scripts `db:*` se conectan a través del **Session pooler** de Supabase (ver `scripts/supabase-db.mjs`). La conexión directa `db.<ref>.supabase.co` solo funciona por IPv6, y muchas redes domésticas y de oficina no lo soportan.

**Seguridad:** tras tu primer login, desactiva las altas en Supabase (Authentication → Sign In / Providers → desactiva "Allow new users to sign up"). Así nadie más puede crear una cuenta, aunque conozca la URL de la app.

## Datos de ejemplo (seed)

```bash
npm run seed
```

Inserta 4 perfumes y su colección para el usuario indicado por `SEED_USER_EMAIL` (o el primero de `ALLOWED_EMAILS`). El usuario debe existir: entra una vez en la app con tu enlace mágico antes de ejecutarlo. El script es idempotente: los perfumes que ya existan se omiten.

## Proveedores de datos

Los datos de los perfumes (marca, nombre, notas, acordes, familia) se buscan en proveedores externos. Las imágenes nunca vienen de un proveedor (ver [Imágenes](#imágenes)).

- **Scento (por defecto).** Gratis y sin clave. Ver https://www.scento.com/developers/perfume-api. Tiene unos 1.600 perfumes y no incluye imágenes. Su búsqueda solo devuelve nombre, casa y familia (sin año ni notas), así que los resultados muestran esos datos; la pirámide completa aparece al elegir el perfume. Cada ficha importada muestra la atribución «Scento Perfume API, scento.com», igual que la página `/creditos`.
- **Fragella (respaldo opcional y gratuito, con límite).** Requiere `FRAGELLA_API_KEY`. El plan gratuito permite 20 peticiones al mes. Si la clave está definida, la app ofrece «Buscar también en Fragella» cuando Scento no encuentra un perfume. Solo se usan sus datos: sus términos no permiten re-alojar imágenes, así que nunca se guardan. La app lleva la cuenta de la cuota del mes y avisa cuando quedan 3 peticiones o menos.
- **Perfume Picks: descartado.** No tiene API REST, solo un servidor MCP, así que no encaja en la app.
- **Alta manual: siempre disponible.** Si ningún proveedor encuentra el perfume, puedes darlo de alta a mano.

**Cómo cambiar de proveedor.** Por defecto `FRAGRANCE_PROVIDER` vale `scento`. Con `FRAGRANCE_PROVIDER=fragella` Fragella pasa a ser el proveedor principal, y entonces no hay respaldo. Las notas y los acordes se traducen al español al guardar la ficha, usando el diccionario de `lib/providers/i18n/notes-es.ts`. Lo que no está en el diccionario se guarda tal cual.

## Recomendador sin IA

El recomendador funciona por defecto **sin IA, sin red y sin coste**. Interpreta tu texto en español (estación o mes, momento del día, ocasión, clima, intensidad deseada) y puntúa cada perfume activo de 0 a 100 con pesos fijos: tus etiquetas de estación, momento y ocasión (35), la afinidad de su familia olfativa con el contexto (25), proyección y longevidad frente a la intensidad pedida (10), tu valoración (15) y tu historial de usos (15), con pequeños ajustes si lo usaste hace poco o queda poco en el frasco. Las explicaciones se redactan con plantillas. El código está en `lib/recomendador-reglas/` (diccionarios y tabla de afinidad ampliables a mano) y la interfaz marca estas respuestas con "Sin IA · por reglas".

Con un proveedor de IA configurado (ver [Proveedores de IA](#proveedores-de-ia)), si la API falla (límite, sobrecarga, tiempo de espera, etc.) se recurre a las reglas y se indica en el comentario general. Las consultas por reglas se guardan en el historial con `modelo = "reglas"` y `version_prompt = "reglas.v1"`.

## Proveedores de IA

`AI_PROVIDER` elige quién responde al recomendador y a las sugerencias de huecos. Ninguna clave llega al cliente.

- **`reglas` (por defecto).** Sin IA, sin red y sin coste. Si no hay clave del proveedor elegido, también se usan las reglas. Las sugerencias de huecos también tienen respaldo por reglas: eligen perfumes de un catálogo verificado en Scento (`lib/ai/gaps/catalogo.ts`) y la app lo indica.
- **`gemini` (gratis).** Crea una clave en https://aistudio.google.com/apikey y define `AI_PROVIDER=gemini` y `GEMINI_API_KEY`. Modelo por defecto `gemini-3.5-flash-lite` (cambiable con `GEMINI_MODEL`; `gemini-3.8-flash` es más potente pero en noviembre de 2026 devolvía a menudo 503 por saturación). Usa la Interactions API con salida JSON estructurada mediante `fetch` (sin dependencias; ver la cabecera de `lib/ai/llm/gemini.ts`). Límites propios de la app: 20 consultas cada 10 minutos y 200 al día. Privacidad: en el plan gratuito Google puede usar lo que envías para mejorar sus productos, salvo en el EEE, Suiza y Reino Unido, donde se aplican los términos de los servicios de pago (https://aistudio.google.com/docs/terms). No pongas datos sensibles en las consultas.
- **`claude` (de pago).** Requiere `ANTHROPIC_API_KEY` (modelo con `ANTHROPIC_MODEL`). Si no defines `AI_PROVIDER` pero sí `ANTHROPIC_API_KEY`, se usa Claude como antes. Límites de la app: 10 consultas cada 10 minutos y 50 al día.

**Respaldo.** Si la IA falla (red, cuota, clave, tiempo agotado), rechaza responder, corta la respuesta o devuelve dos veces una salida inválida, el recomendador responde con las reglas y lo indica en el comentario. Las reglas nunca eligen un frasco vacío si hay alternativas.

En el historial, el motor se deduce del modelo guardado (`gemini-…` muestra «Gemini»; `reglas` muestra «Sin IA · por reglas»). El texto del usuario siempre se envía como dato delimitado, nunca como instrucciones.

## Imágenes

- Puedes subir una foto desde el móvil (cámara o galería) o pegar la URL de una imagen.
- El botón «Buscar imagen» abre una búsqueda de imágenes con la marca y el nombre del perfume. Las plantillas de búsqueda están en `lib/config/image-search.ts`.
- El servidor valida el archivo por sus bytes mágicos (solo JPG, PNG o WebP, máximo 5 MB). En el móvil, las fotos grandes se reducen antes de subirlas (lado máximo de 2000 px), porque Vercel limita el cuerpo de las peticiones a 4,5 MB. Después recorta un cuadrado centrado, genera una versión de 1200 px, una miniatura de 400 px en WebP y un blur para la carga.
- El bucket de Storage es privado. Las imágenes se sirven con URLs firmadas que caducan a la hora.
- Al importar desde una URL hay protección SSRF: solo `https`, sin direcciones IP privadas, DNS fijado a la dirección validada, máximo 3 redirecciones y 10 s de tiempo límite.

### Fotos propuestas (Open Beauty Facts y Openverse)

- En el paso de imagen del alta (con proveedor o manual) se buscan fotos del frasco al cargar, si la ficha aún no tiene imagen. En «Cambiar imagen» de la ficha se buscan al pulsar «Buscar foto». Nunca se busca mientras se escribe.
- Primero [Open Beauty Facts](https://openfoodfacts.github.io/openfoodfacts-server/api/) (`GET /cgi/search.pl`, fotos CC BY-SA 3.0) y, solo si no hay resultado, [Openverse](https://api.openverse.org/v1/) (`GET /v1/images/` con `license=cc0,pdm,by,by-sa` y `source=wikimedia,flickr`; nada ND ni NC). Se muestran hasta 3 candidatas con su atribución. La investigación está en `docs/imagenes-fuentes.md`.
- Un filtro de relevancia exige que coincidan la marca y al menos la mitad de las palabras del nombre. Las consultas van sin tildes (OBF no encuentra «Lancôme» pero sí «Lancome»).
- Límites por instancia del servidor, por debajo de los publicados: OBF 8 búsquedas por minuto; Openverse 60 por minuto y 800 al día; y 6 búsquedas por minuto por usuario. Caché en memoria de 24 h (1 h si no hubo resultados). User-Agent genérico de la app, sin datos personales.
- Al aceptar una foto, el cliente solo envía su id. El servidor la vuelve a obtener (caché o nueva búsqueda con la marca y el nombre de la ficha), la descarga solo desde la lista blanca (`images.openbeautyfacts.org`, `upload.wikimedia.org`, `live.staticflickr.com` y `farmN.staticflickr.com`, comprobada en cada redirección) con la protección SSRF, y la procesa con el pipeline de siempre. Si la foto completa de OBF supera 5 MB se usa la de 400 px.
- Se guardan `imagen_origen = 'proveedor'`, el texto «Foto: autor, licencia, fuente» en `imagen_atribucion` y los enlaces en `imagen_fuente_url` (página de origen) e `imagen_licencia_url`. La ficha los muestra bajo la imagen, como exigen CC BY, CC BY-SA y OBF.
- Las miniaturas de las candidatas se cargan en el navegador desde OBF y desde el proxy de miniaturas de Openverse, sin referer. La imagen guardada vive en el bucket privado.
- `IMAGE_PROVIDER` desactiva o limita las fuentes: `obf,openverse` (por defecto) o `none`.
- `IMAGE_PROVIDER_CONTACT` (opcional, solo servidor, sin valor por defecto): contacto (p. ej. una URL) que se añade al User-Agent de las búsquedas. Si no se define, el User-Agent es genérico y sin datos personales.

## PWA

Esentzia es instalable y consultable sin conexión.

**Instalar**

- iOS (Safari): Compartir, "Añadir a pantalla de inicio". Se abre a pantalla completa con barra de estado translúcida. iOS no usa el manifest para la pantalla de arranque: se usa una imagen básica para iPhone de 390x844 (`public/icons/splash-1170x2532.png`) y, en otros tamaños, el color de fondo.
- Android (Chrome): menú, "Instalar aplicación".

**Sin conexión**

- Las páginas ya visitadas (por ejemplo `/coleccion` y las fichas abiertas) se muestran desde la última copia guardada; las no visitadas muestran `/offline`.
- Las miniaturas se guardan en caché (máx. 200, 30 días). La clave de caché ignora el `?token=` de las URLs firmadas de Supabase Storage, así se ven aunque el token cambie.
- Registrar usos, pedir recomendaciones o editar requieren conexión. Los Server Actions (POST), `/auth/*` y las respuestas que no son 200 nunca se cachean. Al cerrar sesión se borran las páginas guardadas.

**Iconos**: `node scripts/generate-icons.mjs` regenera `public/icons/*` (monograma dorado sobre negro; el maskable deja margen seguro) con `sharp`.

**Decisión: service worker manual** (`public/sw.js`, ~250 líneas, sin dependencias) en lugar de Serwist: la app solo necesita cuatro estrategias simples, Serwist añadiría una dependencia y configuración con Turbopack, y el SW manual es el camino documentado por Next. Se registra solo en producción (`components/pwa/ServiceWorkerRegister.tsx`). Para invalidar cachés, subir `VERSION` en `sw.js`; el `activate` borra las versiones antiguas.

## Exportar la colección (CSV y PDF)

Desde `/exportar` se descarga la colección en CSV para Excel o se guarda como PDF con el cuadro de impresión del navegador («Guardar como PDF»).

- **CSV para Excel en español** (`lib/export/csv.ts`): BOM UTF-8 al inicio (para que Excel respete las tildes), separador `;`, saltos de línea CRLF y comillas duplicadas en las celdas que lo necesiten.
- **Neutralización de fórmulas** (CSV injection, OWASP): si una celda empieza por `=`, `+`, `-`, `@` (también tras espacios o en sus variantes de ancho completo) o por tabulador, retorno o salto de línea, se le antepone un apóstrofo para que Excel no la ejecute. Cubierto por `tests/unit/export`.
- **PDF:** no se genera en el servidor; se usa la impresión del navegador sobre una vista preparada, sin dependencias nuevas.

## Compartir la lista de deseos

Desde la lista de deseos se crea un enlace público de solo lectura (`/compartido/<token>`) con marca, nombre y miniatura de los deseos pendientes. No se muestran motivo, precio objetivo, notas, estado ni ningún identificador. El enlace se puede copiar, revocar y regenerar (el enlace anterior deja de funcionar al instante).

Decisiones de seguridad:

- **Token de 256 bits**: 32 bytes aleatorios en base64url (43 caracteres), generados por Postgres (`gen_random_bytes`) en las funciones `security definer` `rotate_wishlist_share()` y `revoke_wishlist_share()`; el usuario no tiene permiso de escritura directa sobre la tabla. Se guarda en claro, no como hash, para poder volver a mostrar y copiar el mismo enlace; a cambio es revocable y regenerable.
- **404 genérico desde el proxy** (`proxy.ts`): token mal formado, inexistente o revocado devuelven el mismo 404 real, sin distinguir. Se comprueba antes de renderizar, porque con Cache Components un `notFound()` dentro de la página llegaría con estado 200.
- **Cabeceras** en toda respuesta de `/compartido/`: `Cache-Control: private, no-store`, `Referrer-Policy: no-referrer` (el token va en la URL) y `X-Robots-Tag: noindex, nofollow`. El service worker tampoco cachea estas rutas.
- **Miniaturas por un handler propio** (`app/compartido/[token]/imagen/[clave]`), sin `/_next/image`: sirve los bytes desde el bucket privado con una clave opaca derivada del token, así la URL no expone la ruta de Storage ni una URL firmada reutilizable, y revocar el enlace corta también las imágenes.
- **Rate limit por IP y por instancia** (en memoria, ver `lib/providers/rate-limit.ts`): 30 peticiones cada 10 min a la página y 200 a las imágenes. No se comparte entre instancias de Vercel; basta para un usuario único.
- **Limitación conocida:** el token forma parte de la URL, así que puede aparecer en los logs de acceso de Vercel. Si se filtra, regenera el enlace.
- La lectura pública usa la clave de servicio, pero solo selecciona una lista blanca de columnas (`marca`, `nombre`, ruta de la miniatura).

## Recordatorio semanal (Web Push)

Desde **Ajustes** (`/ajustes`, enlace en la barra lateral y en la cabecera móvil) se activa el interruptor «Recordatorio semanal»: pide permiso de notificaciones, suscribe el navegador con `pushManager.subscribe` (clave pública VAPID) y guarda la suscripción con una Server Action validada con Zod. Al desactivarlo se borra. El botón «Enviar notificación de prueba» manda una al momento.

- **Dónde funciona:** con la app publicada (el service worker solo se registra en producción). En iPhone/iPad requiere iOS 16.4 o posterior y la app añadida a la pantalla de inicio; si no, Ajustes lo explica. Navegadores sin Push muestran un aviso.
- **Cron:** `vercel.json` llama cada lunes a `GET /api/cron/recordatorio`. Vercel Cron usa siempre UTC: `0 7 * * 1` son las 08:00 en Madrid en invierno (CET) y las 09:00 en verano (CEST). En el plan Hobby solo se admite una ejecución diaria como máximo y la hora es aproximada (cualquier minuto de esa hora); Vercel no reintenta ejecuciones fallidas.
- **Seguridad:** el endpoint exige `Authorization: Bearer <CRON_SECRET>` (lo envía Vercel Cron) y lo compara en tiempo constante; sin secreto configurado responde 401 siempre. Usa el cliente de servicio y filtra por `user_id` en cada consulta. Los logs solo llevan contadores. Los endpoints de suscripción se limitan a los servicios de push de los navegadores (FCM, Mozilla, WNS, Apple) para que el servidor nunca haga peticiones a hosts arbitrarios.
- **Qué envía:** para cada usuario con suscripciones, carga su colección activa y sus usos y llama a `recommendByRules` con «Día a día esta semana, <estación>». Notificación: «Tu perfume de la semana: <marca> <nombre>», que abre su ficha. No se reenvía a una suscripción que ya lo recibió en las últimas 20 h (por si el cron se repite).
- **Errores:** 404/410 borran la suscripción; otros errores suben `failed_count` y, a los 5 fallos seguidos, se borra.
- **Tabla:** `push_subscription` (migración `20261201000001_push_subscription.sql`) con RLS `(select auth.uid()) = user_id` en select/insert/update/delete, cubierta por `tests/rls`.
- **Variables:** `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` y `CRON_SECRET` (ver `.env.example`). Si faltan, el recordatorio se desactiva y el resto de la app funciona igual.
- **Probar el cron a mano:** `curl -H "Authorization: Bearer $CRON_SECRET" https://<dominio>/api/cron/recordatorio`.

## Scripts

| Comando                                  | Qué hace                                                  |
| ---------------------------------------- | --------------------------------------------------------- |
| `npm run dev`                            | Servidor de desarrollo en `http://localhost:3000`.        |
| `npm run build`                          | Build de producción.                                      |
| `npm run start`                          | Sirve el build de producción.                             |
| `npm run lint`                           | ESLint sobre todo el proyecto.                            |
| `npm run typecheck`                      | `next typegen` y `tsc --noEmit`.                          |
| `npm test`                               | Tests unitarios y de RLS con Vitest.                      |
| `npm run test:e2e`                       | Tests end-to-end con Playwright (proyecto móvil 390×844). |
| `npm run format`                         | Prettier sobre el repositorio.                            |
| `npm run seed`                           | Datos de ejemplo (ver arriba).                            |
| `npm run db:push`, `db:list`, `db:types` | Utilidades de base de datos (ver Supabase).               |

## Estructura de carpetas

```
app/                  Rutas (App Router): (app) protegidas, (auth) login, auth/callback
components/           Componentes de UI y shadcn/ui
lib/
  supabase/           Clientes de Supabase (navegador, servidor, proxy, admin)
  auth/               Allowlist, acciones de login, errores y redirecciones
  schemas/            Esquemas Zod compartidos (cliente y servidor)
  types/              Tipos generados de la base de datos y tipos de dominio
  i18n/               Textos de la interfaz (español)
  providers/          Proveedores de datos de perfumes (Scento, Fragella), mapeos y cachés
  db/                 Acceso a datos (consultas y escrituras de fichas y colección)
  images/             Subida, validación, procesado (sharp), Storage y SSRF
  coleccion/          Lógica de las pantallas de colección (filtros, formularios, etiquetas)
  nuevo/              Flujo de alta de perfumes (búsqueda y estado)
  config/             Configuración de la app (plantillas de búsqueda de imágenes)
supabase/migrations/  Migraciones SQL (esquema, RLS, Storage)
scripts/              seed.ts, supabase-db.mjs
tests/unit/           Tests unitarios (Vitest)
tests/rls/            Tests de políticas RLS (Vitest)
tests/integration/    Tests de integración contra el proyecto real (Vitest, se omiten sin variables)
tests/fixtures/       Respuestas de ejemplo de los proveedores para los tests
e2e/                  Tests end-to-end (Playwright)
proxy.ts              Refresco de sesión y protección de rutas
```

## Tests

- `npm test` ejecuta los tests unitarios y los de RLS.
- La prueba RLS crea usuarios temporales en el proyecto real de Supabase y los borra al terminar. Se omite si faltan variables de entorno, así que nunca falla en un clon sin configurar.
- Los tests de integración (`tests/integration/`) crean un usuario temporal en el proyecto real de Supabase y lo borran al terminar. Se omiten sin variables de entorno, igual que los de RLS.
- `npm run test:e2e` (Playwright) crea un usuario temporal en el proyecto real de Supabase con la clave de servicio, recorre el flujo principal (alta manual, recomendación por reglas, uso, deseos y huecos) y lo borra al terminar, también si la prueba falla. Los e2e no envían correos.
- Por defecto se levanta un servidor de producción en el puerto `E2E_PORT` (3200 si no se define): `npm run build` y `npm run start`.
  - `E2E_REUSE=1` reutiliza un servidor ya arrancado en ese puerto. Ese servidor debe tener `ALLOWED_EMAILS` con el correo e2e y `AI_PROVIDER=reglas`, porque el config no le pasa variables.
  - `E2E_DEV=1` usa `npm run dev` en ese puerto en lugar del build de producción.
- `E2E_EMAIL` lo genera `playwright.config.ts` (`e2e-<marca de tiempo>@example.com`) si no se define.

## Despliegue

Esentzia se despliega en Vercel importando el repositorio de GitHub. Hay que definir en Vercel las variables obligatorias (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `ALLOWED_EMAILS`), y añadir `NEXT_PUBLIC_SITE_URL` y la URL `https://<dominio>/auth/callback` en Supabase. Después de crear la cuenta, desactiva el registro público en Supabase.

La guía paso a paso (variables, Supabase, comprobaciones y rollback) está en [docs/DESPLIEGUE.md](docs/DESPLIEGUE.md). Tras desplegar, `npm run check:deploy -- https://<dominio>` comprueba las rutas principales.

## Decisiones

- Identidad y tema: dos modos conmutables, oscuro (negro cálido, marfil, dorado: la identidad del logotipo) y claro (fondo marfil `#faf7f2`, tinta carbón, latón oscurecido `#7a5a26` para texto y botones, burdeos `#7d2434` para destructivo). Los tokens viven en `app/globals.css` (`:root` = claro, `.dark` = oscuro) y todos los pares texto/fondo cumplen contraste AA en ambos. La preferencia (`claro` | `oscuro` | `sistema`, por defecto `sistema`) se guarda en `localStorage` (`esentzia-tema`); un script inline estático en `<head>` (`lib/theme/theme.ts`) aplica la clase `dark` antes del primer pintado y sin dependencias nuevas (se descartó `next-themes`). El selector (`components/layout/ThemeToggle.tsx`) está en la barra lateral (tres botones), en la cabecera móvil y en `/login` (botón que rota las opciones). `theme-color` sigue al sistema y se ajusta al cambiar de modo; el `manifest` (color de arranque de la PWA) se queda en oscuro porque es estático.
- Tipografía: Cormorant Garamond (pesos 500 y 600, token `--font-serif`) para títulos y nombres de perfume, por su carácter editorial y contraste con el trazo uniforme del logotipo (se descartó Playfair Display por más pesada y de alto contraste); Inter para el cuerpo. Sustituye a Jost.

- **npm** como gestor de paquetes.
- **Supabase en la nube.** La CLI se usa como devDependency `supabase`. `scripts/supabase-db.mjs` conecta por el Session pooler (`SUPABASE_POOLER_HOST`), pasa la contraseña por `PGPASSWORD` (nunca por argv) y la oculta en la salida. Si la contraseña contiene `#`, va entre comillas simples en `.env.local`.
- **Nombres:** las tablas van en inglés (según la spec) y las columnas en español, en snake_case y sin tildes ni `ñ`. Los valores cerrados son enums de Postgres sin tildes (`otono`, `dia`); la UI los traduce. Las ocasiones son un `text[]` libre validado con Zod.
- **Integridad entre usuarios:** las FKs compuestas `(id, user_id)` impiden que una fila apunte a datos de otro usuario.
- **Escalas:** `longevidad_percibida` y `proyeccion_percibida` van de 1 a 5; `nivel_restante` va de 0 a 100 %; `tamano_ml` es `numeric` para admitir decants.
- **Caché de fichas:** `unique(user_id, fuente, id_externo)` evita duplicar fichas de un mismo proveedor.
- **Historial del recomendador:** `recommendation_history` guarda `modelo` y `version_prompt` para poder reproducir y comparar respuestas.
- **Next 16:** `proxy.ts` (antes `middleware`) refresca la sesión y protege las rutas. Solo `/login` y `/auth/**` son públicas. `/estilo` (guía de estilo interna) vive dentro de `(app)` y está protegida igual que el resto.
- **Allowlist en tres sitios:** se comprueba al enviar el enlace, en el callback y en el layout de la app. Un usuario no permitido recién creado (menos de 10 minutos) se borra en el callback. Si una sesión deja de estar permitida, el layout redirige a `/auth/signout?reason=not_allowed`, que cierra la sesión (evita bucles de redirección). Esa ruta acepta GET para poder usarse desde un Server Component; el botón de cerrar sesión usa una Server Action (POST).
- **Allowlist solo en la app, no en la base de datos:** RLS limita a cada usuario a sus propias filas, pero no comprueba el correo. Mientras las altas de Supabase estén abiertas, alguien con la anon key podría crearse una cuenta y usar su propio espacio vacío (nunca ver tus datos). Por eso se recomienda desactivar las altas tras tu primer login. Se descartó un trigger sobre `auth.users` por simplicidad (y porque la prueba RLS crea usuarios temporales).
- **Mensaje "este correo no tiene acceso":** revela si un correo está autorizado. Se acepta por usabilidad al tratarse de una app de un solo usuario.
- **UI:** shadcn/ui con estilo radix-nova y tokens de color propios. `lib/utils.ts` usa clsx + tailwind-merge (se descartó el paquete `cn` que genera shadcn).
- **Dependencias y motivo:**
  - Producción: `zod` (validación), `@supabase/supabase-js` y `@supabase/ssr` (base de datos y auth con cookies en Next), `lucide-react` (iconos), `server-only` (impide importar código de servidor en el cliente), `radix-ui`, `class-variance-authority`, `clsx`, `tailwind-merge`, `tw-animate-css` y `shadcn` (componentes shadcn).
  - Desarrollo: `vitest` (tests; resuelve el alias `@/` con `resolve.tsconfigPaths`), `@playwright/test` (e2e), `prettier` y `prettier-plugin-tailwindcss` (formato), `eslint-config-prettier` (evita choques con Prettier), `supabase` (CLI) y `tsx` (scripts).
- **Configuración de Next:** se mantienen los valores del scaffold de Next 16: `cacheComponents` y `partialPrefetching` (por eso lo que lee cookies o `searchParams` va dentro de `<Suspense>`) y Tailwind 4 mediante `@tailwindcss/turbopack`.
- **Rutas de imagen versionadas:** la spec propone `{user_id}/{fragrance_id}.webp`; se usa `{user_id}/{fragrance_id}-{timestamp}.webp` (y `_thumb`) para que al sustituir una imagen cambie la URL y no se sirva una versión en caché. Los archivos anteriores se borran.
- **URLs firmadas e imágenes sin conexión:** como el bucket es privado, las URLs firmadas caducan (2 h) y cambian de token. En la Fase 6 (PWA) el service worker tendrá que cachear las miniaturas por ruta, no por URL.
- **Subagentes:** trabajan en el mismo árbol de trabajo con archivos disjuntos.
- **Familias olfativas.** `familia_olfativa` guarda el slug de una taxonomía propia de 14 familias en español (`lib/providers/families.ts`). Scento se mapea familia a familia; Fragella usa una heurística por acordes, porque sus datos no traen familia.
- **Scento:** `id_externo` es el slug canónico de su URL. Los acordes salen de `character_words` más `signature_materials`.
- **Límites y cachés en memoria por instancia.** Las cachés de respuestas y el límite de 30 búsquedas por minuto viven en memoria de cada instancia. En serverless no son globales: son una protección básica, no un control exacto.
- **Sin `fetch` cacheado de Next.** Con Cache Components no se usa el caché de `fetch`; solo la caché en memoria descrita arriba.
- **Recorte sin editor.** El recorte cuadrado centrado se hace en servidor, sin editor interactivo. Un editor de recorte se puede añadir en la Fase 6.
- **Nombres de imagen versionados.** Cada imagen nueva lleva una versión en el nombre del archivo, para que el navegador no muestre una imagen obsoleta en caché.
- **Alta manual en dos pasos.** Primero se guarda la ficha del perfume y luego tus datos de colección. «Cancelar» borra la ficha si todavía no tiene ítems asociados.
- **Dependencias de la Fase 2.** La única dependencia nueva es `sharp`, para procesar las imágenes.
- **Dependencia `web-push` (v2).** Enviar Web Push exige cifrar el mensaje (RFC 8291, aes128gcm) y firmar un JWT VAPID (RFC 8292); implementarlo a mano es delicado y fácil de romper. `web-push` es la librería de referencia y solo se usa en el servidor. Desde la 4.0 es ESM y no trae tipos propios, así que se añade `@types/web-push` (escritos para la 3.x; la API usada, `sendNotification` con `vapidDetails`, `TTL`, `urgency` y `timeout`, y `WebPushError.statusCode`, es la misma). Las claves VAPID se pasan en cada llamada, sin estado global.
- **Selector de tema.** Se mantiene en la barra lateral y la cabecera móvil y además aparece en Ajustes (moverlo del todo habría cambiado la cabecera más allá de añadir el enlace).
- **Límites del recomendador.** los contadores de uso se guardan en memoria por instancia (se reinician al reiniciar y no se comparten entre instancias de Vercel); suficiente para un usuario único.
- **Coste del recomendador.** Llamadas facturables máximas por consulta al recomendador: 3 (1 intento + 1 reintento de validación, y el primero con 1 reintento del SDK por error transitorio); `max_tokens` no se reintenta.

---

<div align="center">

Hecho con cariño (y bastante nariz) por [@valentinomrtz](https://github.com/valentinomrtz)

_Porque elegir perfume debería ser tan agradable como llevarlo._

</div>
