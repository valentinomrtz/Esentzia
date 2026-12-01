# Esentzia · Plan v2

Punto de partida: la v1 está en `main` y desplegada en Vercel, que despliega automáticamente cada push a `main`. Todo el trabajo se hace en la rama `v2`, y cada bloque terminado se fusiona con una PR.

## Bloque A · Mejoras pequeñas

| id | descripción | deps | archivos permitidos | criterios de aceptación | modelo |
|---|---|---|---|---|---|
| **A1** | Ampliar el catálogo de Huecos hasta al menos 5 perfumes por familia, todos comprobados contra Scento con un script reproducible (`scripts/check-catalogo.ts`). | — | `lib/ai/gaps/catalogo.ts`, `scripts/**`, sus tests | Script en verde, ≥5 entradas por familia, tests en verde | `boilerplate` (Haiku) |
| **A2** | Recuperar los avisos de validación en el navegador sin Zod en el cliente: atributos HTML nativos (`required`, `min`, `max`, `maxLength`, `pattern`) generados a partir de las constantes de `lib/schemas/constants.ts`. | — | `components/coleccion/**`, `components/deseos/**`, `components/uso/**` | Errores antes del envío en los formularios principales; el bundle no vuelve a incluir Zod (comprobado en `.next/static`) | `feature-dev` (Sonnet) |
| **A3** | Borrar las ramas `fase-1`, `fase-2` y `fase-3`, en local y en GitHub, después de comprobar que están en `main`. Quitar la copia de despliegue del scratchpad. | — | git | `git branch -a` limpio | orquestador |

## Bloque B · Versión 2

| id | descripción | deps | archivos permitidos | criterios de aceptación | modelo |
|---|---|---|---|---|---|
| **B0** | Investigar fuentes de imágenes de perfumes cuyos términos permitan guardarlas o mostrarlas (APIs con licencia abierta, Wikimedia Commons, APIs de marcas o tiendas con programa de afiliados). Sin scraping. Entregable: informe con opciones, términos citados y recomendación. **Puerta de decisión: tú eliges antes de B1.** | — | solo lectura y web | Informe en `docs/imagenes-fuentes.md` con enlaces a los términos | `architect` (Opus) |
| **B1** | Implementar la fuente elegida en B0 como proveedor de imágenes opcional: al añadir un perfume se propone la imagen, y el usuario la acepta o la cambia. Se guarda con el pipeline actual (sharp, Storage privado) solo si los términos lo permiten; si no, se enlaza. | B0 + tu visto bueno | `lib/providers/**`, `lib/images/**`, `components/fragrance/**`, migración si hace falta | Tests y e2e en verde; atribución visible si la licencia la exige | `architect` y `feature-dev` |
| **B2** | Exportar la colección a CSV (Excel la abre) y a PDF imprimible: una página `/coleccion/exportar` con vista de impresión y CSS `@media print`, sin dependencias nuevas. | — | `app/(app)/coleccion/exportar/**`, `lib/export/**`, `components/**` (botón) | El CSV abre bien en Excel (BOM UTF-8 y `;`); el PDF se genera con «Imprimir → Guardar como PDF» en móvil y escritorio | `feature-dev` (Sonnet) |
| **B3** | Compartir la lista de deseos con un enlace público de solo lectura, revocable. Tabla `wishlist_share` (token aleatorio de 32 bytes, `user_id`, `revoked_at`) con RLS. La página pública `/compartido/[token]` lee con el cliente de servicio solo los campos públicos (marca, nombre, imagen firmada y botones de compra). Sin datos personales. | — | `supabase/migrations/**`, `app/compartido/**`, `lib/db/**`, `components/deseos/**`, `proxy.ts` (ruta pública) | Revisión de seguridad específica: el token no se puede adivinar, la revocación es inmediata, no se filtran notas privadas ni el correo; tests y e2e | `architect` (Opus) |
| **B4** | Recordatorio semanal con Web Push: suscripción desde Ajustes, claves VAPID solo en el servidor y Vercel Cron semanal que envía «Tu perfume de la semana» usando el recomendador por reglas. Dependencia nueva justificada: `web-push`. Funciona con la PWA instalada; en iPhone requiere iOS 16.4 o posterior y la app añadida a la pantalla de inicio. | — | `app/api/cron/**`, `app/(app)/ajustes/**`, `lib/push/**`, `public/sw.js`, `vercel.json`, migración `push_subscription` con RLS | Notificación recibida en Android y escritorio; el cron está protegido con `CRON_SECRET`; tests | `architect` (Opus) |
| **R3** | Revisión de seguridad y calidad del bloque B, sobre todo de B3 y B4. | B1–B4 | solo lectura | Sin bloqueantes | `reviewer` (Opus) |

## Orden

```
A1 ∥ A2 ∥ A3 ─► PR "mejoras"
B0 ─► (tu decisión) ─► B1 ┐
B2 ∥ B3 ∥ B4 ────────────┴─► R3 ─► PR "v2"
```

Los bloques A, B0, B2, B3 y B4 no comparten archivos y van en paralelo. B4 y B1 tocan `public/sw.js` y Storage, respectivamente; si coinciden en el tiempo, B4 integra al final.

## Lo que necesitaré de ti

- **B1:** elegir la fuente de imágenes cuando tengas el informe de B0.
- **B4:** nada manual. Las claves VAPID y `CRON_SECRET` las genero y las subo a Vercel sin mostrarlas.
