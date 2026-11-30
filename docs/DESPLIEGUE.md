# Despliegue en Vercel

Guía para publicar Esentzia en Vercel. Los pasos los ejecuta el propietario con su cuenta; el repo no contiene ninguna clave.

Requisitos previos:

- Proyecto de Supabase creado, con las migraciones aplicadas (`npm run db:push -- --yes`, ver README).
- Cuenta de Vercel y repositorio de GitHub con la rama `main` actualizada.
- Dominio propio (opcional; sin él sirve el dominio `*.vercel.app` que asigna Vercel).

## 1. Importar el repositorio

1. En Vercel, pulsa **Add New… → Project** y elige el repositorio de GitHub de Esentzia. Si no aparece, concede a Vercel acceso a ese repositorio desde GitHub.
2. Vercel detecta Next.js. Deja sin cambios el **Framework Preset** (Next.js), el **Build Command** (`next build`, o `npm run build`) y el **Install Command** (npm).
3. En **Node.js Version**, elige 22.x (el README pide Node 22 o superior).
4. No pulses **Deploy** todavía: primero hay que definir las variables de entorno (paso 2).

## 2. Variables de entorno

Añádelas en **Project Settings → Environment Variables**, con el entorno **Production** marcado. Los valores son los mismos que en `.env.local`, salvo `NEXT_PUBLIC_SITE_URL`, que es la URL de producción.

Lista exacta de `.env.example`, con su uso según el código:

| Variable                           | ¿Va a Vercel?                            | Quién la usa                                                                   |
| ---------------------------------- | ---------------------------------------- | ------------------------------------------------------------------------------ |
| `NEXT_PUBLIC_SUPABASE_URL`         | **Obligatoria**                          | Cliente y servidor (`lib/env.ts`, `next.config.ts`)                            |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY`    | **Obligatoria**                          | Cliente y servidor (`lib/env.ts`)                                              |
| `SUPABASE_SERVICE_ROLE_KEY`        | **Obligatoria** (solo servidor)          | `lib/env.server.ts`. Salta RLS: nunca con prefijo `NEXT_PUBLIC_`               |
| `ALLOWED_EMAILS`                   | **Obligatoria**                          | `lib/env.server.ts`. Correos autorizados a entrar, separados por comas         |
| `NEXT_PUBLIC_SITE_URL`             | **Recomendada**                          | `lib/auth/actions.ts`. URL de producción, por ejemplo `https://tu-dominio.com` |
| `AI_PROVIDER`                      | Opcional                                 | `lib/env.server.ts`. `reglas` (por defecto), `gemini` o `claude`               |
| `GEMINI_API_KEY`                   | Opcional (solo con `AI_PROVIDER=gemini`) | `lib/env.server.ts`                                                            |
| `GEMINI_MODEL`                     | Opcional                                 | `lib/env.server.ts`. Por defecto `gemini-3.5-flash-lite`                       |
| `ANTHROPIC_API_KEY`                | Opcional (solo con `AI_PROVIDER=claude`) | `lib/env.server.ts`. Si no hay `AI_PROVIDER` pero sí esta clave, se usa Claude |
| `ANTHROPIC_MODEL`                  | Opcional                                 | `lib/env.server.ts`                                                            |
| `FRAGRANCE_PROVIDER`               | Opcional                                 | `lib/env.server.ts`. `scento` (por defecto) o `fragella`                       |
| `FRAGELLA_API_KEY`                 | Opcional                                 | `lib/env.server.ts`. Respaldo de Huecos si está definida                       |
| `NEXT_PUBLIC_AMAZON_AFFILIATE_TAG` | Opcional                                 | `lib/config/shops.ts`. Etiqueta de afiliado de Amazon                          |
| `SUPABASE_DB_PASSWORD`             | **No**                                   | Solo `scripts/supabase-db.mjs` (scripts `npm run db:*`)                        |
| `SUPABASE_POOLER_HOST`             | **No**                                   | Solo `scripts/supabase-db.mjs`                                                 |
| `SEED_USER_EMAIL`                  | **No**                                   | Solo los scripts `npm run seed` locales                                        |

Notas:

- Las variables `NEXT_PUBLIC_*` se incrustan en el build. Si las cambias, hay que volver a desplegar.
- No definas `ANTHROPIC_API_KEY` si no vas a usar Claude: su sola presencia, sin `AI_PROVIDER`, activa Claude.
- Con `AI_PROVIDER` vacío o `reglas`, la app no hace llamadas a ninguna IA.
- Pulsa **Deploy**. El primer despliegue puede fallar si falta alguna obligatoria: el mensaje indica cuál.

## 3. Dominio y URL de producción

1. Tras el primer despliegue, copia la URL de producción (`https://<proyecto>.vercel.app` o tu dominio).
2. Si usas dominio propio: **Project Settings → Domains**, añádelo y sigue las instrucciones de DNS que muestra Vercel.
3. Pon `NEXT_PUBLIC_SITE_URL` con esa URL final (`https://<dominio>`, sin barra final) y vuelve a desplegar (**Deployments → ⋯ → Redeploy**).

## 4. Supabase: URL de autenticación

En el panel de Supabase, **Authentication → URL Configuration**:

1. **Site URL**: `https://<dominio>`
2. **Redirect URLs**: añade `https://<dominio>/auth/callback`. Si quieres seguir probando en local, deja también `http://localhost:3000/auth/callback`.

Sin esta redirect URL el enlace del correo de acceso no vuelve a la app.

## 5. Crear la cuenta y desactivar el registro público

1. Abre `https://<dominio>/login` e introduce el correo que figura en `ALLOWED_EMAILS`. Recibirás un enlace de acceso: ábrelo para crear la cuenta.
2. Comprueba que entras y que la colección carga.
3. Desactiva el registro en Supabase: **Authentication → Sign In / Providers** (en algunas versiones del panel, **Configuration → Auth**), y en el proveedor de correo desmarca **Allow new users to sign up**. La ubicación exacta puede variar según la versión del panel.
4. Comprueba que el acceso sigue funcionando para tu cuenta existente. Con el registro desactivado, el enlace de acceso sigue sirviendo a los usuarios que ya existen.

Hazlo después de crear la cuenta, no antes.

## 6. Comprobaciones tras el despliegue

Automáticas, desde tu equipo:

```bash
node scripts/check-deploy.mjs https://<dominio>
# o, equivalente:
npm run check:deploy -- https://<dominio>
```

El script comprueba que `/login` responde 200, que `/` sin sesión redirige a `/login`, que el manifest es válido, que `/sw.js` responde 200 y, si `next.config.ts` define cabeceras de seguridad, que están presentes. Imprime OK o FALLO por cada comprobación y termina con código 1 si alguna falla.

Manuales, en el móvil y con una sesión real:

1. **Login**: entra con el enlace del correo y comprueba que llegas a la pantalla de inicio.
2. **Instalar como PWA**:
   - Android (Chrome): menú ⋮ → **Instalar aplicación**.
   - iPhone (Safari): botón Compartir → **Añadir a pantalla de inicio**.
   - Abre el icono instalado: debe abrirse en modo independiente, sin barra del navegador.
3. **Recomendación**: pide una recomendación para una ocasión. Con `AI_PROVIDER=reglas` debe responder sin red externa; con `gemini` o `claude`, si la IA falla, debe responder igualmente con las reglas.
4. **Huecos**: abre la pantalla y comprueba que muestra perfumes del catálogo y que no hay errores.

Si algo falla, revisa **Deployments → (despliegue) → Logs** y las variables de entorno.

## 7. Rollback

Si un despliegue da problemas:

1. En Vercel, abre **Deployments**.
2. Localiza el último despliegue que funcionaba (estado **Ready**).
3. Pulsa **⋯ → Promote to Production** (o **Instant Rollback**, según la versión del panel).

El rollback cambia el código, no las variables de entorno ni la base de datos. Si una variable es la causa, corrígela en **Settings → Environment Variables** y vuelve a desplegar.

## 8. Después del primer despliegue

- Cada `push` a `main` despliega a producción. Para probar cambios sin tocar producción, usa una rama distinta: Vercel crea un despliegue de vista previa.
- Si cambias el esquema de la base de datos, aplica primero las migraciones (`npm run db:push -- --yes`) y después despliega el código.
