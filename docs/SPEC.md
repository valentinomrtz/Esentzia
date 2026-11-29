# Prompt para Claude Code: Asistente de colección de perfumes

Copia todo este documento como prompt inicial en Claude Code. Está pensado para que construya el proyecto completo, paso a paso, sin ambigüedades.

## 1. Rol y objetivo

Actúa como ingeniero full-stack senior y diseñador de producto. Construye una web app instalable (PWA), mobile-first, llamada Esentzia (nombre provisional), que digitaliza mi colección personal de perfumes y me recomienda cuál ponerme según la ocasión.

El concepto: un asistente personal de mi colección. No descubre perfumes al azar: me ayuda a elegir bien entre los que ya tengo, y me sugiere qué familias olfativas me faltan y qué perfumes concretos podrían cubrir esos huecos.

Uso principal: desde el móvil. Colección actual: entre 8 y 10 perfumes, con intención de crecer. Usuario único (yo), con login simple.

Trabaja de forma incremental: primero propón un plan breve y la estructura de carpetas, luego implementa por fases (sección 9), ejecuta tests y lint al final de cada fase, y haz un commit por fase con mensaje claro. Pregúntame solo si algo bloquea de verdad; en lo demás, toma la decisión razonable y documéntala en el README.

## 2. Stack técnico

- Framework: Next.js (App Router) con TypeScript estricto.
- Estilos: Tailwind CSS. Componentes con shadcn/ui, personalizados al estilo visual de la sección 7.
- Base de datos y auth: Supabase (Postgres + Auth por email magic link). Row Level Security activado en todas las tablas: cada fila pertenece a un `user_id` y solo ese usuario puede leerla o modificarla.
- Despliegue: Vercel. Variables de entorno en Vercel y en `.env.local`; incluye un `.env.example` documentado.
- PWA: manifest completo, iconos, service worker (por ejemplo con Serwist o next-pwa actualizado), instalable en iOS y Android, con la colección cacheada para consulta sin conexión.
- IA: API de Anthropic (Claude) llamada siempre desde el servidor, nunca desde el navegador. La clave `ANTHROPIC_API_KEY` solo vive en variables de entorno del servidor. Usa Route Handlers o Server Actions.
- Validación: Zod para todos los inputs y para las respuestas estructuradas de Claude.
- Calidad: ESLint, Prettier, Vitest para lógica de negocio, Playwright con un test end-to-end básico del flujo principal.

* Imágenes: Supabase Storage (bucket privado con RLS), sharp para procesar y optimizar, next/image para mostrarlas. Ver sección 5.9.

## 3. Fuentes de datos de perfumes

No hagas scraping de Fragrantica: sus términos lo prohíben y es frágil. Usa una capa de abstracción `FragranceProvider` con una interfaz común (`search(query)`, `getById(id)`) e implementa varios proveedores intercambiables:

1. Scento API (REST, JSON, sin clave): proveedor por defecto para el MVP.
2. Perfume Picks o Fragella como proveedor secundario o de respaldo, configurable por variable de entorno (Fragella requiere clave).
3. Entrada manual: siempre disponible. Si un perfume no aparece en ningún proveedor, un formulario permite crearlo con marca, nombre, notas de salida, corazón y fondo, acordes y familia.

Reglas de la capa de datos:

- Antes de implementar cada proveedor, consulta su documentación oficial actual (endpoints, campos, límites) y no inventes campos. Si algo no coincide con lo que asumes aquí, adapta el código y anótalo en el README.
- Normaliza todo a un esquema interno único (sección 4). Los proveedores se mapean a ese esquema.
- Cachea en mi base de datos los datos de cada perfume al añadirlo a la colección, para no depender de la API en el uso diario.
- Maneja errores, timeouts y límites de tasa con reintentos prudentes y mensajes claros en la interfaz.
- Respeta licencias y atribuciones que exija cada fuente, e inclúyelas en una pantalla de créditos.

## 4. Modelo de datos

Diseña las migraciones SQL de Supabase con estas entidades (ajusta nombres si mejora la coherencia):

- fragrances: id, user_id, marca, nombre, año (opcional), perfumista (opcional), familia_olfativa, acordes (array), notas_salida (array), notas_corazon (array), notas_fondo (array), concentracion (EDT, EDP, Parfum, etc.), genero_percibido (opcional), imagen_path (ruta en Supabase Storage, opcional), imagen_thumb_path (opcional), imagen_origen (proveedor, subida o url), imagen_atribucion (opcional), fuente (scento, fragella, perfume_picks, manual), id_externo (opcional), creado_en.
- collection_items: id, user_id, fragrance_id, tamano_ml, fecha_compra, nivel_restante (porcentaje o rango), valoracion_personal (1 a 5), nota_personal (texto libre), longevidad_percibida, proyeccion_percibida, etiquetas_estacion (primavera, verano, otoño, invierno), etiquetas_momento (día, noche), etiquetas_ocasion (trabajo, cita, formal, informal, deporte, fiesta, etc.), activo (booleano).
- usage_log: id, user_id, collection_item_id, fecha, ocasion_texto, valoracion_del_dia (1 a 5), nota (opcional), clima (opcional).
- wishlist: id, user_id, datos del perfume (marca, nombre, familia, notas), motivo (texto, por ejemplo qué hueco cubre), precio_objetivo (opcional), estado (deseado, comprado, descartado), creado_en.
- recommendation_history: id, user_id, prompt, respuesta_json, creado_en. Sirve para revisar y mejorar recomendaciones.

Incluye datos semilla opcionales (script aparte) con 3 o 4 perfumes de ejemplo para probar la interfaz.

## 5. Funciones

### 5.1 Registro de la colección

- Buscador por nombre o marca que consulta el proveedor activo y muestra resultados con marca, nombre, año y notas principales.
- Al elegir un resultado, se guarda la ficha normalizada en mi base de datos y se abre un formulario corto con mis datos propios: tamaño, fecha de compra, nivel restante, valoración, nota personal y etiquetas.
- Alternativa de alta manual completa si no aparece.
- Editar y archivar (no borrar de golpe) perfumes. Confirmación antes de eliminar.
- Vista de colección en cuadrícula y en lista, con filtros por familia, estación, ocasión y valoración, y búsqueda de texto.

### 5.2 Ficha de perfume

- Pirámide olfativa visual (salida, corazón, fondo), acordes, familia y concentración.
- Mis datos: valoración, nota personal, longevidad y proyección percibidas, nivel restante.
- Etiquetas de estación, momento y ocasión editables con chips.
- Historial de usos de ese perfume (cuándo me lo puse y cómo fue).
- Botón de editar y botón para registrar un uso.

### 5.3 Recomendador por ocasión (función estrella)

- Pantalla principal con un campo de texto grande: describo la situación en lenguaje natural (por ejemplo, "cena formal en otoño, noche fresca" o "cita informal en una terraza en mayo").
- El servidor envía a Claude: mi prompt, la fecha actual, y un resumen estructurado de mi colección activa (marca, nombre, familia, acordes, pirámide, etiquetas, mi valoración, mi nota personal, nivel restante, y los últimos usos relevantes con su valoración).
- Claude debe devolver JSON validado con Zod con entre 2 y 4 recomendaciones ordenadas, cada una con: id del perfume (solo de mi colección, nunca inventar), puntuación de encaje, justificación breve basada en notas y acordes, justificación basada en mis impresiones personales y mi historial, y una advertencia si aplica (por ejemplo, poco nivel restante). Debe incluir además una elección final destacada, con una frase que explique por qué.
- Si la colección es pequeña o nada encaja bien, debe decirlo con honestidad en lugar de forzar una recomendación.
- La interfaz muestra las recomendaciones como tarjetas elegantes, con un botón para registrar el uso al elegir una.
- Guarda cada consulta en `recommendation_history`.
- Usa un modelo actual de Claude, configurable por variable de entorno, y un prompt de sistema versionado en un archivo propio, fácil de editar. Maneja errores de la API y respuestas JSON inválidas con un reintento.

### 5.4 Historial de usos

- Registro rápido: elegir perfume, ocasión, valoración del día y nota opcional, en menos de tres toques.
- Vista de calendario o línea de tiempo con filtros.
- Los usos y sus valoraciones se incluyen como contexto en el recomendador para que aprenda qué me funciona de verdad.

### 5.5 Análisis de huecos y sugerencias

- Pantalla que analiza las familias olfativas y los acordes de mi colección y detecta cuáles faltan o están poco representadas.
- Funciona en dos niveles. Primero, sugiere familias que me faltan (por ejemplo, cítricos frescos, amaderados, orientales, florales, aromáticos, gourmand). Segundo, dentro de cada familia propone perfumes concretos buscados en el proveedor de datos activo.
- Cada sugerencia lleva su justificación: qué hueco cubre, qué notas tiene y en qué ocasiones de mi historial me habría servido.
- Filtros que yo controlo: presupuesto máximo orientativo, diseñador o nicho, e intensidad (más fresco o más denso). Evita proponer algo que choque con las notas que mejor valoro. Como las APIs no suelen traer precio, el presupuesto es una estimación del modelo y debe indicarse en la interfaz como aproximada.
- Las sugerencias de perfumes concretos pasan por Claude con salida JSON validada con Zod. Los perfumes propuestos deben existir en el proveedor: verifica cada uno con una búsqueda antes de mostrarlo y descarta los que no aparezcan.
- Cada sugerencia concreta tiene un botón Añadir a la lista de deseos.

### 5.6 Botones de compra

- Cada perfume sugerido (análisis de huecos y lista de deseos) muestra botones que abren en una pestaña nueva una búsqueda con marca y nombre ya montados: Amazon, Notino y Sephora como mínimo. No usan ninguna API: son enlaces con el texto de búsqueda codificado en la URL.
- Las plantillas de URL viven en un archivo de configuración y se pueden añadir tiendas fácilmente. Usa `rel="noopener noreferrer"`.
- Deja preparado, desactivado por defecto, un campo opcional para una etiqueta de afiliado de Amazon, por si más adelante quiero activarla. Si se activa, la interfaz debe indicarlo de forma transparente.

### 5.7 Lista de deseos

- Añadir desde sugerencias o a mano. Cada elemento guarda el motivo (qué hueco cubre), un precio objetivo opcional y un estado (deseado, comprado, descartado).
- Al marcar un elemento como comprado, ofrece pasarlo a la colección con un solo toque, reutilizando sus datos.
- Botones de compra en cada elemento.

### 5.8 Extras ligeros

- Aviso en el panel cuando un perfume tiene nivel restante bajo.
- Estadísticas simples de la colección: reparto por familias, estaciones cubiertas y perfumes más usados.

### 5.9 Imágenes de las fragancias

- Cada perfume tiene una imagen principal del frasco, visible en la cuadrícula de la colección, la ficha, las recomendaciones, la lista de deseos y las sugerencias de huecos.
- Tres formas de importarla, en este orden de prioridad: (1) la URL de imagen que devuelva el proveedor de datos al dar de alta el perfume; (2) subida manual desde el móvil (galería o cámara) con recorte cuadrado; (3) pegar una URL de imagen.
- Las imágenes se guardan en Supabase Storage, en un bucket privado con rutas por usuario (`{user_id}/{fragrance_id}.webp`) y políticas RLS equivalentes a las de las tablas. Nunca se enlazan directamente a webs de terceros (hotlinking) en la versión final: al importar desde URL, el servidor la descarga, la valida y la guarda en el bucket.
- Validación en servidor: solo JPG, PNG o WebP, máximo 5 MB, comprobar el tipo real del archivo y no solo la extensión. Procesado con sharp: redimensionar a un máximo de 1200 px de lado, generar miniatura de 400 px, convertir a WebP.
- Derechos de imagen: no hacer scraping de imágenes de Fragrantica ni de otras webs sin API o licencia. Usar solo las que entreguen las APIs permitidas o las que suba el propio usuario. Mostrar atribución de la fuente cuando el proveedor lo exija.
- Con Next.js usar `next/image` con `remotePatterns` configurado para el dominio de Supabase Storage, carga diferida y marcador de baja resolución (blur). Si el perfume no tiene imagen, mostrar un placeholder elegante con la inicial de la marca sobre fondo marfil, coherente con la sección 7.
- El service worker cachea las miniaturas de la colección para que se vean sin conexión.
- Permitir sustituir o eliminar la imagen de un perfume, y borrar el archivo del bucket al borrar el perfume.

## 6. Arquitectura y seguridad

- Estructura clara por capas: `app/` (rutas y UI), `components/`, `lib/providers/` (proveedores de perfumes), `lib/ai/` (prompts, cliente de Claude, esquemas Zod), `lib/db/` (acceso a datos), `supabase/migrations/`.
- Toda llamada a Anthropic y a proveedores con clave pasa por el servidor. Ninguna clave llega al cliente.
- RLS en Supabase en todas las tablas, probada con al menos un test. Login por magic link; si solo voy a usar yo la app, permite restringir el registro a mi correo mediante variable de entorno.
- Límite de peticiones por usuario a los endpoints de IA para controlar costes, y un tope de tamaño en los prompts.
- Todo input del usuario se valida con Zod. Todo texto del usuario enviado a Claude se trata como datos, nunca como instrucciones del sistema.
- Manejo de errores visible y amable: estados de carga, vacío y error en cada pantalla.
- Accesibilidad: contraste adecuado, áreas táctiles de al menos 44 px, etiquetas en formularios y navegación por teclado.

## 7. Diseño y apariencia

Objetivo: una interfaz elegante, sobria y de lujo discreto, como la web de una perfumería de autor, no como un panel de administración genérico. Piensa en editorial de revista y en etiquetas de frasco.

- Paleta: fondo marfil o crema cálido (tipo #FAF7F2) en modo claro, y un modo oscuro con negro carbón cálido (tipo #141210). Texto en tinta casi negra, acentos en dorado apagado o latón (tipo #B08D57) y un segundo acento en burdeos profundo. Evita colores saturados y degradados llamativos.
- Tipografía: una serif de carácter editorial para títulos y nombres de perfume (por ejemplo Cormorant Garamond o Playfair Display) y una sans limpia para texto y controles (por ejemplo Inter o DM Sans). Cargadas con `next/font`. Títulos grandes con buen aire, espaciado de letras generoso en etiquetas en mayúsculas pequeñas.
- Componentes: tarjetas con bordes finos (1 px) y esquinas suaves, sombras muy sutiles, mucho espacio en blanco. Chips para notas y etiquetas con aspecto de etiqueta de perfumería. Iconos de línea fina (Lucide).
- Pirámide olfativa: representación visual cuidada, con tres niveles (salida, corazón, fondo) y un degradado tonal sutil entre ellos.
- Pantalla de colección: cuadrícula de tarjetas con imagen del frasco si existe, o un placeholder elegante generado con la inicial de la marca sobre fondo texturizado.
- Pantalla del recomendador: campo de texto amplio y protagonista, con ejemplos de prompts como sugerencias clicables; las respuestas aparecen con una animación suave (fade y ligero desplazamiento), nunca llamativa.
- Mobile-first: navegación inferior con cinco destinos (Inicio con recomendador, Colección, Registrar uso, Huecos y Deseos), botones principales al alcance del pulgar, gestos naturales. En escritorio, la misma interfaz con un ancho máximo cómodo y navegación lateral.
- Microinteracciones: transiciones de 150 a 250 ms, estados de carga con esqueletos, respeto a `prefers-reduced-motion`.
- PWA: icono propio elegante (monograma sobre fondo marfil o carbón), pantalla de arranque coherente con la paleta y color de tema en la barra del navegador.

## 8. Idioma y textos

Interfaz completa en español. Estructura los textos para poder internacionalizar después (archivo de cadenas centralizado). Las respuestas del recomendador se generan en español, con tono cercano, experto y sin exageraciones.

## 9. Plan por fases

1. Fase 1, base: proyecto Next.js, Tailwind, sistema de diseño (paleta, tipografía, componentes base), Supabase con migraciones, RLS y login.
2. Fase 2, colección: capa de proveedores, búsqueda, alta desde proveedor y manual, imágenes de los frascos (sección 5.9), ficha de perfume, vista de colección con filtros.
3. Fase 3, recomendador: integración con Claude, esquemas Zod, pantalla principal, historial de consultas.
4. Fase 4, uso y lista de deseos: registro de usos, línea de tiempo, lista de deseos con botones de compra.
5. Fase 5, huecos: análisis de familias, sugerencias de perfumes concretos con verificación y filtros.
6. Fase 6, PWA y pulido: instalación, caché sin conexión, estadísticas, accesibilidad, rendimiento (Lighthouse por encima de 90 en móvil), tests end-to-end y despliegue en Vercel.

Al terminar cada fase: ejecuta lint y tests, comprueba la app en un viewport móvil, haz commit y resume en pocas líneas qué quedó hecho y qué sigue.

## 10. Entregables y criterios de aceptación

- Repositorio con README que explique instalación, variables de entorno, migraciones, cómo cambiar de proveedor de datos y cómo desplegar.
- `.env.example` completo y sin secretos.
- Todas las funciones de la sección 5 operativas en móvil y escritorio.
- Un usuario nuevo puede, en menos de dos minutos, añadir un perfume, pedir una recomendación y registrar un uso.
- El recomendador nunca sugiere perfumes que no estén en mi colección y es honesto cuando nada encaja.
- Ninguna clave de API aparece en el código del cliente ni en el repositorio.
- Tests pasando y la app desplegada y instalable como PWA.

## 11. Reglas de trabajo para Claude Code

- No inventes endpoints ni campos de las APIs: léelos de su documentación actual y verifica con una llamada real.
- No añadas dependencias innecesarias; justifica las que añadas.
- Si dudas entre dos opciones razonables, elige la más simple y anótala en el README.
- No hagas scraping de Fragrantica ni de ningún sitio que lo prohíba.
- Mantén el código tipado, legible y con comentarios solo donde aporten contexto.
- Empieza ahora por la Fase 1: presenta primero un plan breve y la estructura de carpetas, y espera mi visto bueno antes de escribir código. Trabaja en modo multiagente según la sección 12.

## 12. Ejecución multiagente

Ejecuta el proyecto en modo multiagente: tú actúas como orquestador, divides el plan en tareas y las delegas en subagentes, cada uno con el modelo más adecuado a la dificultad de su tarea.

- Orquestador: usa el modelo más capaz. Lee este prompt, propone el plan, lo divide en tareas con dependencias, asigna modelo a cada una, revisa los resultados e integra. No escribe grandes bloques de código él mismo.
- Nivel alto (modelo más capaz, por ejemplo Opus): arquitectura, esquema de base de datos con RLS, políticas de Storage, capa de proveedores, prompt del recomendador y esquemas Zod, análisis de huecos y revisión final de seguridad.
- Nivel medio (por ejemplo Sonnet): pantallas y componentes, formularios y flujos de alta, subida y procesado de imágenes, registro de usos, lista de deseos, PWA y service worker.
- Nivel bajo (modelo rápido y barato, por ejemplo Haiku): scaffolding, configuración de ESLint y Prettier, datos semilla, textos en español, iconos, README, `.env.example` y tests unitarios sencillos.
- Plan inicial: antes de ejecutar nada, muéstrame una lista de tareas con id, descripción, dependencias, archivos que puede tocar, criterios de aceptación y modelo asignado. Espera mi visto bueno.
- Contratos primero: antes de paralelizar, fija los tipos TypeScript y los esquemas Zod compartidos en una carpeta común. Cada subagente trabaja solo en sus carpetas, idealmente en su propia rama o worktree, para evitar conflictos.
- Paralelismo: lanza en paralelo las tareas independientes (por ejemplo, la UI de la colección y la capa de proveedores una vez fijados los contratos) y en orden las dependientes. Cada subagente devuelve un resumen corto de lo hecho y de los problemas encontrados.
- Revisión: al terminar cada fase, un subagente revisor de nivel alto, distinto del que escribió el código, comprueba lint, tests, seguridad (claves fuera del cliente, RLS) y coherencia con el diseño de la sección 7. Si falla, la tarea vuelve con comentarios. Si un modelo de nivel bajo falla dos veces, escala la tarea al nivel superior.
- Coste: usa siempre el modelo más barato que garantice la calidad. No uses el de nivel alto para tareas mecánicas.
