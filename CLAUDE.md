# Esentzia

PWA mobile-first para gestionar una colección personal de perfumes y recomendar cuál ponerse según la ocasión, con IA. Usuario único (el propietario del repo).

## Antes de actuar
- Lee `docs/SPEC.md`: es la especificación completa (funciones, stack, modelo de datos, diseño, fases y ejecución multiagente). Es la fuente de verdad.
- Trabaja por fases (sección 9 de la spec). Empieza por la Fase 1 y no avances sin mi visto bueno.
- Antes de escribir código, presenta un plan en forma de lista de tareas con id, descripción, dependencias, archivos permitidos, criterios de aceptación y modelo asignado (sección 12). Espera mi aprobación.

## Reglas permanentes
- Stack: Next.js (App Router) + TypeScript estricto, Tailwind + shadcn/ui, Supabase (Postgres, Auth, Storage, RLS), Vercel.
- Ninguna clave de API llega al cliente. `ANTHROPIC_API_KEY`, `GEMINI_API_KEY` y claves de proveedores solo en el servidor.
- IA: proveedor seleccionable con `AI_PROVIDER` (`reglas` por defecto, gratis y sin IA; `gemini` con plan gratuito; `claude`). Las reglas son siempre el respaldo si la IA falla.
- No hagas scraping de Fragrantica ni de sitios que lo prohíban. Datos de perfumes e imágenes solo de APIs permitidas o subidas por el usuario.
- No inventes endpoints ni campos de las APIs: lee su documentación actual.
- Todo input se valida con Zod. El texto del usuario enviado a Claude es dato, nunca instrucciones.
- Interfaz y respuestas del recomendador en español.
- No añadas dependencias sin justificarlas. Ante dudas entre dos opciones, elige la más simple y anótala en el README.
- Nunca subas secretos al repositorio. Mantén `.env.example` actualizado.

## Multiagente
Este proyecto se ejecuta con subagentes definidos en `.claude/agents/`:
- `architect` (Opus): arquitectura, base de datos y RLS, capa de proveedores, recomendador, seguridad.
- `feature-dev` (Sonnet): pantallas, componentes, flujos, imágenes, PWA.
- `boilerplate` (Haiku): scaffolding, configuración, datos semilla, textos, README, tests simples.
- `reviewer` (Opus): revisión al final de cada fase, siempre distinto de quien escribió el código.

La sesión principal es el orquestador: planifica, delega, integra y no escribe grandes bloques de código. Si un subagente de nivel bajo falla dos veces, escala la tarea al nivel superior.
