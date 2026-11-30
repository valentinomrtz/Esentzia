# Esentzia · Plan para cerrar la versión 1

Estado a 30/11/2026: las fases 1 a 6 de `docs/SPEC.md` están implementadas en la rama `fase-3`. Están listos el recomendador (Gemini con las reglas como respaldo), los huecos con respaldo por catálogo, los usos, la lista de deseos, la PWA y la identidad visual. 558 tests unitarios pasan y el build es correcto.

Este plan cubre lo que falta para cumplir §9 (Fase 6) y §10 (entregables).

## Pendiente

1. Las fases 4, 5, 6 y la identidad no han tenido la revisión formal de §12. Las fases 1 a 3 sí, y la capa de IA también.
2. La rama `fase-3` aún no está fusionada en `main`. Además, `main` trae un README rediseñado (PR #2) que choca con el README de la rama.
3. Faltan los e2e de los flujos principales. Ahora solo cubren auth y colección.
4. Falta medir Lighthouse en móvil. El objetivo es pasar de 90.
5. Falta el despliegue en Vercel, que requiere la cuenta del propietario.
6. Hay restos de código: el mensaje `not_configured` en Huecos ya no se usa.

## Tareas

| id | descripción | deps | archivos permitidos | criterios de aceptación | modelo |
|---|---|---|---|---|---|
| **R1** | Revisión formal de las fases 4, 5, 6 y la identidad: usos, deseos, huecos, PWA y service worker, estadísticas y tema. Se comprueban lint, tests, RLS, claves fuera del cliente, validación con Zod, coherencia con §7 y accesibilidad. | — | solo lectura | Lista de problemas por gravedad, cada uno con archivo:línea y escenario | `reviewer` (Opus) |
| **F1** | Corregir los problemas importantes de R1. Cada problema vuelve al tipo de agente que escribió ese código. | R1 | los que indique R1 | Lint, typecheck y tests en verde; R1 sin problemas importantes al repetirla | `feature-dev` (Sonnet) o `architect` (Opus) |
| **M1** | Fusionar `origin/main` en la rama de trabajo. El README nuevo se combina con las secciones técnicas actuales (proveedores, IA, imágenes, respaldo). | — | `README.md` | Sin conflictos; el README explica instalación, variables, migraciones, proveedores, IA y despliegue (§10) | `boilerplate` (Haiku) |
| **L1** | Limpieza: quitar el código muerto `not_configured` de Huecos (UI, i18n y mensajes), si R1 no dice lo contrario. | R1 | `components/huecos/**`, `lib/i18n/es.ts`, `lib/ai/gaps/**` | Sin referencias muertas; tests en verde | `boilerplate` (Haiku) |
| **E1** | E2E con Playwright en viewport móvil para el flujo de §10: añadir un perfume manual, pedir una recomendación (motor de reglas, sin red), registrar un uso, añadir y quitar un deseo, y ver los huecos. Usuario de prueba creado y borrado con service role. | F1 | `e2e/**`, `playwright.config.ts` | `npm run test:e2e` en verde en local; el flujo de §10 entra en 2 minutos | `feature-dev` (Sonnet) |
| **P1** | Lighthouse móvil sobre el build de producción en las páginas de inicio, colección, ficha y huecos. Se corrige lo que baje de 90: imágenes, fuentes, JS no usado, contraste y etiquetas. | F1 | `app/**`, `components/**`, `next.config.ts`, `public/**` | Rendimiento, accesibilidad, buenas prácticas y SEO por encima de 90 en móvil; informe en `docs/lighthouse.md` | `feature-dev` (Sonnet) |
| **D1** | Guía de despliegue en Vercel: variables de entorno, redirect URLs de Supabase, dominio y desactivación del registro público. Script de comprobación posterior. El despliegue lo ejecuta el propietario con su cuenta. | M1 | `README.md`, `docs/**`, `scripts/**` | Pasos verificables; `.env.example` completo | `boilerplate` (Haiku) |
| **R2** | Revisión final de seguridad y entregables: grep de claves en `.next/static`, RLS de todas las tablas y de Storage, criterios de §10 uno a uno. | E1, P1, D1, L1 | solo lectura | Sin bloqueantes; checklist de §10 completo | `reviewer` (Opus) |

## Orden y paralelismo

```
R1 ─► F1 ─┬─► E1 ─┐
          └─► P1 ─┤
M1 ─► D1 ─────────┼─► R2 ─► PR a main
R1 ─► L1 ─────────┘
```

- R1 y M1 empiezan a la vez: no comparten archivos.
- E1 y P1 van en paralelo: tocan carpetas distintas. Si P1 necesita cambiar un componente que E1 usa, E1 se vuelve a ejecutar después.
- Si una tarea de Haiku falla dos veces, pasa a Sonnet. Si falla una de Sonnet, pasa a Opus.

## Fuera de alcance (después de la v1)

- Sincronizar los límites de la IA entre instancias de Vercel (ahora se guardan en memoria; basta para un solo usuario).
- Ampliar el catálogo de Huecos con más perfumes comprobados en Scento.
- Importar imágenes de perfumes de fuentes permitidas.
