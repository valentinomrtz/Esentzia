# Esentzia

PWA mobile-first para gestionar una colección personal de perfumes y recomendar cuál ponerse según la ocasión, con IA. Es una aplicación de usuario único: solo pueden entrar los correos listados en `ALLOWED_EMAILS`.

## Stack

- Next.js 16 (App Router) con TypeScript estricto.
- Tailwind CSS y componentes shadcn/ui.
- Supabase: Postgres, Auth (enlace mágico), Storage y RLS.
- Vercel para el despliegue (Fase 6).
- Zod para validar toda entrada.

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
supabase/migrations/  Migraciones SQL (esquema, RLS, Storage)
scripts/              seed.ts, supabase-db.mjs
tests/unit/           Tests unitarios (Vitest)
tests/rls/            Tests de políticas RLS (Vitest)
e2e/                  Tests end-to-end (Playwright)
proxy.ts              Refresco de sesión y protección de rutas
```

## Tests

- `npm test` ejecuta los tests unitarios y los de RLS.
- La prueba RLS crea usuarios temporales en el proyecto real de Supabase y los borra al terminar. Se omite si faltan variables de entorno, así que nunca falla en un clon sin configurar.
- `npm run test:e2e` levanta el servidor de desarrollo y comprueba la pantalla de acceso y la protección de rutas. No envía formularios ni correos.

## Despliegue

Pendiente de la Fase 6: desplegar en Vercel, configurar las variables de entorno en el proyecto de Vercel y añadir la URL de producción a las redirect URLs de Supabase.

## Decisiones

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
- **Subagentes:** trabajan en el mismo árbol de trabajo con archivos disjuntos.

## Cómo empezar el desarrollo con Claude Code

1. Abre una terminal en la carpeta del repo y ejecuta `claude`.
2. Con `/model` elige Opus para la sesión principal (orquestador).
3. Activa el modo plan (Shift+Tab) y escribe: `Lee @docs/SPEC.md y empieza por la Fase 1 siguiendo la sección 12`.
4. Revisa el plan y la tabla de tareas, y aprueba.

La especificación completa está en [`docs/SPEC.md`](docs/SPEC.md). Las reglas permanentes están en [`CLAUDE.md`](CLAUDE.md) y los subagentes en `.claude/agents/`.
